-- Advanced draft storage only; no change to baseline, prior drafts or official transfer status.
create table public.hp_transfer_detail_drafts (
 facility_code text not null references public.hp_transfer_base(facility_code),
 fiscal_year integer not null check(fiscal_year=2570),
 revision integer not null check(revision>0),
 changes jsonb not null check(jsonb_typeof(changes)='object'),
 advanced jsonb not null check(jsonb_typeof(advanced)='object'),
 actor uuid not null, created_at timestamptz not null, baseline_evidence text not null,
 primary key(facility_code,revision)
);
alter table public.hp_transfer_detail_drafts enable row level security;
revoke all on table public.hp_transfer_detail_drafts from public,anon,authenticated,service_role;
grant select(facility_code,fiscal_year,revision,changes,advanced,created_at) on public.hp_transfer_detail_drafts to authenticated;
grant insert(facility_code,fiscal_year,revision,changes,advanced) on public.hp_transfer_detail_drafts to authenticated;
create policy detail_draft_read on public.hp_transfer_detail_drafts
 for select to authenticated using (hp_private.spending_manager(facility_code));
create policy detail_draft_append on public.hp_transfer_detail_drafts
 for insert to authenticated with check (hp_private.spending_manager(facility_code));

create function hp_private.detail_draft_amount(value text, required boolean) returns numeric
 language plpgsql immutable set search_path='' as $$
declare n numeric;
begin
 if value is null and not required then return 0; end if;
 if value is null or value !~ '^[0-9]{1,9}([.][0-9]{1,2})?$' then raise exception 'invalid draft amount'; end if;
 n:=value::numeric;
 if required and n<=0 then raise exception 'invalid positive amount'; end if;
 return n;
end $$;
revoke all on function hp_private.detail_draft_amount(text,boolean) from public,anon,authenticated,service_role;

create function hp_private.check_transfer_detail_draft() returns trigger language plpgsql
 security definer set search_path='' as $$
declare
 b public.hp_transfer_base;
 prior integer;
 g jsonb; row_item jsonb; entry record; item jsonb; target jsonb;
 groups jsonb:='{}'; existing jsonb:='{}'; headings jsonb:='{}';
 reduces jsonb:='{}'; increases jsonb:='{}'; buckets jsonb:='{}';
 allocations jsonb:='{}'; released jsonb:='{}'; edge_out jsonb:='{}'; edge_in jsonb:='{}';
 heading text; key text; gid text; original_id text; receiver text; origin text; label text;
 annual numeric; amount numeric; minus numeric; plus numeric; assigned numeric;
