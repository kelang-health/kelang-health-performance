-- 2026-12-23 (approved): unit managers may edit line reasons until the plan is approved
-- (previously locked from submission). Line wording (item_labels) is not changed.
do $mig$
declare
 def text := pg_get_functiondef('hp_private.check_transfer_item_reason'::regproc);
 patched text;
begin
 patched := replace(replace(def,
  'phase<>''returned''', 'phase in (''approved'',''certified'')'),
  'status in (''submitted'',''approved'')', 'status=''approved''');
 if patched like '%phase<>''returned''%' or patched like '%''submitted''%' or patched = def then
  raise exception 'check_transfer_item_reason did not match the expected definition';
 end if;
 execute patched;
end
$mig$;
