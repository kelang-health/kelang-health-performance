-- Provisional, non-effective drafts only. Never write to the annual baseline,
-- official transfer history, reported expenditures or approval workflow.
create table public.hp_transfer_proposals (
 facility_code text not null references public.hp_transfer_base(facility_code),
 fiscal_year integer not null check(fiscal_year=2570),
 revision integer not null check(revision>0),
 changes jsonb not null check(jsonb_typeof(changes)='object'),
 actor uuid not null,
 created_at timestamptz not null,
 primary key(facility_code,revision)
);
alter table public.hp_transfer_proposals enable row level security;
revoke all on table public.hp_transfer_proposals from public,anon,authenticated,service_role;
grant select(facility_code,fiscal_year,revision,changes,created_at) on public.hp_transfer_proposals to authenticated;
grant insert(facility_code,fiscal_year,revision,changes) on public.hp_transfer_proposals to authenticated;
create policy proposal_select_2570 on public.hp_transfer_proposals
 for select to authenticated using (hp_private.spending_manager(facility_code));
create policy proposal_insert_2570 on public.hp_transfer_proposals
 for insert to authenticated with check (hp_private.spending_manager(facility_code));

create function hp_private.check_transfer_proposal_2570() returns trigger language plpgsql
 security definer set search_path='' as $$
declare
 b public.hp_transfer_base;
 prior integer;
 item record;
 annual text;
 side text;
begin
 if new.fiscal_year is distinct from 2570 or auth.uid() is null
  or hp_private.spending_manager(new.facility_code) is not true then
  raise exception 'permission';
 end if;
 select * into strict b from public.hp_transfer_base
 where facility_code=new.facility_code for share;
 if b.write_enabled then raise exception 'use official workflow'; end if;
 if jsonb_typeof(new.changes) is distinct from 'object' or pg_column_size(new.changes)>32768
  then raise exception 'proposal payload'; end if;
 select max(revision) into prior from public.hp_transfer_proposals
 where facility_code=new.facility_code;
 if new.revision is distinct from coalesce(prior,0)+1 then raise exception 'revision changed'; end if;
 if new.changes='{}'::jsonb and prior is null then raise exception 'empty proposal'; end if;
 for item in select * from jsonb_each(new.changes) loop
  if jsonb_typeof(item.value) is distinct from 'array' or jsonb_array_length(item.value)<>2
   then raise exception 'invalid proposal item'; end if;
  select (r->>'annual') into strict annual from jsonb_array_elements(b.plan->'groups') g,
   lateral jsonb_array_elements(g->'rows') r where r->>'input'='true' and r->>'id'=item.key;
  if item.value='[null,null]'::jsonb then raise exception 'empty proposal item'; end if;
  for side in select value from jsonb_array_elements_text(item.value) loop
   if side is not null and side !~ '^[0-9]{1,9}([.][0-9]{1,2})?$' then raise exception 'invalid proposal amount'; end if;
  end loop;
  if annual ~ '^[0-9]{1,9}([.][0-9]{1,2})?$'
   and (item.value->>0)::numeric>annual::numeric then raise exception 'overdraw'; end if;
 end loop;
 new.actor:=auth.uid(); new.created_at:=clock_timestamp();
 return new;
end $$;
revoke all on function hp_private.check_transfer_proposal_2570() from public,anon,authenticated,service_role;
create trigger validate_transfer_proposal_2570 before insert on public.hp_transfer_proposals
 for each row execute function hp_private.check_transfer_proposal_2570();
