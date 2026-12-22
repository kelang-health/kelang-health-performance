-- FY2570: independent evidence, never modify plan, raw_plan, evidence or access policies.
do $$
begin
 if (select encode(sha256(convert_to(prosrc,'UTF8')),'hex') from pg_proc
     where oid='hp_private.check_transfer()'::regprocedure) is distinct from
    'd64c2922974c8ce36d52c95b850cac631964f03e0e3f599843b56767ff08475b'
 then raise exception 'transfer validator drift'; end if;
end $$;
alter table public.hp_transfer_base add column r81_confirmation jsonb;
create function hp_private.resolve_r81_2570(b public.hp_transfer_base) returns jsonb
language plpgsql set search_path='' as $$
declare
 p jsonb:=hp_private.resolve_r41_2570(b);
 proof jsonb:=b.r81_confirmation;
 rec record; n int; m jsonb; amount numeric; is_parent boolean;
 children79 numeric:=0; children86 numeric:=0;
begin
 if b.facility_code is distinct from '06118' then
   if proof is not null then raise exception 'unexpected correction'; end if;
   return p;
 end if;
 if b.fiscal_year is distinct from 2570 or p is distinct from b.raw_plan
 or p->'annual' is distinct from '2395850'::jsonb
 or proof-'confirmed_at' is distinct from '{"unit":"06118","year":2570,"revision":2,"line":"r81","slots":[5,10],"source":12350,"verified":13000,"old_sum":157950,"new_sum":159250,"basis":"owner confirmed 245 days x 650","pin":"3b4e2db725efbf3fa5a748e85687f3140bef21d212cd4c2f44bfbd6ab576cbfd"}'::jsonb
 or not exists(select from hp_private.original_2570 where facility_code='06118' and revision=2 and payload=p
 and encode(sha256(convert_to(jsonb_build_array(id,revision,payload)::text,'UTF8')),'hex')=proof->>'pin')
 then raise exception 'invalid r81 evidence'; end if;
 for n in 79..89 loop
   select g,r,gi-1 i,ri-1 j into strict rec from jsonb_array_elements(p->'groups') with ordinality gg(g,gi),
   jsonb_array_elements(g->'rows') with ordinality rr(r,ri) where r->>'id'='r'||n;
   is_parent:=n in (79,86);
   m:=rec.r->'months';
   if (rec.g @> '{"id":"6","annual":1341064}') is not true
   or rec.r->'input' is distinct from to_jsonb(not is_parent)
   or jsonb_array_length(m) is distinct from 12
   or exists(select from jsonb_array_elements(m) x where jsonb_typeof(x)<>'number' or x::numeric<0)
   then raise exception 'hierarchy changed'; end if;
   select sum(x::numeric) into amount from jsonb_array_elements(m) x;
   if n=81 then
     if (rec.r @> '{"source_row":81,"code":"6.1.4.2","source_cells":{"I":12350,"N":12350}}') is not true
     or amount<>157950 or m->4 is distinct from '12350'::jsonb or m->9 is distinct from '12350'::jsonb
     then raise exception 'r81 source changed'; end if;
     m:=jsonb_set(jsonb_set(m,'{4}','13000'),'{9}','13000');
     select sum(x::numeric) into amount from jsonb_array_elements(m) x;
     if amount<>245*650 then raise exception 'daily total'; end if;
     p:=jsonb_set(p,array['groups',rec.i::text,'rows',rec.j::text,'months'],m,false);
   end if;
   if is_parent then
     if amount<>(case when n=79 then 771250 else 422434 end)
     or rec.r->'annual' is distinct from to_jsonb(amount)
     or rec.r->'source_cells'->'Q' is distinct from to_jsonb(amount)
     then raise exception 'parent changed'; end if;
   elsif rec.r->'annual' is distinct from 'null'::jsonb then raise exception 'child annual changed';
   elsif n<86 then children79:=children79+amount;
   else children86:=children86+amount;
   end if;
   p:=jsonb_set(p,array['groups',rec.i::text,'rows',rec.j::text,'input'],to_jsonb(is_parent),false);
 end loop;
 if children79<>771250 or children86<>422434 then raise exception 'child reconciliation'; end if;
 if (select count(*)<>count(distinct r->>'id') or count(*)<>count(r->>'annual')
 or sum((r->>'annual')::numeric) is distinct from 2395850 from jsonb_array_elements(p->'groups') g,
 jsonb_array_elements(g->'rows') r where r->>'input'='true')
 or exists(select from jsonb_array_elements(p->'groups') g where g->>'annual' is null
 or (g->>'annual')::numeric is distinct from (select sum((r->>'annual')::numeric)
 from jsonb_array_elements(g->'rows') r where r->>'input'='true'))
 then raise exception 'annual reconciliation failed'; end if;
 return p;
