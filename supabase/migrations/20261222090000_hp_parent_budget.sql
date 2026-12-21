-- FY2570: independent evidence, never modify plan, raw_plan, evidence or access policies.
do $$
begin
 if (select encode(sha256(convert_to(prosrc,'UTF8')),'hex') from pg_proc
     where oid='hp_private.check_transfer()'::regprocedure) is distinct from
    'e380d089e228290d4a5c1a402827e97b11888bad68b22cae78da81b2585d577e'
 then raise exception 'transfer validator drift'; end if;
end $$;
alter table public.hp_transfer_base add column parent_confirmation jsonb;

-- Project the pinned source in memory only. Keep prior snapshots unchanged outside these two units.
create function hp_private.resolve_parent_2570(b public.hp_transfer_base) returns jsonb
language plpgsql set search_path='' as $$
declare
 code text:=b.facility_code; proof jsonb:=b.parent_confirmation;
 resolved jsonb:=hp_private.resolve_zero_2570(b);
 fon boolean:=code='06117'; parent_id text:=case when fon then 'r44' else 'r51' end;
 children jsonb:=case when fon then '{"r45":45000,"r46":9000,"r47":9000,"r48":9000}'::jsonb
 else '{"r52":30000,"r53":7800,"r54":8500,"r55":8500,"r56":9000,"r57":6000}'::jsonb end;
 amount numeric:=case when fon then 864000 else 837600 end;
 expected_total numeric:=case when fon then 2900000 else 2357903 end;
 rec record; key_id text; seen text[]:='{}'; report public.hp_spending_reports;
 checked int:=0; source_id text; g11 jsonb;
begin
 if code not in ('06117','06122') then
   if proof is not null then raise exception 'unexpected parent proof'; end if;
   return resolved;
 end if;
 if b.fiscal_year is distinct from 2570 or b.raw_plan is distinct from resolved
 or proof->>'unit' is distinct from code or proof->'revision' is distinct from '2'::jsonb
 or proof->>'parent' is distinct from parent_id or proof->'child_monthly' is distinct from children
 or proof->'amount' is distinct from to_jsonb(amount)
 or resolved->'annual' is distinct from to_jsonb(expected_total)
 then raise exception 'invalid parent confirmation'; end if;
 select id::text into strict source_id from hp_private.original_2570
 where facility_code=code and revision=2 and payload=b.raw_plan;
 if fon then
   if proof->>'zero' is distinct from 'r8' then raise exception 'missing zero proof'; end if;
 for report in select * from public.hp_spending_reports where facility_code=code
  and fiscal_year=2570 and period in (10,11) order by period for share loop
   if report.status is distinct from 'confirmed' or report.confirmed_at is null
   or report.payload->>'plan_id' is distinct from source_id or report.payload->>'plan_revision' is distinct from '2'
   or proof->'months'->>(report.period::text) is distinct from
      encode(sha256(convert_to(jsonb_build_array(report.id,report.revision,report.payload)::text,'UTF8')),'hex')
   or report.payload->'amounts'->'r8' is distinct from '0'::jsonb
   then raise exception 'monthly evidence changed'; end if;
   checked:=checked+1;
 end loop;
 if checked<>2 then raise exception 'monthly evidence missing'; end if;

   select g into strict g11 from jsonb_array_elements(resolved->'groups') g where g->>'id'='11';
   if g11->'annual' is distinct from '0'::jsonb
   or not (g11->'rows' @> '[{"id":"r62","main":true,"annual":0,"source_cells":{"Q":0}}]')
   or exists(select from jsonb_array_elements(g11->'rows') r where r->'input' is distinct from 'false'::jsonb
     or (r->>'annual')::numeric<>0)
   then raise exception 'invalid empty group'; end if;
   -- No input and no allocation. Exclude only this verified zero group from transfer arithmetic.
   resolved:=jsonb_set(resolved,'{groups}',(select jsonb_agg(g order by i) from
     jsonb_array_elements(resolved->'groups') with ordinality a(g,i) where g is distinct from g11));
 end if;
 for rec in select g,r,gi-1 i,ri-1 j from jsonb_array_elements(resolved->'groups') with ordinality gg(g,gi),
   jsonb_array_elements(g->'rows') with ordinality rr(r,ri) loop
   key_id:=rec.r->>'id';
   if key_id is null or key_id=any(seen) then raise exception 'duplicate row'; end if;
   seen:=array_append(seen,key_id);
   if key_id=parent_id or children ? key_id then
     if rec.g->>'id' is distinct from '6' or rec.g->'annual' is distinct from to_jsonb(case when fon then 1903690 else 1560403 end)
     or rec.r->'input' is distinct from to_jsonb(key_id<>parent_id)
     then raise exception 'wrong hierarchy'; end if;
     if key_id=parent_id then
       if rec.r->'annual' is distinct from to_jsonb(amount)
       or rec.r->'source_cells'->(case when fon then 'Q' else 'R' end) is distinct from to_jsonb(amount)
       then raise exception 'parent source'; end if;
     elsif rec.r->'annual' is distinct from 'null'::jsonb
       or rec.r->'months' is distinct from to_jsonb(array_fill((children->>key_id)::int,array[12]))
     then raise exception 'child source'; end if;
     resolved:=jsonb_set(resolved,array['groups',rec.i::text,'rows',rec.j::text,'input'],to_jsonb(key_id=parent_id),false);
   elsif fon and key_id='r8' then
     if rec.g->>'id' is distinct from '1' or rec.g->'annual' is distinct from '0'::jsonb
       or rec.r->'input' is distinct from 'true'::jsonb or rec.r->'annual' is distinct from 'null'::jsonb
       or rec.r->'months' is distinct from to_jsonb(array_fill(null::int,array[12]))
     then raise exception 'zero source'; end if;
     resolved:=jsonb_set(resolved,array['groups',rec.i::text,'rows',rec.j::text,'annual'],'0',false);
   elsif rec.r->>'input'='true' and rec.r->>'annual' is null then raise exception 'unexpected missing line';
   end if;
 end loop;
 if not parent_id=any(seen) or (fon and not 'r8'=any(seen))
 or exists(select from jsonb_object_keys(children) k where not k=any(seen))
 or (select sum(value::int)*12 from jsonb_each_text(children))<>amount
 or (select count(*)<>count(distinct r->>'id') or sum((r->>'annual')::numeric) is distinct from expected_total
     from jsonb_array_elements(resolved->'groups') g,lateral jsonb_array_elements(g->'rows') r where r->>'input'='true')
 or exists(select from jsonb_array_elements(resolved->'groups') g where g->>'annual' is null
     or (g->>'annual')::numeric is distinct from (select sum((r->>'annual')::numeric)
     from jsonb_array_elements(g->'rows') r where r->>'input'='true'))
 then raise exception 'annual reconciliation failed'; end if;
 return resolved;
