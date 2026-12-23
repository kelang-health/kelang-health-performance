-- FY2570: reason per transfer line. Append-only; an edit is a new revision, so history is kept.
-- Additive only: no change to baselines, drafts, events or existing policies.
create table public.hp_transfer_item_reasons (
 facility_code text not null references public.hp_facilities(facility_code),
 fiscal_year int not null check (fiscal_year=2570),
 line_id text not null check (line_id ~ '^[rn][1-9][0-9]{0,5}$'),
 revision int not null check (revision>0),
 item_label text not null check (length(item_label) between 1 and 300),
 reason text not null check (length(btrim(reason)) between 1 and 1000),
 actor uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 primary key (facility_code,fiscal_year,line_id,revision)
);
alter table public.hp_transfer_item_reasons enable row level security;
revoke all on public.hp_transfer_item_reasons from public,anon,authenticated,service_role;
grant select on public.hp_transfer_item_reasons to authenticated;
grant insert (facility_code,fiscal_year,line_id,revision,item_label,reason) on public.hp_transfer_item_reasons to authenticated;
create policy reason_read on public.hp_transfer_item_reasons for select to authenticated
 using (hp_private.spending_view(facility_code));
create policy reason_add on public.hp_transfer_item_reasons for insert to authenticated
 with check (hp_private.spending_manager(facility_code));

-- Unit managers edit while the plan is a draft or returned; once submitted or approved, ADMIN only.
create function hp_private.check_transfer_item_reason() returns trigger
language plpgsql security definer set search_path='' as $$
declare prior int; locked boolean;
begin
 if auth.uid() is null or hp_private.spending_manager(new.facility_code) is not true then raise exception 'permission'; end if;
 perform pg_advisory_xact_lock(hashtextextended('hp_reason:'||new.facility_code||':'||new.line_id,0));
 select max(revision) into prior from public.hp_transfer_item_reasons
  where facility_code=new.facility_code and fiscal_year=new.fiscal_year and line_id=new.line_id;
 if new.revision is distinct from coalesce(prior,0)+1 then raise exception 'revision changed'; end if;
 locked:=coalesce((select phase<>'returned' from hp_private.detail_reviews
   where unit_code=new.facility_code and fy=new.fiscal_year order by seq desc limit 1),false)
  or coalesce((select status in ('submitted','approved') from public.hp_transfer_events
   where facility_code=new.facility_code and fiscal_year=new.fiscal_year order by revision desc limit 1),false);
 if locked and hp_private.is_admin() is not true then raise exception 'locked'; end if;
 new.actor:=auth.uid(); new.created_at:=clock_timestamp(); new.reason:=btrim(new.reason);
 return new;
end $$;
revoke all on function hp_private.check_transfer_item_reason() from public,anon,authenticated;
create trigger check_transfer_item_reason before insert on public.hp_transfer_item_reasons
 for each row execute function hp_private.check_transfer_item_reason();
