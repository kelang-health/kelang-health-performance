-- FY2570 transfers. Additive migration. No changes to source reports. Fingerprints include the exact report identity, revision and
-- JSONB payload confirmed for FY2570. Never regenerate on data refresh.
create view hp_private.original_2570 as
select p.facility_code,p.id,p.revision,p.payload
from public.hp_spending_reports p join (values
 ('06116','bd8e6f6338c21bbfd156652f72586cf18558cdd20422242bdfaf9d84cdb47e8f'),
 ('06117','776ff80f7a79e4296d1d69b037eff473a0d9e746b3bf510d8d1ac05c77098721'),
 ('06118','3b4e2db725efbf3fa5a748e85687f3140bef21d212cd4c2f44bfbd6ab576cbfd'),
 ('06119','6438682db8a591f830993fe80bea6cf9a073c6d36e6001ec156cf3bfbca9dedb'),
 ('06120','230276b4b39af8289581fa2ddbf5aeea9d166e7644aa06a7dbcc61554d1457c5'),
 ('06121','b5511136ec77b4d9dcaccff2e07499d730bbe6674e18d370c809eda69c96d93f'),
 ('06122','a1d5c2b4b946c356fd429cbeb89bf469da4003b1248017d4f3b6503554993289'),
 ('45030','5b88ee4ee0c0d0f6206fc93ae94a9b2b316dda7acfe0be4726f11f5a209a7af6')
) pins(code,digest) on pins.code=p.facility_code
where p.fiscal_year=2570 and p.period=0 and p.status='plan'
 and encode(sha256(convert_to(jsonb_build_array(p.id,p.revision,p.payload)::text,'UTF8')),'hex')=pins.digest;
revoke all on hp_private.original_2570 from public,anon,authenticated;


-- The pinned raw payload stays intact. Only this owner-confirmed line is resolved.
create view hp_private.confirmed_2570 as
select facility_code,payload raw_plan,
 id::text||' rev 3 · 06116/2570 หมวด 8 r58 เจ้าของงานยืนยัน 0 บาท (ต้นทาง null)' evidence,
 jsonb_set(payload,array['groups',(gi-1)::text,'rows',(ri-1)::text,'annual'],'0'::jsonb,false) plan
from hp_private.original_2570,
 lateral jsonb_array_elements(payload->'groups') with ordinality gs(g,gi),
 lateral jsonb_array_elements(g->'rows') with ordinality rs(r,ri)
where facility_code='06116' and revision=3 and (payload->>'annual')::numeric=1818700
 and g->>'id'='8' and r->>'id'='r58' and r->>'input'='true'
 and r->'annual'='null'::jsonb
union all
select facility_code,payload,id::text||' rev '||revision,payload
from hp_private.original_2570 where facility_code<>'06116' and revision=2;
revoke all on hp_private.confirmed_2570 from public,anon,authenticated;

create table public.hp_transfer_base (
 facility_code text primary key check(facility_code in ('06116','06117','06118','06119','06120','06121','06122','45030')),
 fiscal_year int not null check(fiscal_year=2570),
 evidence text not null check(length(trim(evidence))>0),
 raw_plan jsonb not null, plan jsonb not null,
 write_enabled boolean not null default false
);
-- Only the DB owner provisions a copy. Never upsert or replace on refresh.
create function hp_private.guard_original() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then raise exception 'immutable baseline'; end if;
 if tg_op='UPDATE' and (new.raw_plan,new.plan,new.evidence) is distinct from (old.raw_plan,old.plan,old.evidence)
 then raise exception 'immutable baseline'; end if;
 if not exists(select from hp_private.confirmed_2570 c where (c.facility_code,c.raw_plan,c.plan,c.evidence)=(new.facility_code,new.raw_plan,new.plan,new.evidence))
 then raise exception 'source changed'; end if;
 return new;
end $$;
revoke all on function hp_private.guard_original() from public,anon,authenticated;
create trigger freeze_original before insert or update or delete on public.hp_transfer_base
for each row execute function hp_private.guard_original();

insert into public.hp_transfer_base
select facility_code,2570,evidence,raw_plan,plan,facility_code in ('06116','06121')
from hp_private.confirmed_2570;
do $$
begin
 if (select count(*) from public.hp_transfer_base)<>8 then raise exception 'Incomplete pinned plans'; end if;
end $$;

create table public.hp_transfer_events (
 revision int not null check(revision>0),
 facility_code text not null references public.hp_transfer_base(facility_code),
 fiscal_year int not null check(fiscal_year=2570),
 status text not null check(status in ('draft','submitted','returned','approved')),
 changes jsonb not null, actor uuid not null, created_at timestamptz not null,
 reason text, plan_warnings text[] not null default '{}', snapshot jsonb not null, primary key(facility_code,revision)
);
alter table public.hp_transfer_base enable row level security;
alter table public.hp_transfer_events enable row level security;
revoke all on public.hp_transfer_base,public.hp_transfer_events from public,anon,authenticated;
grant select on public.hp_transfer_base,public.hp_transfer_events to authenticated;
grant insert(revision,facility_code,fiscal_year,status,changes,reason) on public.hp_transfer_events to authenticated;
create policy base_read on public.hp_transfer_base for select to authenticated using(hp_private.spending_view(facility_code));
create policy event_read on public.hp_transfer_events for select to authenticated using(hp_private.spending_view(facility_code));
create policy event_add on public.hp_transfer_events for insert to authenticated with check(hp_private.spending_manager(facility_code));

