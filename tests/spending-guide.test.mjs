import test from 'node:test';
import assert from 'node:assert/strict';
import {monthStarted,firstOpenMonth,projection,overPlan,usedShare,yearTotals} from '../src/staff/spending/guide.js';
import {guardNumberInputs} from '../src/utils/number-input.js';

const report=(period,status,amounts)=>({period,status,payload:{amounts}});
const groups=[{id:'1',label:'ยา',annual:100,rows:[{id:'h',input:false},{id:'a',label:'ก',input:true,annual:60},{id:'b',label:'ข',input:true,annual:null}]}];
test('the form opens on the first month still to be confirmed',()=>{
 const day='20261228';
 assert.equal(firstOpenMonth([],2570,day),10);
 assert.equal(firstOpenMonth([report(10,'confirmed',{}),report(11,'confirmed',{})],2570,day),12);
 assert.equal(firstOpenMonth([report(10,'confirmed',{}),report(11,'draft',{})],2570,day),11);
 assert.equal(firstOpenMonth([10,11,12].map(m=>report(m,'confirmed',{})),2570,day),12);
 assert.equal(firstOpenMonth([],2570,'20260915'),10);
 assert.equal(monthStarted(12,2570,day),true);
 assert.equal(monthStarted(1,2570,day),false);
});
test('over-plan warnings use confirmed months plus the figures being typed, once',()=>{
 const rows=[report(10,'confirmed',{a:50,b:10}),report(11,'confirmed',{a:5}),report(12,'draft',{a:99})];
 const g=projection(groups,rows,11,{a:'20.25',b:''})[0];
 assert.equal(g.current,20.25);assert.equal(g.spent,80.25);assert.equal(g.over,0);
 assert.deepEqual(g.items.map(i=>i.over),[10.25,0]);
 assert.deepEqual(overPlan(projection(groups,rows,11,{a:50,b:1})),[{label:'หมวด 1. ยา',amount:11},{label:'ก',amount:40}]);
 assert.equal(usedShare(25,100),'25.0%');assert.equal(usedShare(0,0),'—');
});
test('year totals count confirmed reports only and keep missing months blank',()=>{
 const t=yearTotals([report(10,'confirmed',{a:.1,b:.2}),report(11,'draft',{a:9})],['a','b']);
 assert.deepEqual(t.months.slice(0,3),[.3,null,null]);assert.equal(t.sum,.3);
 assert.equal(yearTotals([],['a']).sum,null);
});
test('scrolling never changes a focused number box',()=>{
 const on={},root={addEventListener:(k,f)=>{on[k]=f;}};guardNumberInputs(root);
 let blurred=0;const input={type:'number',blur:()=>blurred++,dataset:{spendingItem:'a'}};
 on.wheel({target:input});assert.equal(blurred,0);
 root.activeElement=input;on.wheel({target:input});assert.equal(blurred,1);
 let stopped=0;on.keydown({key:'ArrowUp',target:input,preventDefault:()=>stopped++});on.keydown({key:'5',target:input,preventDefault:()=>stopped++});assert.equal(stopped,1);
});
