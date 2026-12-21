-- Owner-confirmed unbudgeted lines. Exact plan rev 2 and two confirmed monthly reports required.
do $$
begin
 perform 1 from public.hp_spending_reports where facility_code='06119' and fiscal_year=2570 and period=0 for share;
 update public.hp_transfer_base set write_enabled=true,
 zero_confirmation='{"unit":"06119","basis":"unbudgeted","revision":2,"lines":{"r22":"3","r23":"4","r52":"7","r54":"7","r55":"8","r58":"11"},"months":{"10":"2ace4219636b8d817883c05098b71afa0ea487cb33e514f3848129117e1aed01","11":"48151925fe1710d88ce725de2a51eb79b6b46332a892bfeb5415190172093330"}}'::jsonb
 ||jsonb_build_object('confirmed_at',clock_timestamp(),'source','owner confirmation FY2570')
 where facility_code='06119' and fiscal_year=2570 and not write_enabled and zero_confirmation is null
 and not exists(select from public.hp_transfer_events where facility_code='06119' and fiscal_year=2570);
 if not found then raise exception 'unexpected activation state'; end if;
end $$;
