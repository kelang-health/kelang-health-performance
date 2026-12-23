import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {latestReasons} from '../src/views/transfer-reasons.js';

test('the newest revision of each line is shown',()=>{
 const rows=[{line_id:'r1',revision:1,reason:'เดิม'},{line_id:'r1',revision:2,reason:'ใหม่'},{line_id:'n1',revision:1,reason:'ก'}];
 assert.equal(latestReasons(rows).get('r1').reason,'ใหม่');
 assert.equal(latestReasons(rows).size,2);
});
test('reason history is append-only and permission checked',()=>{
 const sql=fs.readFileSync(new URL('../supabase/migrations/20261223090000_hp_transfer_item_reasons.sql',import.meta.url),'utf8');
 assert.match(sql,/enable row level security/);
 assert.match(sql,/spending_manager\(facility_code\)/);
 assert.doesNotMatch(sql,/grant[^;]*\b(update|delete)\b/i);
});
test('reasons lock at approval, not at submission',()=>{
 const sql=fs.readFileSync(new URL('../supabase/migrations/20261223130000_hp_reason_edit_until_approval.sql',import.meta.url),'utf8');
 assert.match(sql,/'status=''approved'''/);
 assert.doesNotMatch(sql,/hp_transfer_item_labels|grant /);
 const view=fs.readFileSync(new URL('../src/views/transfers.js',import.meta.url),'utf8');
 assert.equal(view.match(/!reasonsClosed\|\|/g).length,2);
});
