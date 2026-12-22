import assert from 'node:assert/strict';
import test from 'node:test';
import {spending,balances,fetchSpending} from '../src/views/transfer-budget.js';
import {canView,canManage} from '../src/staff/spending/core.js';
const base={facility_code:'06122',evidence:'test rev 2',plan:{groups:[{rows:[{id:'a',input:true},{id:'b',input:true}]}]}};
const report=(period,a,b=0)=>({period,status:'confirmed',facility_code:'06122',fiscal_year:2570,confirmed_at:'2026-12-01',plan_id:'test',plan_revision:2,amounts:{a,b}});
test('FY2570 annual, available and signed deficit use integer satang',()=>{
 assert.deepEqual(balances(235790300,8534337,15960000,15960000),[235790300,8534337,227255963,15960000,15960000,227255963,235790300]);
 assert.deepEqual(balances(100,101,0,0),[100,101,-1,0,0,-1,100]);
 assert.deepEqual(balances(100,null,10,0),[100,null,null,10,0,null,90]);
});
test('confirmed periods and child amounts count once, explicit zero is complete',()=>{
 const s=spending(base,[report(11,83103.37),report(10,2240)]);
 assert.deepEqual(s.series(['a','b']),[224000,8310337]);assert.equal(s.complete,2);
 assert.deepEqual(s.series(['b']),[0,0]);assert.match(s.cutoff,/พ.ย. 2569/);
});
test('missing month, stale pin, duplicate and missing row never become paid zero',()=>{
 for(const bad of [{plan_revision:1},{plan_id:'other'},{amounts:{b:0}},{amounts:{a:0,extra:1}},{confirmed_at:null}]){
  assert.deepEqual(spending(base,[{...report(10,0),...bad},report(11,0)]).series(['a']),[null,0]);
 }
 assert.deepEqual(spending(base,[report(10,0),report(10,1)]).series(['a']),[null]);
 assert.equal(spending(base,[]).complete,0);
});
test('exclude foreign, draft and wrong FY, fiscal rollover respects gaps',()=>{
 const s=spending(base,[report(10,10),report(1,1),{...report(11,4),facility_code:'06119'},{...report(11,3),status:'draft'},{...report(12,6),fiscal_year:2569}]);
 assert.deepEqual(s.series(['a']),[1000,null,null,100]);assert.match(s.cutoff,/ม.ค. 2570/);
});
test('report failure leaves rest of plan visible and staff scope remains unit specific',async()=>{
 const staff=[{role:'STAFF',facility_code:'06122'}];
 assert(canView(staff,'06122'));assert(!canView(staff,'06121'));assert(!canManage(staff,'06121'));
 assert.match((await fetchSpending(async()=>{throw Error()},'',base)).cutoff,/โหลดรายงานไม่ได้/);
});
import {verifiedMonths} from '../src/views/transfer-plan-form.js';
test('official plan uses reconciled allocations only, without deriving a new monthly split',()=>{
 const line={months:Array(12).fill(100),annual:120000};
 assert.deepEqual(verifiedMonths(line),Array(12).fill(10000));
 for(const invalid of [{changed:true},{annual:120001},{months:Array(12).fill(null)},{months:[100]}])
  assert.deepEqual(verifiedMonths({...line,...invalid}),Array(12).fill(null));
});
import {groupMonths,verifiedFunding} from '../src/views/transfer-plan-form.js';
test('unchanged group restores full-year months from only reconciled budget lines',()=>{
 const row={annual:120000,months:Array(12).fill(100)};
 assert.deepEqual(groupMonths(240000,[],[row,row]),Array(12).fill(200));
 assert.deepEqual(groupMonths(120000,[row],[]),row.months);
 assert.deepEqual(groupMonths(240001,[],[row,row]),Array(12).fill(null));
 assert.deepEqual(groupMonths(120000,[],[{...row,months:Array(12).fill(null)}]),Array(12).fill(null));
 assert.deepEqual(groupMonths(0,[],[]),Array(12).fill(0));
});
test('source funding stays unknown unless explicit full amount, and changed lines never invent split',()=>{
 assert.deepEqual(verifiedFunding({year:120000,funding:[500,700]}),[50000,70000]);
 assert.deepEqual(verifiedFunding({year:120000,funding:[500,null]}),[null,null]);
 assert.deepEqual(verifiedFunding({year:120000,funding:[500,700],changed:true}),[null,null]);
 assert.deepEqual(verifiedFunding({year:0}),[0,0]);
});