create function hp_private.check_transfer() returns trigger language plpgsql security definer set search_path='' as $$
declare
 b public.hp_transfer_base;
 prev public.hp_transfer_events;
 item jsonb; k text; delta jsonb; seen text[]:='{}';
 original numeric; minus numeric; plus numeric; october numeric; november numeric;
 total numeric:=0; net numeric:=0; moved numeric:=0;
begin
 if new.fiscal_year is distinct from 2570 or auth.uid() is null
 or hp_private.spending_manager(new.facility_code) is not true then raise exception 'permission'; end if;
 select * into strict b from public.hp_transfer_base where facility_code=new.facility_code for update;
 if not b.write_enabled then raise exception 'read only'; end if;
 select * into prev from public.hp_transfer_events where facility_code=new.facility_code order by revision desc limit 1;
 if new.revision<>coalesce(prev.revision,0)+1 or prev.status='approved'
 or (prev.status='submitted' and new.status not in ('approved','returned'))
 or (new.status in ('approved','returned') and (prev.status is distinct from 'submitted'
 or new.changes is distinct from prev.changes or hp_private.is_admin() is not true
 or exists(select from public.hp_transfer_events e where e.facility_code=new.facility_code
     and e.status in ('draft','submitted') and e.actor=auth.uid())))
 then raise exception 'workflow'; end if;
 new.actor:=auth.uid(); new.created_at:=clock_timestamp();
 if new.status='returned' then
   if nullif(btrim(new.reason),'') is null or length(new.reason)>1000 then raise exception 'reason'; end if;
   new.plan_warnings:=prev.plan_warnings; new.snapshot:=prev.snapshot;
   return new;
 end if;
 -- Recompute warnings on every insert, using the immutable submitted values for review.
 new.plan_warnings:='{}';
 if new.status='approved' then
   new.changes:=prev.changes;
   new.reason:=nullif(btrim(new.reason,E' \t\n\r\f'||U&'\000B\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\200B\2028\2029\202F\205F\3000\FEFF'),'');
 else
   new.reason:=null;
 end if;
 if new.status='approved' and prev.snapshot is distinct from to_jsonb(b) then raise exception 'review changed'; end if;
 perform 1 from public.hp_spending_reports where facility_code=new.facility_code
 and fiscal_year=2570 and period=0 for share;
 if not exists(select from hp_private.confirmed_2570 c where c.facility_code=new.facility_code and (c.raw_plan,c.plan,c.evidence)=(b.raw_plan,b.plan,b.evidence))
 or jsonb_typeof(new.changes)<>'object' then raise exception 'unverified'; end if;
 if exists(select from jsonb_array_elements(b.plan->'groups') g
   where g->>'annual' is null or (g->>'annual')::numeric is distinct from
   (select sum((r->>'annual')::numeric) from jsonb_array_elements(g->'rows') r where r->>'input'='true'))
 then raise exception 'group balance'; end if;
 for item in select r from jsonb_array_elements(b.plan->'groups') g,
 lateral jsonb_array_elements(g->'rows') r where r->>'input'='true' loop
   k:=item->>'id'; delta:=new.changes->k;
   if k is null or k=any(seen) or jsonb_typeof(delta) is distinct from 'array'
   or jsonb_array_length(delta)<>2 then raise exception 'items'; end if;
   seen:=array_append(seen,k);
   if exists(select from unnest(array[item->>'annual',delta->>0,delta->>1]) v
     where v is null or v !~ '^[0-9]{1,9}(\.[0-9]{1,2})?$') then raise exception 'amount'; end if;
   original:=(item->>'annual')::numeric;
   minus:=(delta->>0)::numeric; plus:=(delta->>1)::numeric;
   if minus>original then raise exception 'overdraw'; end if;
   -- Per-month allocations in the pinned annual plan. Never use report amounts.
   october:=case when item->'months'->>0 ~ '^[0-9]{1,9}([.][0-9]{1,2})?$' then (item->'months'->>0)::numeric end;
   november:=case when item->'months'->>1 ~ '^[0-9]{1,9}([.][0-9]{1,2})?$' then (item->'months'->>1)::numeric end;
   if october is null or november is null then
     new.plan_warnings:=array_append(new.plan_warnings,k||':missing');
   end if;
   if greatest(october,november,october+november)>original-minus+plus then
     new.plan_warnings:=array_append(new.plan_warnings,k||':above');
   end if;
   total:=total+original; net:=net+plus-minus; moved:=moved+minus;
 end loop;
 if cardinality(seen)=0 or new.changes-seen<>'{}'::jsonb or total is distinct from (b.plan->>'annual')::numeric
 or (new.status<>'draft' and (net<>0 or moved=0)) then raise exception 'balance'; end if;
 if new.status='approved' then
   if new.plan_warnings is distinct from prev.plan_warnings then raise exception 'review changed'; end if;
   if cardinality(new.plan_warnings)>0 and new.reason is null then raise exception 'approval reason required'; end if;
 end if;
 new.snapshot:=to_jsonb(b);
 return new;
end $$;
revoke all on function hp_private.check_transfer() from public,anon,authenticated;
create trigger validate_transfer before insert on public.hp_transfer_events for each row execute function hp_private.check_transfer();
