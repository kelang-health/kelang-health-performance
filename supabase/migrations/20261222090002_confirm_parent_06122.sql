do $$
begin
 perform 1 from public.hp_spending_reports where facility_code='06122' and fiscal_year=2570 and period=0 for share;
 update public.hp_transfer_base b set write_enabled=true,
 parent_confirmation='{"unit":"06122","revision":2,"parent":"r51","amount":837600,"child_monthly":{"r52":30000,"r53":7800,"r54":8500,"r55":8500,"r56":9000,"r57":6000}}'::jsonb
 || jsonb_build_object('confirmed_at',clock_timestamp(),'basis','pinned annual parent and twelve months')
 where b.facility_code='06122' and fiscal_year=2570 and not write_enabled and parent_confirmation is null
 and exists(select from hp_private.confirmed_2570 c where c.facility_code=b.facility_code
   and (c.raw_plan,c.plan,c.evidence)=(b.raw_plan,b.plan,b.evidence))
 and not exists(select from public.hp_transfer_events e where e.facility_code=b.facility_code);
 if not found then raise exception 'base changed'; end if;
end $$;
