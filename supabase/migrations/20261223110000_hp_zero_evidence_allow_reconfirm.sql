-- 2026-12-23 (approved): a unit may re-confirm the Oct/Nov monthly report.
-- resolve_zero_2570 still requires both reports confirmed, on plan revision 2,
-- with every locked line at 0; it no longer requires the report to be byte-identical.
-- Rollback: re-create the function from 20261221224500_hp_transfer_confirmations.sql.
do $mig$
declare
  def text := pg_get_functiondef('hp_private.resolve_zero_2570'::regproc);
  patched text;
begin
  patched := regexp_replace(def,
    '\s*or proof->''months''->>\(report\.period::text\) is distinct from\s*encode\([^\n]*''hex''\)', '');
  if patched = def or patched like '%proof->''months''%' then
    raise exception 'resolve_zero_2570 did not match the expected definition';
  end if;
  execute patched;
end
$mig$;