end $$;
revoke all on function hp_private.resolve_parent_2570(public.hp_transfer_base) from public,anon,authenticated;
create function hp_private.freeze_parent_2570() returns trigger language plpgsql set search_path='' as $$
begin
 if old.parent_confirmation is not null and old.parent_confirmation is distinct from new.parent_confirmation
 then raise exception 'confirmation immutable'; end if;
 if new.write_enabled or new.parent_confirmation is distinct from old.parent_confirmation then
   perform hp_private.resolve_parent_2570(new);
 end if;
 return new;
end $$;
revoke all on function hp_private.freeze_parent_2570() from public,anon,authenticated;
create trigger freeze_parent_2570 before update of parent_confirmation,write_enabled on public.hp_transfer_base
 for each row execute function hp_private.freeze_parent_2570();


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
 if new.status='approved' and prev.snapshot is distinct from (case when b.parent_confirmation is null then to_jsonb(b)-'parent_confirmation' else to_jsonb(b) end) then raise exception 'review changed'; end if;
 perform 1 from public.hp_spending_reports where facility_code=new.facility_code
 and fiscal_year=2570 and period=0 for share;
 if not exists(select from hp_private.confirmed_2570 c where c.facility_code=new.facility_code and (c.raw_plan,c.plan,c.evidence)=(b.raw_plan,b.plan,b.evidence))
 or jsonb_typeof(new.changes)<>'object' then raise exception 'unverified'; end if;
 -- Only after the original pin, session, workflow and review snapshot checks.
 resolved:=hp_private.resolve_parent_2570(b);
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
 new.snapshot:=(case when b.parent_confirmation is null then to_jsonb(b)-'parent_confirmation' else to_jsonb(b) end);
 return new;
end $function$;