begin
 if new.fiscal_year is distinct from 2570 or auth.uid() is null
  or hp_private.spending_manager(new.facility_code) is not true then raise exception 'permission'; end if;
 select * into strict b from public.hp_transfer_base where facility_code=new.facility_code for share;
 select max(revision) into prior from public.hp_transfer_detail_drafts where facility_code=new.facility_code;
 if new.revision is distinct from coalesce(prior,0)+1 then raise exception 'revision changed'; end if;
 if jsonb_typeof(new.changes) is distinct from 'object' or pg_column_size(new.changes)>32768
  or jsonb_typeof(new.advanced) is distinct from 'object' or pg_column_size(new.advanced)>65536
  or new.advanced-array['new_items','allocations','edges']<>'{}'::jsonb
  or jsonb_typeof(new.advanced->'new_items') is distinct from 'array'
  or jsonb_typeof(new.advanced->'allocations') is distinct from 'array'
  or jsonb_typeof(new.advanced->'edges') is distinct from 'array'
 then raise exception 'draft payload'; end if;
 if jsonb_array_length(new.advanced->'new_items')>40
  or jsonb_array_length(new.advanced->'allocations')>20
  or jsonb_array_length(new.advanced->'edges')>120 then raise exception 'draft limit'; end if;
 if prior is null and new.changes='{}'::jsonb
  and new.advanced='{"new_items":[],"allocations":[],"edges":[]}'::jsonb then raise exception 'empty draft'; end if;
 for g in select value from jsonb_array_elements(b.plan->'groups') loop
  gid:=g->>'id'; heading:=null;
  groups:=groups||jsonb_build_object(gid,true);
  for row_item in select value from jsonb_array_elements(g->'rows') loop
   key:=row_item->>'id';
   if row_item->'input'='true'::jsonb then
    if existing?key then raise exception 'duplicate baseline row'; end if;
    existing:=existing||jsonb_build_object(key,jsonb_build_object('group',gid,'heading',heading,'annual',row_item->'annual'));
    if heading is not null then headings:=headings||jsonb_build_object(heading,gid); end if;
   elsif row_item->'input'='false'::jsonb then heading:=key;
   else heading:=null; end if;
  end loop;
 end loop;
 for entry in select * from jsonb_each(new.changes) loop
  if not (existing?entry.key) or jsonb_typeof(entry.value) is distinct from 'array'
   or jsonb_array_length(entry.value)<>2 or entry.value='[null,null]'::jsonb then raise exception 'draft row'; end if;
  minus:=hp_private.detail_draft_amount(entry.value->>0,false);
  plus:=hp_private.detail_draft_amount(entry.value->>1,false);
  annual:=(existing->entry.key->>'annual')::numeric;
  if annual is not null and minus>annual then raise exception 'overdraw'; end if;
  if minus>0 then reduces:=reduces||jsonb_build_object(entry.key,minus); end if;
  if plus>0 then increases:=increases||jsonb_build_object(entry.key,plus); end if;
 end loop;
 for item in select value from jsonb_array_elements(new.advanced->'new_items') loop
  key:=item->>'id'; gid:=item->>'group'; heading:=nullif(item->>'heading',''); label:=trim(item->>'label');
  if jsonb_typeof(item) is distinct from 'object' or item-array['id','group','heading','label','amount']<>'{}'::jsonb
   or key is null or key !~ '^n[1-9][0-9]{0,5}$' or existing?key or increases?key
   or gid is null or not (groups?gid) or label is null or length(label) not between 1 and 120 then raise exception 'new draft item'; end if;
  if heading is not null then
   if headings->>heading is distinct from gid or exists(select from jsonb_each_text(buckets) where value=heading) then raise exception 'invalid heading'; end if;
   buckets:=buckets||jsonb_build_object(key,heading);
  end if;
  increases:=increases||jsonb_build_object(key,hp_private.detail_draft_amount(item->>'amount',true));
 end loop;
 for item in select value from jsonb_array_elements(new.advanced->'allocations') loop
  receiver:=item->>'line'; original_id:=item->>'source'; origin:=trim(item->>'origin');
  if jsonb_typeof(item) is distinct from 'object' or item-array['line','source','origin','original','items']<>'{}'::jsonb
   or receiver is null or (not (existing?receiver) and not (buckets?receiver)) or allocations?receiver
   or original_id is null or not (existing?original_id) or origin is null or length(origin) not between 1 and 120
   or jsonb_typeof(item->'items') is distinct from 'array' or jsonb_array_length(item->'items') not between 1 and 30
  then raise exception 'invalid internal allocation'; end if;
  if buckets?receiver then
   if existing->original_id->>'heading' is distinct from buckets->>receiver then raise exception 'wrong heading source'; end if;
  elsif existing->original_id->>'group' is distinct from existing->receiver->>'group' then
   raise exception 'wrong internal group'; end if;
  amount:=hp_private.detail_draft_amount(item->>'original',false);
  annual:=(existing->original_id->>'annual')::numeric;
  released:=released||jsonb_build_object(original_id,coalesce((released->>original_id)::numeric,0)+amount);
  if annual is not null and (released->>original_id)::numeric+coalesce((reduces->>original_id)::numeric,0)>annual then raise exception 'overdraw from original allocation'; end if;
  assigned:=0;
  for target in select value from jsonb_array_elements(item->'items') loop
   label:=trim(target->>'label');
   if jsonb_typeof(target) is distinct from 'object' or target-array['label','amount']<>'{}'::jsonb
    or label is null or length(label) not between 1 and 120 then raise exception 'allocation target'; end if;
   assigned:=assigned+hp_private.detail_draft_amount(target->>'amount',true);
  end loop;
  if assigned<>amount+coalesce((increases->>receiver)::numeric,0) then raise exception 'internal allocation balance'; end if;
  allocations:=allocations||jsonb_build_object(receiver,true);
 end loop;
 if buckets-(select coalesce(array_agg(k),'{}'::text[]) from jsonb_object_keys(allocations) k)<>'{}'::jsonb then raise exception 'heading without allocation'; end if;
 for item in select value from jsonb_array_elements(new.advanced->'edges') loop
  original_id:=item->>'from'; receiver:=item->>'to';
  if jsonb_typeof(item) is distinct from 'object' or item-array['from','to','amount']<>'{}'::jsonb
   or original_id is null or receiver is null or original_id=receiver or not (reduces?original_id) or not (increases?receiver) then raise exception 'invalid funding link'; end if;
  amount:=hp_private.detail_draft_amount(item->>'amount',true);
  minus:=coalesce((edge_out->>original_id)::numeric,0)+amount;
  plus:=coalesce((edge_in->>receiver)::numeric,0)+amount;
  if minus>(reduces->>original_id)::numeric or plus>(increases->>receiver)::numeric then raise exception 'funding link total'; end if;
  edge_out:=edge_out||jsonb_build_object(original_id,minus);
  edge_in:=edge_in||jsonb_build_object(receiver,plus);
 end loop;
 new.actor:=auth.uid();new.created_at:=clock_timestamp();new.baseline_evidence:=b.evidence;return new;
end $$;
revoke all on function hp_private.check_transfer_detail_draft() from public,anon,authenticated,service_role;
create trigger check_transfer_detail_draft before insert on public.hp_transfer_detail_drafts
 for each row execute function hp_private.check_transfer_detail_draft();

