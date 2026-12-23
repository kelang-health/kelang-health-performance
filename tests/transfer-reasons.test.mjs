import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {latestReasons,lineFigures,totals,figuresTable} from '../src/views/transfer-reasons.js';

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
test('each reason carries the figures needed to check it',()=>{
 const out=lineFigures('30000',500000,['4000','']);
 assert.deepEqual([out.before,out.free,out.out,out.after,out.warning],[3000000,2500000,400000,2600000,'']);
 assert.match(lineFigures('1000',90000,['200',0]).warning,/เกินยอดพร้อมโยก/);
 assert.match(lineFigures('1000',null,['200',0]).warning,/ตรวจยอดจ่ายไม่ได้/);
 assert.deepEqual(totals([{figures:out},{figures:lineFigures('0',0,[0,'4000'])}]),{out:400000,inc:400000,difference:0});
 assert.match(figuresTable(out),/จ่ายแล้ว/);
});
