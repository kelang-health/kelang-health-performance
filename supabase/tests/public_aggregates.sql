begin;
do $$
begin
 if not exists(select 1 from storage.buckets where id='hp-personnel' and not public)
 then raise exception 'Private photo bucket required'; end if;
 if (select sum(staff_count) from public.hp_personnel_totals) is distinct from
    (select nullif(count(*),0) from public.hp_personnel where active and published)
 then raise exception 'Personnel totals disagree'; end if;
end $$;
set local role anon;
do $$
begin
 perform staff_count,facility_code from public.hp_personnel_totals;
 if exists(select 1 from public.hp_personnel)
 or exists(select 1 from storage.objects where bucket_id='hp-personnel')
 or exists(select 1 from public.hp_data_quality)
 or exists(select 1 from public.hp_budget_monthly where review_status is distinct from 'accepted')
 or exists(select 1 from public.hp_finance_monthly where review_status is distinct from 'accepted')
 then raise exception 'Public access exceeds aggregate scope'; end if;
end $$;
rollback;
