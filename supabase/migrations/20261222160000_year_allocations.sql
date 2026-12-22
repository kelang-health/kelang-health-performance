begin;
create table hp_private.year_allocations (
 facility text not null, fy int not null check(fy=2570), kind text not null,
 rev int not null, version int not null, pin text not null, cells jsonb not null,
 actor uuid not null, recorded timestamptz not null default clock_timestamp(),
 primary key(facility,fy,kind,rev,version)
);
alter table hp_private.year_allocations enable row level security;
revoke all on hp_private.year_allocations from public,anon,authenticated;
create table hp_private.year_certificates(
 facility text not null, fy int not null check(fy=2570), rev int not null,
 version int not null, pin text not null, cells jsonb not null, signed_by uuid not null,
 signed_at timestamptz not null default clock_timestamp(), primary key(facility,fy,rev)
);
alter table hp_private.year_certificates enable row level security;
revoke all on hp_private.year_certificates,hp_private.year_allocations from public,anon,authenticated,service_role;
create function public.hp_year_allocation(unit_code text,fy_key int,mode_key text,revision_key int,
 expected int,token text,line_key text,amounts jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 b public.hp_transfer_base; d public.hp_transfer_detail_drafts; e public.hp_transfer_events;
 plan jsonb; changes jsonb; added jsonb:='[]'; g jsonb; r jsonb; delta jsonb;
 targets jsonb:='{}'; old hp_private.year_allocations; result jsonb; fingerprint text;
 a numeric; z numeric; x numeric; y numeric; t numeric:=0; original numeric; groups_seen int[]:='{}';
 v int; k text; monthly numeric; sources numeric; complete boolean;
 cert hp_private.year_certificates; signing boolean:=mode_key='certify'; eligible boolean:=false;
 fixed jsonb:='{}'; months jsonb;
begin
 if auth.uid() is null or hp_private.spending_manager(unit_code) is not true or fy_key is distinct from 2570
 then raise exception 'permission'; end if;
 if signing then
  if line_key is not null or amounts is not null then raise exception 'invalid certification';end if;
  mode_key:='standard';
 end if;
 if line_key is null and amounts is not null then raise exception 'invalid cells'; end if;
 if signing or line_key is not null then
  perform 1 from public.hp_transfer_base where facility_code=unit_code and fiscal_year=2570 for update;
 end if;
 select * into strict b from public.hp_transfer_base where facility_code=unit_code and fiscal_year=2570;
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
  if revision_key is distinct from e.revision or e.status not in ('draft','returned','approved') then raise exception 'revision locked'; end if;
  changes:=e.changes;
  if e.status='approved' then
   if e.snapshot->'plan' is distinct from b.plan or e.snapshot->>'evidence' is distinct from b.evidence
    or not exists(select from public.hp_transfer_events p where p.facility_code=unit_code and p.fiscal_year=2570
     and p.revision=e.revision-1 and p.status='submitted' and p.changes=e.changes and p.actor<>e.actor)
    then raise exception 'approval mismatch';end if;
   select * into cert from hp_private.year_certificates where facility=unit_code and fy=2570 and rev=e.revision;
   eligible:=hp_private.is_admin() is true and auth.uid()=e.actor and not exists(
    select from hp_private.year_allocations where facility=unit_code and fy=2570 and kind='standard' and rev=e.revision and actor=auth.uid());
   if line_key is not null and (e.actor=auth.uid() or cert.rev is not null) then raise exception 'locked';end if;
  end if;
 else raise exception 'mode';end if;
 if signing and (not eligible or cert.rev is not null) then raise exception 'certification denied';end if;
 if jsonb_typeof(changes) is distinct from 'object' or jsonb_typeof(added) is distinct from 'array' then raise exception 'invalid draft';end if;
 fingerprint:=encode(sha256(convert_to(jsonb_build_array(b.evidence,b.raw_plan,plan,mode_key,revision_key,changes,added,e.actor,e.created_at,e.status)::text,'UTF8')),'hex');
 for g in select value from jsonb_array_elements(plan->'groups') loop
  v:=(g->>'id')::int;
  if v is null or v not between 1 and 11 or v=any(groups_seen) then raise exception 'group';end if;
  groups_seen:=array_append(groups_seen,v); original:=0;
  for r in select value from jsonb_array_elements(g->'rows') where value->>'input'='true' loop
   k:=r->>'id'; a:=(r->>'annual')::numeric*100; delta:=changes->k;
   x:=coalesce((delta->>0)::numeric,0)*100; y:=coalesce((delta->>1)::numeric,0)*100;
   if a is null or a<0 or a<>trunc(a) or targets?k or x<0 or y<0 or x>a or x<>trunc(x) or y<>trunc(y) then raise exception 'line';end if;
   if x=0 and y=0 and jsonb_typeof(r->'months')='array' then
    select jsonb_agg(n::numeric*100 order by i) into months
    from jsonb_array_elements_text(r->'months') with ordinality u(n,i)
    where n ~ '^[0-9]{1,10}([.][0-9]{1,2})?$'
    having count(*)=12 and jsonb_array_length(r->'months')=12 and sum(n::numeric*100)=a;
    if months is not null then fixed:=fixed||jsonb_build_object(k,months);end if;
   end if;
   original:=original+a; targets:=targets||jsonb_build_object(k,a-x+y); t:=t+a-x+y;
  end loop;
  if original is distinct from (g->>'annual')::numeric*100 then raise exception 'base total';end if;
 end loop;
 -- The existing resolver removes only these verified empty zero groups.
 if unit_code in ('06117','06120') and not (11=any(groups_seen)) and exists(
  select from jsonb_array_elements(b.plan->'groups') h where h->>'id'='11' and (h->>'annual')::numeric=0
   and not exists(select from jsonb_array_elements(h->'rows') child where child->>'input'='true'))
 then groups_seen:=array_append(groups_seen,11); end if;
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
  if jsonb_typeof(amounts) is distinct from 'array' then raise exception 'invalid cells';end if;
  if not targets?line_key or jsonb_array_length(amounts) is distinct from 14 or exists(
   select from jsonb_array_elements(amounts) n where jsonb_typeof(n)<>'number' or n::text !~ '^[0-9]{1,13}$') then raise exception 'invalid cells';end if;
  select sum(n::numeric) filter(where i<=2),sum(n::numeric) filter(where i>2) into sources,monthly from jsonb_array_elements_text(amounts) with ordinality f(n,i);
  z:=(targets->>line_key)::numeric;
  if sources<>z or monthly<>z then raise exception 'source/month difference in satang: % / %',z-sources,z-monthly;end if;
  if fixed?line_key and (amounts-0-0) is distinct from fixed->line_key then raise exception 'original months';end if;
  result:=result||jsonb_build_object(line_key,amounts);v:=v+1;
  insert into hp_private.year_allocations(facility,fy,kind,rev,version,pin,cells,actor)
   values(unit_code,2570,mode_key,revision_key,v,fingerprint,result,auth.uid());
 end if;
 -- Each nonzero item must reconcile independently. Their disjoint union covers all 11 groups.
 complete:=not exists(select from jsonb_each_text(targets) j where j.value::numeric>0 and not result?j.key);
 if signing then
  if not complete or expected is distinct from v or token is distinct from fingerprint then raise exception 'incomplete or stale';end if;
  insert into hp_private.year_certificates(facility,fy,rev,version,pin,cells,signed_by)
   values(unit_code,2570,e.revision,v,fingerprint,result,auth.uid()) returning * into cert;
 end if;
 if cert.rev is not null then
  if not complete or cert.version<>v or cert.pin<>fingerprint or cert.cells<>result or cert.signed_by<>e.actor then raise exception 'certificate mismatch';end if;
  return jsonb_build_object('status','certified','revision',cert.rev,'signed_at',cert.signed_at,'version',cert.version,
    'token',cert.pin,'cells',cert.cells,'complete',true);
 end if;
 return jsonb_build_object('can_sign',eligible,'can_edit',e.actor is distinct from auth.uid() or e.status is distinct from 'approved','complete',complete,'version',v,'token',fingerprint,'cells',result,'status','draft');
end $$;
revoke all on function public.hp_year_allocation(text,int,text,int,int,text,text,jsonb) from public,anon,service_role;
grant execute on function public.hp_year_allocation(text,int,text,int,int,text,text,jsonb) to authenticated;
create table hp_private.detail_reviews(
 unit_code text not null, fy int not null check(fy=2570), seq int not null,
 draft_rev int not null, phase text not null check(phase in ('submitted','returned','approved','certified')),
 pin text not null, actor uuid not null, recorded timestamptz not null default clock_timestamp(),
 explanation text, warnings text[] not null, snapshot jsonb not null,
 primary key(unit_code,fy,seq)
);
alter table hp_private.detail_reviews enable row level security;
revoke all on hp_private.detail_reviews from public,anon,authenticated,service_role;

-- All competing paths acquire the same base lock before inspecting state.
create function hp_private.guard_detail_round() returns trigger
language plpgsql security definer set search_path='' as $$
declare u text; last_event hp_private.detail_reviews;
begin
 if tg_table_name='year_allocations' then
  if new.kind<>'detail' then return new;end if;
  u:=new.facility;
 else u:=new.facility_code;end if;
 perform 1 from public.hp_transfer_base where facility_code=u and fiscal_year=2570 for update;
 select * into last_event from hp_private.detail_reviews where unit_code=u and fy=2570 order by seq desc limit 1;
 if last_event.phase in ('submitted','certified') or
    (last_event.phase='approved' and (tg_table_name<>'year_allocations' or last_event.actor=auth.uid()))
 then raise exception 'detail locked';end if;
 return new;
end $$;
revoke all on function hp_private.guard_detail_round() from public,anon,authenticated,service_role;
create trigger a_detail_lock before insert on public.hp_transfer_events for each row execute function hp_private.guard_detail_round();
create trigger a_detail_lock before insert on public.hp_transfer_detail_drafts for each row execute function hp_private.guard_detail_round();
create trigger a_detail_lock before insert on hp_private.year_allocations for each row execute function hp_private.guard_detail_round();

create function public.hp_detail_review(u text, rev int, prior int, action_key text, explanation_text text,
 expected_pin text, allocation_version int) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 b public.hp_transfer_base; d public.hp_transfer_detail_drafts; p hp_private.detail_reviews;
 a jsonb; plan jsonb; row_item jsonb; k text; after_amount numeric; oct numeric; nov numeric;
 funding numeric; moved numeric:=0; alerts text[]:='{}'; digest_key text; next_seq int;
 who uuid:=auth.uid(); note text; doc jsonb;
begin
 if action_key='effective' then
  if who is null or hp_private.spending_view(u) is not true then raise exception 'permission';end if;
  select * into p from hp_private.detail_reviews where unit_code=u and fy=2570 order by seq desc limit 1;
  if not found or p.phase not in ('approved','certified') then return '{}'::jsonb;end if;
  return jsonb_build_object('phase',p.phase,'year_total',p.snapshot->'annual','moved',p.snapshot->'moved',
   'warnings','[]'::jsonb,'complete',p.phase='certified',
   'proposal',jsonb_build_object('revision',p.draft_rev,'changes',p.snapshot->'draft'->'changes','advanced',p.snapshot->'draft'->'advanced'),
   'certified',case when p.phase='certified' then jsonb_build_object('status','certified','revision',p.draft_rev,
    'version',p.snapshot->'allocation'->'version','complete',true,'signed_at',p.recorded,'cells',p.snapshot->'allocation'->'cells') end);
 end if;
 if who is null or hp_private.spending_manager(u) is not true then raise exception 'permission';end if;
 if action_key is null or action_key not in ('read','submit','return','approve','certify') then raise exception 'action';end if;
 if action_key<>'read' then
  perform 1 from public.hp_transfer_base where facility_code=u and fiscal_year=2570 for update;
 end if;
 select * into strict b from public.hp_transfer_base where facility_code=u and fiscal_year=2570;
 select * into strict d from public.hp_transfer_detail_drafts where facility_code=u and fiscal_year=2570 order by revision desc limit 1;
 select * into p from hp_private.detail_reviews where unit_code=u and fy=2570 order by seq desc limit 1;
 next_seq:=coalesce(p.seq,0)+1;
 if rev is distinct from d.revision or (action_key<>'read' and prior is distinct from next_seq-1) then raise exception 'stale';end if;
 if exists(select from public.hp_transfer_events where facility_code=u and fiscal_year=2570 and status in ('submitted','approved')
   and revision=(select max(revision) from public.hp_transfer_events where facility_code=u and fiscal_year=2570))
 then raise exception 'standard active';end if;
 -- Reuse validated one-level annual projection, group coverage, satang and total checks.
 a:=public.hp_year_allocation(u,2570,'detail',rev,null,null,null,null);
 plan:=hp_private.resolve_r81_2570(b);
 if jsonb_array_length(d.advanced->'new_items')=0 then raise exception 'new items only';end if;
 for row_item in select r from jsonb_array_elements(plan->'groups') g,jsonb_array_elements(g->'rows') r where r->>'input'='true'
  union all select n||jsonb_build_object('annual',0,'is_new',true) from jsonb_array_elements(d.advanced->'new_items') n loop
  k:=row_item->>'id';
  select coalesce(sum((edge->>'amount')::numeric),0) into funding from jsonb_array_elements(d.advanced->'edges') edge where edge->>'from'=k;
  if funding<>coalesce((d.changes->k->>0)::numeric,0) then raise exception 'unpaired debit';end if;
  moved:=moved+funding;
  after_amount:=(row_item->>'annual')::numeric-funding;
  select coalesce(sum((edge->>'amount')::numeric),0) into funding from jsonb_array_elements(d.advanced->'edges') edge where edge->>'to'=k;
  if funding<>(case when row_item->>'is_new'='true' then (row_item->>'amount')::numeric else coalesce((d.changes->k->>1)::numeric,0) end) then raise exception 'unpaired credit';end if;
  after_amount:=after_amount+funding;
  oct:=case when row_item->'months'->>0 ~ '^[0-9]{1,9}([.][0-9]{1,2})?$' then (row_item->'months'->>0)::numeric end;
  nov:=case when row_item->'months'->>1 ~ '^[0-9]{1,9}([.][0-9]{1,2})?$' then (row_item->'months'->>1)::numeric end;
  if oct is null or nov is null then alerts:=array_append(alerts,k||':missing');end if;
  if greatest(oct,nov,oct+nov)>after_amount then alerts:=array_append(alerts,k||':above');end if;
 end loop;
 if moved<=0 then raise exception 'no transfer';end if;
 if u='06118' then alerts:=array_append(alerts,'r79:schedule');end if;
 doc:=jsonb_build_object('draft',to_jsonb(d),'annual',plan->'annual','moved',moved,'base',a->'token','warnings',alerts);
 digest_key:=encode(sha256(convert_to(doc::text,'UTF8')),'hex');
 if action_key='read' then
  if p.draft_rev=rev and p.pin is distinct from digest_key then raise exception 'snapshot changed';end if;
  return jsonb_build_object('phase',case when p.draft_rev=rev then p.phase else 'draft' end,'seq',next_seq-1,
   'history',(select jsonb_agg(jsonb_build_object('phase',h.phase,'rev',h.draft_rev,'time',h.recorded,'reason',h.explanation,'seq',h.seq) order by h.seq)
     from hp_private.detail_reviews h where h.unit_code=u and h.fy=2570),
   'can_review',hp_private.is_admin() is true and not exists(select from hp_private.detail_reviews where unit_code=u and phase='submitted' and actor=who)
    and not exists(select from public.hp_transfer_detail_drafts where facility_code=u and actor=who)
    and not exists(select from hp_private.year_allocations where facility=u and kind='detail' and year_allocations.rev=d.revision and actor=who),
   'original_approver',p.phase='approved' and p.actor=who,
   'year_total',plan->'annual','moved',moved,'pin',digest_key,'warnings',alerts,'reason',p.explanation,'version',a->'version','complete',a->'complete',
   'certified',case when p.phase='certified' and p.pin=digest_key and p.draft_rev=rev then jsonb_build_object('status','certified','revision',rev,'version',p.snapshot->'allocation'->'version','complete',true,'signed_at',p.recorded,'cells',p.snapshot->'allocation'->'cells') end);
 end if;
 if digest_key is distinct from expected_pin or allocation_version is distinct from (a->>'version')::int then raise exception 'stale';end if;
 note:=nullif(btrim(explanation_text,E' \t\r\n\f'||U&'\000B\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\200B\2028\2029\202F\205F\3000\FEFF'),'');
 if length(note)>1000 then raise exception 'reason length';end if;
 if action_key='submit' then
  if p.seq is not null and (p.phase<>'returned' or rev<=p.draft_rev) then raise exception 'new revision required';end if;
  action_key:='submitted';
 else
  if hp_private.is_admin() is not true or who=d.actor or exists(select from hp_private.detail_reviews where unit_code=u and phase='submitted' and actor=who)
   or exists(select from public.hp_transfer_detail_drafts where facility_code=u and actor=who)
   or exists(select from hp_private.year_allocations where facility=u and kind='detail' and year_allocations.rev=d.revision and actor=who)
   then raise exception 'segregation';end if;
  if p.pin is distinct from digest_key or p.draft_rev is distinct from rev then raise exception 'snapshot changed';end if;
  if action_key='certify' then
   if p.phase<>'approved' or p.actor<>who or a->>'complete' is distinct from 'true' then raise exception 'certificate denied';end if;
   doc:=doc||jsonb_build_object('allocation',a,'approval_seq',p.seq);action_key:='certified';
  else
   if p.phase<>'submitted' then raise exception 'not submitted';end if;
   if (action_key='return' or cardinality(alerts)>0) and note is null then raise exception 'reason required';end if;
   action_key:=case action_key when 'approve' then 'approved' else 'returned' end;
  end if;
 end if;
 insert into hp_private.detail_reviews(unit_code,fy,seq,draft_rev,phase,pin,actor,explanation,warnings,snapshot)
 values(u,2570,next_seq,rev,action_key,digest_key,who,note,alerts,doc);
 return jsonb_build_object('phase',action_key,'seq',next_seq);
end $$;
revoke all on function public.hp_detail_review(text,int,int,text,text,text,int) from public,anon,service_role;
grant execute on function public.hp_detail_review(text,int,int,text,text,text,int) to authenticated;
commit;
