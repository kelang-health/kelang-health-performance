do $$
begin
 perform 1 from public.hp_spending_reports where facility_code='06117' and fiscal_year=2570 and period=0 for share;
 update public.hp_transfer_base b set write_enabled=true,
 parent_confirmation='{"unit":"06117","revision":2,"parent":"r44","amount":864000,"child_monthly":{"r45":45000,"r46":9000,"r47":9000,"r48":9000},"zero":"r8","months":{"10":"e3cffae9a90023cd1b02c7c5b9292aad0941185d0b5efa9239b6e919c302ca0b","11":"e009ec3e24d4bf193dfc04e75909af16d6a1ce6451cf8a33cb3a520f1fc4ffa1"}}'::jsonb
 || jsonb_build_object('confirmed_at',clock_timestamp(),'basis','pinned annual parent and twelve months')
 where b.facility_code='06117' and fiscal_year=2570 and not write_enabled and parent_confirmation is null
 and exists(select from hp_private.confirmed_2570 c where c.facility_code=b.facility_code
   and (c.raw_plan,c.plan,c.evidence)=(b.raw_plan,b.plan,b.evidence))
 and not exists(select from public.hp_transfer_events e where e.facility_code=b.facility_code);
 if not found then raise exception 'base changed'; end if;
end $$;