end $$;
revoke all on function hp_private.resolve_r81_2570(public.hp_transfer_base) from public,anon,authenticated;
create function hp_private.freeze_r81_2570() returns trigger language plpgsql set search_path='' as $$
begin
 if old.r81_confirmation is not null and old.r81_confirmation is distinct from new.r81_confirmation
 then raise exception 'confirmation immutable'; end if;
 if new.write_enabled or new.r81_confirmation is distinct from old.r81_confirmation then
   perform hp_private.resolve_r81_2570(new);
 end if;
 return new;
end $$;
revoke all on function hp_private.freeze_r81_2570() from public,anon,authenticated;
create trigger freeze_r81_2570 before update of r81_confirmation,write_enabled on public.hp_transfer_base
 for each row execute function hp_private.freeze_r81_2570();




CREATE OR REPLACE FUNCTION hp_private.check_transfer()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 b public.hp_transfer_base;
 resolved jsonb;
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
 if new.status='approved' and prev.snapshot is distinct from (case when b.r81_confirmation is not null then to_jsonb(b) when b.r41_confirmation is not null then (to_jsonb(b)-'r81_confirmation') when b.parent_confirmation is null then (to_jsonb(b)-'r81_confirmation')-'r41_confirmation'-'parent_confirmation' else (to_jsonb(b)-'r81_confirmation')-'r41_confirmation' end) then raise exception 'review changed'; end if;
 perform 1 from public.hp_spending_reports where facility_code=new.facility_code
 and fiscal_year=2570 and period=0 for share;
 if not exists(select from hp_private.confirmed_2570 c where c.facility_code=new.facility_code and (c.raw_plan,c.plan,c.evidence)=(b.raw_plan,b.plan,b.evidence))
 or jsonb_typeof(new.changes)<>'object' then raise exception 'unverified'; end if;
 -- Only after the original pin, session, workflow and review snapshot checks.
 resolved:=hp_private.resolve_r81_2570(b);
 if exists(select from jsonb_array_elements(resolved->'groups') g
   where g->>'annual' is null or (g->>'annual')::numeric is distinct from
   (select sum((r->>'annual')::numeric) from jsonb_array_elements(g->'rows') r where r->>'input'='true'))
 then raise exception 'group balance'; end if;
 for item in select r from jsonb_array_elements(resolved->'groups') g,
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
 -- The pinned parent schedule differs from the confirmed children in October and November.
 if b.facility_code='06118' then
   new.plan_warnings:=array_append(new.plan_warnings,'r79:schedule');
 end if;
 if cardinality(seen)=0 or new.changes-seen<>'{}'::jsonb or total is distinct from (b.plan->>'annual')::numeric
 or (new.status<>'draft' and (net<>0 or moved=0)) then raise exception 'balance'; end if;
 if new.status='approved' then
   if new.plan_warnings is distinct from prev.plan_warnings then raise exception 'review changed'; end if;
   if cardinality(new.plan_warnings)>0 and new.reason is null then raise exception 'approval reason required'; end if;
 end if;
 new.snapshot:=(case when b.r81_confirmation is not null then to_jsonb(b) when b.r41_confirmation is not null then (to_jsonb(b)-'r81_confirmation') when b.parent_confirmation is null then (to_jsonb(b)-'r81_confirmation')-'r41_confirmation'-'parent_confirmation' else (to_jsonb(b)-'r81_confirmation')-'r41_confirmation' end);
 return new;
end $function$;

do $$
begin
 perform 1 from public.hp_spending_reports where facility_code='06118' and fiscal_year=2570 and period=0 for share;
 update public.hp_transfer_base b set write_enabled=true,
 r81_confirmation='{"unit":"06118","year":2570,"revision":2,"line":"r81","slots":[5,10],"source":12350,"verified":13000,"old_sum":157950,"new_sum":159250,"basis":"owner confirmed 245 days x 650","pin":"3b4e2db725efbf3fa5a748e85687f3140bef21d212cd4c2f44bfbd6ab576cbfd"}'::jsonb
 || jsonb_build_object('confirmed_at',clock_timestamp())
 where b.facility_code='06118' and fiscal_year=2570 and not write_enabled and r81_confirmation is null
 and exists(select from hp_private.confirmed_2570 c where c.facility_code=b.facility_code
   and (c.raw_plan,c.plan,c.evidence)=(b.raw_plan,b.plan,b.evidence))
 and not exists(select from public.hp_transfer_events e where e.facility_code=b.facility_code);
 if not found then raise exception 'base changed'; end if;
end $$;
