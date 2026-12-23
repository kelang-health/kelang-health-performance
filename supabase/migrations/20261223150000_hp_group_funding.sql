-- FY2570: funding source per plan group (local government / maintenance fund), for the draft print form.
-- Additive only and append-only. It never feeds certification, baselines, drafts or events.
create table public.hp_transfer_group_funding (
 facility_code text not null references public.hp_facilities(facility_code),
 fiscal_year int not null check (fiscal_year=2570),
 group_id text not null check (group_id ~ '^([1-9]|1[01])$'),
 revision int not null check (revision>0),
 local_amount numeric(12,2) not null check (local_amount>=0),
 fund_amount numeric(12,2) not null check (fund_amount>=0),
 actor uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 primary key (facility_code,fiscal_year,group_id,revision)
);
alter table public.hp_transfer_group_funding enable row level security;
revoke all on public.hp_transfer_group_funding from public,anon,authenticated,service_role;
grant select on public.hp_transfer_group_funding to authenticated;
grant insert (facility_code,fiscal_year,group_id,revision,local_amount,fund_amount) on public.hp_transfer_group_funding to authenticated;
create policy funding_read on public.hp_transfer_group_funding for select to authenticated
 using (hp_private.spending_view(facility_code));
create policy funding_add on public.hp_transfer_group_funding for insert to authenticated
 with check (hp_private.spending_manager(facility_code));

create function hp_private.check_transfer_group_funding() returns trigger
language plpgsql security definer set search_path='' as $$
declare prior int;
begin
 if auth.uid() is null or hp_private.spending_manager(new.facility_code) is not true then raise exception 'permission'; end if;
 perform pg_advisory_xact_lock(hashtextextended('hp_funding:'||new.facility_code||':'||new.group_id,0));
 select max(revision) into prior from public.hp_transfer_group_funding
  where facility_code=new.facility_code and fiscal_year=new.fiscal_year and group_id=new.group_id;
 if new.revision is distinct from coalesce(prior,0)+1 then raise exception 'revision changed'; end if;
 new.actor:=auth.uid(); new.created_at:=clock_timestamp();
 return new;
end $$;
revoke all on function hp_private.check_transfer_group_funding() from public,anon,authenticated;
create trigger check_transfer_group_funding before insert on public.hp_transfer_group_funding
 for each row execute function hp_private.check_transfer_group_funding();
