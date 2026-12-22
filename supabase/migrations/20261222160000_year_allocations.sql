begin;
create table hp_private.year_allocations (
 facility text not null, fy int not null check(fy=2570), kind text not null,
 rev int not null, version int not null, pin text not null, cells jsonb not null,
 actor uuid not null, recorded timestamptz not null default clock_timestamp(),
 primary key(facility,fy,kind,rev,version)
);
alter table hp_private.year_allocations enable row level security;
revoke all on hp_private.year_allocations from public,anon,authenticated;
create function public.hp_year_allocation(unit_code text,fy_key int,mode_key text,revision_key int,
 expected int,token text,line_key text,amounts jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 b public.hp_transfer_base; d public.hp_transfer_detail_drafts; e public.hp_transfer_events;
 plan jsonb; changes jsonb; added jsonb:='[]'; g jsonb; r jsonb; delta jsonb;
 targets jsonb:='{}'; old hp_private.year_allocations; result jsonb; fingerprint text;
 a numeric; z numeric; x numeric; y numeric; t numeric:=0; original numeric; groups_seen int[]:='{}';
 v int; k text; monthly numeric; sources numeric; complete boolean;
begin
 if auth.uid() is null or hp_private.spending_manager(unit_code) is not true or fy_key is distinct from 2570
 then raise exception 'permission'; end if;
 select * into strict b from public.hp_transfer_base where facility_code=unit_code and fiscal_year=2570 for update;
 if b.write_enabled is not true or not exists(select from hp_private.confirmed_2570 c where c.facility_code=unit_code
 and (c.raw_plan,c.plan,c.evidence)=(b.raw_plan,b.plan,b.evidence)) then raise exception 'baseline'; end if;
 plan:=hp_private.resolve_r81_2570(b);
 if mode_key='detail' then
  select * into strict d from public.hp_transfer_detail_drafts where facility_code=unit_code and fiscal_year=2570 order by revision desc limit 1;
  if revision_key is distinct from d.revision or d.baseline_evidence is distinct from b.evidence
   or d.advanced->'allocations' is distinct from '[]'::jsonb then raise exception 'revision or unsupported allocation'; end if;
  changes:=d.changes; added:=d.advanced->'new_items';
 elsif mode_key='standard' then
  select * into strict e from public.hp_transfer_events where facility_code=unit_code and fiscal_year=2570 order by revision desc limit 1;
  if revision_key is distinct from e.revision or e.status not in ('draft','returned') then raise exception 'revision locked'; end if;
  changes:=e.changes;
 else raise exception 'mode';end if;
 fingerprint:=encode(sha256(convert_to(jsonb_build_array(b.evidence,b.raw_plan,plan,mode_key,revision_key,changes,added)::text,'UTF8')),'hex');
 for g in select value from jsonb_array_elements(plan->'groups') loop
  v:=(g->>'id')::int;
  if v is null or v not between 1 and 11 or v=any(groups_seen) then raise exception 'group';end if;
  groups_seen:=array_append(groups_seen,v); original:=0;
  for r in select value from jsonb_array_elements(g->'rows') where value->>'input'='true' loop
   k:=r->>'id'; a:=(r->>'annual')::numeric*100; delta:=changes->k;
   x:=coalesce((delta->>0)::numeric,0)*100; y:=coalesce((delta->>1)::numeric,0)*100;
   if a is null or a<0 or a<>trunc(a) or targets?k or x<0 or y<0 or x>a or x<>trunc(x) or y<>trunc(y) then raise exception 'line';end if;
   original:=original+a; targets:=targets||jsonb_build_object(k,a-x+y); t:=t+a-x+y;
  end loop;
  if original is distinct from (g->>'annual')::numeric*100 then raise exception 'base total';end if;
 end loop;
 if cardinality(groups_seen)<>11 or changes-array(select jsonb_object_keys(targets))<>'{}'::jsonb then raise exception 'coverage';end if;
 for r in select value from jsonb_array_elements(added) loop
  k:=r->>'id'; z:=(r->>'amount')::numeric*100;
  if targets?k or (r->>'group')::int is null or (r->>'group')::int not between 1 and 11 or z is null or z<=0 or trunc(z)<>z then raise exception 'new item';end if;
  targets:=targets||jsonb_build_object(k,z);t:=t+z;
 end loop;
 if t is distinct from (plan->>'annual')::numeric*100 then raise exception 'annual balance';end if;
 select * into old from hp_private.year_allocations where facility=unit_code and fy=2570 and kind=mode_key and rev=revision_key order by version desc limit 1;
 if found and old.pin<>fingerprint then raise exception 'snapshot changed';end if;
 v:=coalesce(old.version,0); result:=coalesce(old.cells,'{}');
 if line_key is not null then
  if expected is distinct from v or token is distinct from fingerprint then raise exception 'stale';end if;
  if not targets?line_key or jsonb_array_length(amounts) is distinct from 14 or exists(
   select from jsonb_array_elements(amounts) n where jsonb_typeof(n)<>'number' or n::text !~ '^[0-9]{1,13}$') then raise exception 'invalid cells';end if;
  select sum(n::numeric) filter(where i<=2),sum(n::numeric) filter(where i>2) into sources,monthly from jsonb_array_elements_text(amounts) with ordinality f(n,i);
  z:=(targets->>line_key)::numeric;
  if sources<>z or monthly<>z then raise exception 'source/month difference in satang: % / %',z-sources,z-monthly;end if;
  result:=result||jsonb_build_object(line_key,amounts);v:=v+1;
  insert into hp_private.year_allocations(facility,fy,kind,rev,version,pin,cells,actor)
   values(unit_code,2570,mode_key,revision_key,v,fingerprint,result,auth.uid());
 end if;
 -- Each nonzero item must reconcile independently. Their disjoint union covers all 11 groups.
 complete:=not exists(select from jsonb_each_text(targets) j where j.value::numeric>0 and not result?j.key);
 return jsonb_build_object('complete',complete,'version',v,'token',fingerprint,'cells',result,'status','draft');
end $$;
revoke all on function public.hp_year_allocation(text,int,text,int,int,text,text,jsonb) from public,anon,service_role;
grant execute on function public.hp_year_allocation(text,int,text,int,int,text,text,jsonb) to authenticated;
commit;
