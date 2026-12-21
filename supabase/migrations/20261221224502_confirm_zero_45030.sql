-- Owner-confirmed unbudgeted lines. Exact plan rev 2 and two confirmed monthly reports required.
do $$
begin
 perform 1 from public.hp_spending_reports where facility_code='45030' and fiscal_year=2570 and period=0 for share;
 update public.hp_transfer_base set write_enabled=true,
 zero_confirmation='{"unit":"45030","basis":"unbudgeted","revision":2,"lines":{"r120":"8"},"months":{"10":"95a8693032a1623784000d0049d360802ab6b340b07dbdb7cf808b953b75bad5","11":"cf88589a8667d1a3c58c23e7aba9355fca53a67bceeea039d5567ac76aca7862"}}'::jsonb
 ||jsonb_build_object('confirmed_at',clock_timestamp(),'source','owner confirmation FY2570')
 where facility_code='45030' and fiscal_year=2570 and not write_enabled and zero_confirmation is null
 and not exists(select from public.hp_transfer_events where facility_code='45030' and fiscal_year=2570);
 if not found then raise exception 'unexpected activation state'; end if;
end $$;
