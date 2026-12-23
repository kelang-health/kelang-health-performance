import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {applyFunding,latestFunding} from '../src/views/transfer-funding.js';
import {analyzeTransferDraft} from '../src/views/transfer-detail-core.js';

const saved=latestFunding([{group_id:'2',revision:1,local_amount:'0',fund_amount:'999'},{group_id:'2',revision:2,local_amount:'0',fund_amount:'280400'},
 {group_id:'5',revision:1,local_amount:'900000',fund_amount:'99466'}]);
test('newest funding split fills only unknown sources that equal the group amount',()=>{
 const out=applyFunding([{group:'2',year:28040000,sources:[null,null]},{group:'5',year:54646600,sources:[null,null]},
  {group:'1',year:0,sources:[0,0]},{group:'6',year:100,sources:[null,null]}],saved);
 assert.deepEqual(out.map(g=>g.sources),[[0,28040000],[null,null],[0,0],[null,null]]);
});
test('funding history is append-only, permission checked and never used for certification',()=>{
 const sql=fs.readFileSync(new URL('../supabase/migrations/20261223150000_hp_group_funding.sql',import.meta.url),'utf8');
 assert.match(sql,/enable row level security/);assert.match(sql,/spending_manager\(facility_code\)/);
 assert.doesNotMatch(sql,/grant[^;]*\b(update|delete)\b/i);
 const print=fs.readFileSync(new URL('../src/views/transfer-print.js',import.meta.url),'utf8');
 assert.match(print,/if\(data&&!data\.certified\)data=\{\.\.\.data,groups:applyFunding/);
});
test('a parent budget line can be reduced once the plan is resolved, and not beyond unspent money',()=>{
 const plan={groups:[{id:'6',rows:[{id:'r86',input:true,annual:422434,label:'แม่จำลอง'},{id:'r87',input:false,annual:null,label:'ลูก'}]},{id:'5',rows:[{id:'r71',input:true,annual:6000,label:'x'}]}]};
 const ok=analyzeTransferDraft(plan,{r86:['363000',null]},{new_items:[{id:'n1',group:'5',label:'ห้องจำลอง',amount:'363000'}],edges:[{from:'r86',to:'n1',amount:'363000'}]},()=>0);
 assert.deepEqual([ok.out,ok.inc,ok.paired,ok.over],[36300000,36300000,true,[]]);
 assert.throws(()=>analyzeTransferDraft(plan,{r87:['1',null]}),/ไม่พบรายการเดิม/);
});
test('detail draft validator resolves parent lines for the three parent units only',()=>{
 const sql=fs.readFileSync(new URL('../supabase/migrations/20261223140000_hp_detail_draft_parent_lines.sql',import.meta.url),'utf8');
 assert.match(sql,/''06117'',''06118'',''06122''/);assert.match(sql,/draft validator drift/);
});
