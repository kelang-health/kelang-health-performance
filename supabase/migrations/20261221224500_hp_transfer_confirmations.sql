-- FY2570: independent evidence, never modify plan, raw_plan, evidence or access policies.
do $$
begin
 if (select encode(sha256(convert_to(prosrc,'UTF8')),'hex') from pg_proc
     where oid='hp_private.check_transfer()'::regprocedure) is distinct from
    'f6449ec2c6972c2dfcabd94657749100dfaeb2ff6f8326bef3de4adad88c3686'
 then raise exception 'transfer validator drift'; end if;
end $$;
alter table public.hp_transfer_base add column zero_confirmation jsonb;
create function hp_private.resolve_zero_2570(b public.hp_transfer_base) returns jsonb
language plpgsql set search_path='' as $$
declare
 code text:=b.facility_code; proof jsonb:=b.zero_confirmation;
 expected jsonb; resolved jsonb:=b.plan; rec record; key_id text; seen int:=0;
 report public.hp_spending_reports; checked int:=0; expected_total numeric; source_id text;
begin
 if code not in ('06119','45030') then
   if proof is not null then raise exception 'unexpected proof'; end if;
   return resolved;
 end if;
 expected:=case code when '06119' then '{"r22":"3","r23":"4","r52":"7","r54":"7","r55":"8","r58":"11"}'::jsonb else '{"r120":"8"}'::jsonb end;
 expected_total:=case code when '06119' then 1486100 else 4928810 end;
 if b.fiscal_year<>2570 or proof->'lines' is distinct from expected or proof->>'revision' is distinct from '2'
 or proof->>'basis' is distinct from 'unbudgeted' or proof->>'unit' is distinct from code
 or (resolved->>'annual')::numeric is distinct from expected_total or b.raw_plan<>resolved
 then raise exception 'invalid confirmation'; end if;
 select id::text into strict source_id from hp_private.original_2570
 where facility_code=code and revision=2 and payload=b.raw_plan;
 for report in select * from public.hp_spending_reports where facility_code=code
  and fiscal_year=2570 and period in (10,11) order by period for share loop
   if report.status is distinct from 'confirmed' or report.confirmed_at is null
   or report.payload->>'plan_id' is distinct from source_id or report.payload->>'plan_revision' is distinct from '2'
   or proof->'months'->>(report.period::text) is distinct from
      encode(sha256(convert_to(jsonb_build_array(report.id,report.revision,report.payload)::text,'UTF8')),'hex')
   or exists(select from jsonb_object_keys(expected) k where report.payload->'amounts'->k is distinct from '0'::jsonb)
   then raise exception 'monthly evidence changed'; end if;
   checked:=checked+1;
 end loop;
 if checked<>2 then raise exception 'monthly evidence missing'; end if;
 for rec in select g->>'id' grp,r,gi-1 i,ri-1 j from jsonb_array_elements(resolved->'groups') with ordinality gg(g,gi),
  lateral jsonb_array_elements(g->'rows') with ordinality rr(r,ri) where r->>'input'='true' loop
   key_id:=rec.r->>'id';
   if expected ? key_id then
     if rec.grp is distinct from expected->>key_id or rec.r->'annual' is distinct from 'null'::jsonb
     or jsonb_array_length(rec.r->'months') is distinct from 12
     or exists(select from jsonb_array_elements(rec.r->'months') x where x not in ('null'::jsonb,'0'::jsonb))
     then raise exception 'line evidence changed'; end if;
     resolved:=jsonb_set(resolved,array['groups',rec.i::text,'rows',rec.j::text,'annual'],'0'::jsonb,false);
     seen:=seen+1;
   elsif rec.r->>'annual' is null or (rec.r->>'annual')::numeric<0 then raise exception 'unexpected missing line'; end if;
 end loop;
 if seen<>(select count(*) from jsonb_object_keys(expected))
 or (select count(*)<>count(distinct r->>'id') or sum((r->>'annual')::numeric) is distinct from expected_total
     from jsonb_array_elements(resolved->'groups') g,lateral jsonb_array_elements(g->'rows') r where r->>'input'='true')
 or exists(select from jsonb_array_elements(resolved->'groups') g where g->>'annual' is null
     or (g->>'annual')::numeric is distinct from (select sum((r->>'annual')::numeric)
     from jsonb_array_elements(g->'rows') r where r->>'input'='true'))
 then raise exception 'annual reconciliation failed'; end if;
 return resolved;
end $$;
revoke all on function hp_private.resolve_zero_2570(public.hp_transfer_base) from public,anon,authenticated;
create function hp_private.freeze_zero_2570() returns trigger language plpgsql set search_path='' as $$
begin
 if old.zero_confirmation is not null and old.zero_confirmation is distinct from new.zero_confirmation
 then raise exception 'confirmation immutable'; end if;
 if new.write_enabled or new.zero_confirmation is distinct from old.zero_confirmation then
   perform hp_private.resolve_zero_2570(new);
 end if;
 return new;
end $$;
revoke all on function hp_private.freeze_zero_2570() from public,anon,authenticated;
create trigger freeze_zero_2570 before update of zero_confirmation,write_enabled on public.hp_transfer_base
 for each row execute function hp_private.freeze_zero_2570();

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
 if new.status='approved' and prev.snapshot is distinct from to_jsonb(b) then raise exception 'review changed'; end if;
 perform 1 from public.hp_spending_reports where facility_code=new.facility_code
 and fiscal_year=2570 and period=0 for share;
 if not exists(select from hp_private.confirmed_2570 c where c.facility_code=new.facility_code and (c.raw_plan,c.plan,c.evidence)=(b.raw_plan,b.plan,b.evidence))
 or jsonb_typeof(new.changes)<>'object' then raise exception 'unverified'; end if;
 -- Only after the original pin, session, workflow and review snapshot checks.
 resolved:=hp_private.resolve_zero_2570(b);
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
 if cardinality(seen)=0 or new.changes-seen<>'{}'::jsonb or total is distinct from (b.plan->>'annual')::numeric
 or (new.status<>'draft' and (net<>0 or moved=0)) then raise exception 'balance'; end if;
 if new.status='approved' then
   if new.plan_warnings is distinct from prev.plan_warnings then raise exception 'review changed'; end if;
   if cardinality(new.plan_warnings)>0 and new.reason is null then raise exception 'approval reason required'; end if;
 end if;
 new.snapshot:=to_jsonb(b);
 return new;
end $function$;
notify pgrst,'reload schema';
