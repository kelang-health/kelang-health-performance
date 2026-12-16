-- The owner reads the registry only inside this fixed aggregate. No parameters,
-- row identifiers, photographs, free text or contact fields are returned.
create view public.hp_personnel_totals with (security_barrier=true) as
 select facility_code, count(*) as staff_count
 from public.hp_personnel
 where active and published
 group by facility_code;
revoke all on public.hp_personnel_totals from public,anon,authenticated;
grant select on public.hp_personnel_totals to anon,authenticated;

-- Restrictive policies compose with the existing permissions, never grant writes.
create policy hp_no_public_personnel on public.hp_personnel as restrictive
 for select to anon using (false);
create policy hp_registered_session_required on public.hp_personnel as restrictive
 for select to authenticated using ((select hp_private.session_valid()));
create policy hp_no_public_photos on storage.objects as restrictive
 for select to anon using (bucket_id <> 'hp-personnel');
create policy hp_staff_photo_session on storage.objects as restrictive
 for select to authenticated using (bucket_id <> 'hp-personnel' or (select hp_private.session_valid()));
create policy hp_no_public_quality_notes on public.hp_data_quality as restrictive
 for select to anon using (false);
create policy hp_public_accepted_budget on public.hp_budget_monthly as restrictive
 for select to anon using (review_status='accepted');
create policy hp_public_accepted_finance on public.hp_finance_monthly as restrictive
 for select to anon using (review_status='accepted');
