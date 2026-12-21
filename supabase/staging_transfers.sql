-- Staging only. Provision once after checking the first signed plan.
-- protected_amounts = paid plus outstanding commitments, net of overlap.
-- Keep current through a trusted reconciliation process. No client writes.
create table public.hp_transfer_base (
 facility_code text primary key check(facility_code='06116'),
 fiscal_year int not null check(fiscal_year=2570),
 evidence text not null check(length(trim(evidence))>0),
 plan jsonb not null, protected_amounts jsonb not null,
 verified_until timestamptz not null
);
create table public.hp_transfer_events (
 revision int primary key check(revision>0),
 facility_code text not null check(facility_code='06116'),
 fiscal_year int not null check(fiscal_year=2570),
 status text not null check(status in ('draft','submitted','approved')),
 changes jsonb not null, actor uuid not null, created_at timestamptz not null,
 snapshot jsonb not null
);
alter table public.hp_transfer_base enable row level security;
alter table public.hp_transfer_events enable row level security;
revoke all on public.hp_transfer_base,public.hp_transfer_events from public,anon,authenticated;
grant select on public.hp_transfer_base,public.hp_transfer_events to authenticated;
grant insert(revision,facility_code,fiscal_year,status,changes) on public.hp_transfer_events to authenticated;
create policy base_read on public.hp_transfer_base for select to authenticated using(hp_private.spending_manager(facility_code));
create policy event_read on public.hp_transfer_events for select to authenticated using(hp_private.spending_manager(facility_code));
create policy event_add on public.hp_transfer_events for insert to authenticated with check(hp_private.spending_manager(facility_code));

create function hp_private.check_transfer() returns trigger language plpgsql security definer set search_path='' as $$
declare
 b public.hp_transfer_base;
 prev public.hp_transfer_events;
 item jsonb; k text; delta jsonb; seen text[]:='{}';
 original numeric; minus numeric; plus numeric; floor_amt numeric; paid numeric;
 total numeric:=0; net numeric:=0; moved numeric:=0;
begin
 if new.facility_code is distinct from '06116' or new.fiscal_year is distinct from 2570
 or hp_private.spending_manager('06116') is not true then raise exception 'permission'; end if;
 perform pg_advisory_xact_lock(6116,2570);
 select * into strict b from public.hp_transfer_base where facility_code='06116' for share;
 select * into prev from public.hp_transfer_events order by revision desc limit 1;
 if new.revision<>coalesce(prev.revision,0)+1 or prev.status='approved'
 or (new.status='approved' and (prev.status is distinct from 'submitted'
 or new.changes is distinct from prev.changes or hp_private.is_admin() is not true
 or prev.snapshot is distinct from to_jsonb(b) or prev.actor=auth.uid())) then raise exception 'workflow'; end if;
 lock table public.hp_spending_reports in share mode;
 if b.verified_until<=clock_timestamp() or not exists(select from public.hp_spending_reports
 where facility_code='06116' and fiscal_year=2570 and period=0 and status='plan' and payload=b.plan)
 or jsonb_typeof(new.changes)<>'object' then raise exception 'unverified'; end if;
 for item in select r from jsonb_array_elements(b.plan->'groups') g,
 lateral jsonb_array_elements(g->'rows') r where r->>'input'='true' loop
   k:=item->>'id'; delta:=new.changes->k;
   if k is null or k=any(seen) or jsonb_typeof(delta) is distinct from 'array'
   or jsonb_array_length(delta)<>2 then raise exception 'items'; end if;
   seen:=array_append(seen,k);
   if exists(select from unnest(array[item->>'annual',b.protected_amounts->>k,delta->>0,delta->>1]) v
     where v is null or v !~ '^[0-9]{1,9}(\.[0-9]{1,2})?$') then raise exception 'amount'; end if;
   original:=(item->>'annual')::numeric; floor_amt:=(b.protected_amounts->>k)::numeric;
   minus:=(delta->>0)::numeric; plus:=(delta->>1)::numeric;
   select sum((payload->'amounts'->>k)::numeric) into paid from public.hp_spending_reports
   where facility_code='06116' and fiscal_year=2570 and period>0 and status='confirmed'
   having count(*)=count(payload->'amounts'->>k);
   if paid is null and exists(select from public.hp_spending_reports where facility_code='06116'
     and fiscal_year=2570 and period>0 and status='confirmed') or paid>floor_amt
     or minus>original-floor_amt then raise exception 'protected'; end if;
   total:=total+original; net:=net+plus-minus; moved:=moved+minus;
 end loop;
 if cardinality(seen)=0 or new.changes-seen<>'{}'::jsonb or total is distinct from (b.plan->>'annual')::numeric
 or (new.status<>'draft' and (net<>0 or moved=0)) then raise exception 'balance'; end if;
 new.actor:=auth.uid(); new.created_at:=clock_timestamp(); new.snapshot:=to_jsonb(b);
 return new;
end $$;
revoke all on function hp_private.check_transfer() from public,anon,authenticated;
create trigger validate_transfer before insert on public.hp_transfer_events for each row execute function hp_private.check_transfer();
