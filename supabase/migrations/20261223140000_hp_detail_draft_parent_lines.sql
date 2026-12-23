-- Detail drafts of the parent-budget units use the same resolved plan as review and allocation.
-- Other units keep the pinned plan unchanged, so their submitted reviews are not affected.
-- Rollback: run the same block with the two strings in replace() exchanged.
do $$
declare
 def text := pg_get_functiondef('hp_private.check_transfer_detail_draft'::regproc);
 before text := 'jsonb_array_elements(b.plan->''groups'')';
 after text := 'jsonb_array_elements((case when new.facility_code in (''06117'',''06118'',''06122'') then hp_private.resolve_r81_2570(b) else b.plan end)->''groups'')';
begin
 if position(before in def)=0 or position(after in def)>0 then raise exception 'draft validator drift'; end if;
 execute replace(def,before,after);
end $$;
