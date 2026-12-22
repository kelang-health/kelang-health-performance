-- Isolated review proposal only. Requires PR 24 at 7a22191.
begin;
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
  return jsonb_build_object('phase',case when p.draft_rev=rev then p.phase else 'draft' end,'seq',next_seq-1,
   'pin',digest_key,'warnings',alerts,'reason',p.explanation,'version',a->'version','complete',a->'complete',
   'certified',case when p.phase='certified' and p.pin=digest_key and p.draft_rev=rev then p.snapshot->'allocation' end);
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
