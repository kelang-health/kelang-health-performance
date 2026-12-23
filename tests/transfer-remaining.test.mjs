import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeTransferDraft} from '../src/views/transfer-detail-core.js';
import {paidToDate,spending} from '../src/views/transfer-budget.js';

const row=(id,annual)=>({id,label:'รายการ '+id,input:true,annual,months:[]});
const plan={annual:2000,groups:[{id:1,annual:2000,rows:[row('r1',1000),row('r2',1000)]}]};
const changes=amount=>({r1:[String(amount),'0'],r2:['0',String(amount)]});

test('transfer out is limited to approved amount minus confirmed spending',()=>{
 const paid=id=>id==='r1'?30000:0;
 assert.deepEqual(analyzeTransferDraft(plan,changes(700),{},paid).over,[]);
 assert.deepEqual(analyzeTransferDraft(plan,changes(700.01),{},paid).over,['r1']);
});
test('unknown spending is reported, never treated as zero',()=>{
 const report=analyzeTransferDraft(plan,changes(1),{},()=>null);
 assert.deepEqual(report.unverified,['r1']);
 assert.deepEqual(report.over,[]);
});
test('a parent budget line counts spending reported on its child lines',()=>{
 const ids=['r52','r53','r54','r55','r56','r57'];
 const record={facility_code:'06122',fiscal_year:2570,evidence:'p rev 2',plan:{groups:[{id:6,rows:ids.map(id=>row(id,null))}]}};
 const projected={groups:[{id:6,rows:[row('r51',837600)]}]};
 const report=period=>({facility_code:'06122',fiscal_year:2570,period,status:'confirmed',confirmed_at:'x',plan_id:'p',plan_revision:'2',amounts:Object.fromEntries(ids.map(id=>[id,10]))});
 assert.equal(paidToDate(record,projected,spending(record,[report(10),report(11)]))('r51'),12000);
 assert.equal(paidToDate(record,projected,spending(record,[]))('r51'),null);
});
