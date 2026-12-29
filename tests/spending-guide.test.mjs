import test from 'node:test';
import assert from 'node:assert/strict';
import {monthStarted,firstOpenMonth,projection,overPlan,usedShare,yearTotals,ceilings,isDetail,planNotes,confirmationField,withConfirmedLine,groupSummary,summaryMonths,compareUnits} from '../src/staff/spending/guide.js';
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
const staffGroup={id:'6',label:'ใช้สอย',annual:300,rows:[
 {id:'m',code:'6',main:true,input:false,label:'ค่าใช้สอย',annual:null},
 {id:'x',code:'6.1',input:true,label:'6.1 ทั่วไป',annual:100},
 {id:'p',code:'6.2',input:false,label:'6.2 จ้างเหมา',annual:200},
 {id:'s1',code:'6.2.1',input:true,label:'6.2.1 ก',annual:null},
 {id:'s2',code:'6.2.2',input:true,label:'6.2.2 ข',annual:null},
 {id:'y',code:'6.20',input:true,label:'6.20 อื่น',annual:0},
 {id:'d',code:'',input:false,label:'(1) รายละเอียด',annual:null},
 {id:'k',code:'',input:false,label:'ครุภัณฑ์สำนักงาน',annual:50}]};
test('a heading that holds the budget is followed against the lines under it',()=>{
 assert.deepEqual(ceilings(staffGroup).map(c=>[c.id,c.ids]),[['p',['s1','s2']]]);
 const rows=[report(10,'confirmed',{s1:90,s2:60,x:10}),report(11,'draft',{s1:500})];
 const g=projection([staffGroup],rows,12,{s1:'40.10',s2:'20',x:'5'})[0];
 assert.deepEqual(g.limits.map(l=>[l.current,l.spent,l.over]),[[60.1,210.1,10.1]]);
 assert.equal(g.over,0);assert.equal(g.spent,225.1);
 assert.deepEqual(overPlan([g]),[{label:'6.2 จ้างเหมา',amount:10.1}]);
});
test('only described rows are marked as part of the line above',()=>{
 assert.deepEqual(staffGroup.rows.filter(r=>isDetail(staffGroup,r)).map(r=>r.id),['d']);
});
test('plan notes skip groups without a budget and name the limit used instead',()=>{
 const plan={groups:[staffGroup,{id:'8',annual:0,rows:[{id:'z',input:true,annual:null}]},{id:'7',annual:9,rows:[{id:'q',code:'7.1',input:true,annual:null}]}],
  source_issues:[{group:'6',message:'a'},{group:'8',message:'b'},{group:'7',message:'c'},{group:'8',message:'d',difference:5}]};
 assert.deepEqual(planNotes(plan).map(n=>[n.group,n.message,n.limits.map(l=>l.code)]),[['6','a',['6.2']],['7','c',[]],['8','d',[]]]);
 assert.deepEqual(planNotes({groups:[]}),[]);
});

const sourcePlan=()=>({id:'plan',facility_code:'06120',fiscal_year:2570,period:0,revision:2,payload:{annual:613400,groups:[{id:'5',annual:613400,rows:[
 {id:'m',main:true,input:false,annual:613400},{id:'r40',input:true,label:'5.9',annual:603200},
 {id:'r41',input:true,code:'5.10',label:'5.10',annual:12000,source_cells:{Q:12000,K:10200}}]}],
 source_issues:[{group:'5',kind:'difference',message:'ต่าง',difference:1800},{group:'7',message:'อื่น'}]}});
const ownerProof={unit:'06120',year:2570,revision:2,line:'r41',source:12000,verified:10200};
test('a confirmed line replaces the source amount on screen only',()=>{
 const row=sourcePlan(),shown=withConfirmedLine(row,ownerProof),line=shown.payload.groups[0].rows[2];
 assert.deepEqual([line.annual,line.sourceAnnual],[10200,12000]);
 assert.deepEqual([shown.id,shown.revision,shown.payload.annual,shown.payload.groups[0].annual],['plan',2,613400,613400]);
 assert.deepEqual(shown.payload.source_issues.map(x=>x.group),['7']);
 assert.deepEqual(row,sourcePlan(),'the loaded plan is not changed');
 const [g]=projection(shown.payload.groups,[],12,{r41:'10200.50'});
 assert.deepEqual(overPlan([g]),[{label:'5.10',amount:.5}]);
 assert.deepEqual([confirmationField('06120',2570),confirmationField('06118',2570),confirmationField('06120',2571),confirmationField('06117',2570)],['r41_confirmation','r81_confirmation',null,null]);
});
test('the source plan stays when the confirmation does not match it exactly',()=>{
 const edited=change=>{const row=sourcePlan();change(row,row.payload.groups[0].rows);return row;};
 for(const proof of [undefined,null,{},{...ownerProof,unit:'06118'},{...ownerProof,year:2569},{...ownerProof,revision:3},{...ownerProof,line:'r99'},{...ownerProof,line:'m'},{...ownerProof,source:11000},{...ownerProof,verified:10000},{...ownerProof,verified:'10200'}]){
  const row=sourcePlan();assert.equal(withConfirmedLine(row,proof),row,JSON.stringify(proof));
 }
 for(const row of [edited(r=>{r.revision=3;}),edited(r=>{r.facility_code='06119';}),edited((r,x)=>{x[2].annual=10200;}),edited((r,x)=>{x[1].annual=603300;}),edited((r,x)=>{x[1].annual=null;}),edited((r,x)=>{delete x[2].source_cells;})])
  assert.equal(withConfirmedLine(row,ownerProof),row);
});

test('the group summary counts confirmed months only, up to the chosen month',()=>{
 const plan={annual:150,groups:[...groups,{id:'2',label:'อื่น',annual:50,rows:[{id:'c',input:true,annual:50}]},{id:'3',label:'ไม่มีวงเงิน',annual:0,rows:[{id:'d',input:true,annual:null}]}]};
 const rows=[report(10,'confirmed',{a:10.1,b:20.2,c:30,d:0}),report(11,'confirmed',{a:0,b:0,c:20.01,d:1}),report(12,'draft',{a:99})];
 const {groups:list,total:all}=groupSummary(plan,rows,12);
 assert.deepEqual(list.map(g=>[g.annual,g.spent,g.left,g.over]),[[100,30.3,69.7,0],[50,50.01,-.01,.01],[0,1,-1,1]]);
 assert.deepEqual([all.annual,all.spent,all.left,all.over],[150,81.31,68.69,0]);
 assert.equal(groupSummary(plan,rows,10).total.spent,60.3);
 assert.deepEqual(summaryMonths(rows,1,2570,'20261228'),{counted:[10,11],missing:[12]});
 assert.deepEqual(summaryMonths([],10,2570,'20261228'),{counted:[],missing:[10]});
});

test('units are compared group by group, matched by number',()=>{
 const unit=(facility_code,label,annual,input)=>({facility_code,period:0,status:'plan',payload:{annual:annual+10,groups:[{id:'10',label:'สิบ',annual:10,rows:[{id:'y',input:true}]},{id:'5',label,annual,rows:[{id:input,input:true}]}]}});
 const at=(facility_code,r)=>({facility_code,...r}),units=['A','B','C'].map(code=>({code,name:code}));
 const rows=[unit('A','ครุภัณฑ์ ที่ดิน',100,'x'),at('A',report(10,'confirmed',{x:30.1,y:1})),at('A',report(11,'confirmed',{x:5,y:0})),unit('B','ครุภัณฑ์',0,'z'),at('B',report(10,'confirmed',{z:2.2,y:11})),at('B',report(11,'draft',{z:500}))];
 const t=compareUnits(units,rows,12,2570,'20261228');
 assert.deepEqual(t.groups.map(g=>[g.id,g.label]),[['5','5. ครุภัณฑ์ ที่ดิน'],['10','10. สิบ']]);
 assert.deepEqual(t.groups[0].cells.map(c=>c&&[c.annual,c.spent,c.left,c.over]),[[100,35.1,64.9,0],[0,2.2,-2.2,2.2],null]);
 assert.deepEqual(t.groups[0].total,{annual:100,spent:37.3,left:62.7,over:0});
 assert.deepEqual(t.total.total,{annual:120,spent:49.3,left:70.7,over:0});
 assert.deepEqual(t.columns.map(c=>[c.counted.length,c.missing.length,!!c.summary]),[[2,1,true],[1,2,true],[0,3,false]]);assert.equal(t.uneven,true);
 assert.equal(compareUnits(units,rows,10,2570,'20261228').uneven,false,'a unit without a plan is not uneven');
 assert.deepEqual(compareUnits(units,[],10,2570,'20261228').groups,[]);
});

const daily=[13000,13650,13000,13000,12350,14950,11700,12350,13650,12350,13650,14300],flatMonths=n=>Array(12).fill(n);
const monthPlan=()=>({id:'plan',facility_code:'06118',fiscal_year:2570,period:0,revision:2,payload:{annual:339250,groups:[{id:'6',annual:339250,rows:[
 {id:'r79',code:'6.1.4',input:false,label:'6.1.4',annual:339250,months:flatMonths(28000)},{id:'r80',code:'6.1.4.1',input:true,annual:null,months:flatMonths(15000)},
 {id:'r81',code:'6.1.4.2',input:true,annual:null,months:[...daily]}]}],source_issues:[{group:'6',kind:'unallocated',message:'ไม่แจกแจง'}]}});
const monthProof={unit:'06118',year:2570,revision:2,line:'r81',slots:[5,10],source:12350,verified:13000,old_sum:157950,new_sum:159250};
test('confirmed months replace only those months of the source plan',()=>{
 const row=monthPlan(),shown=withConfirmedLine(row,monthProof),line=shown.payload.groups[0].rows[2];
 assert.deepEqual(line.months.flatMap((v,i)=>v===daily[i]?[]:[[i,v]]),[[4,13000],[9,13000]],'May stays at 12,350');
 assert.deepEqual(line.sourceMonths,daily);assert.equal(line.annual,null);assert.equal(line.sourceAnnual,undefined);
 assert.deepEqual(shown.payload.groups[0].rows.slice(0,2),row.payload.groups[0].rows.slice(0,2));
 assert.deepEqual(planNotes(shown.payload),planNotes(row.payload));assert.deepEqual(row,monthPlan(),'the loaded plan is not changed');
 for(const change of [{slots:[]},{slots:[5,9]},{slots:'5,10'},{old_sum:157951},{new_sum:159251},{verified:12999},{source:12300},{revision:3},{unit:'06120'}])
  assert.equal(withConfirmedLine(row,{...monthProof,...change}),row,JSON.stringify(change));
 for(const change of [x=>{x[0].annual=339251;},x=>{x[1].months[0]=null;},x=>{x[1].months=undefined;},x=>{x[2].months.pop();},x=>{x[2].code='6.1.9';}]){
  const other=monthPlan();change(other.payload.groups[0].rows);assert.equal(withConfirmedLine(other,monthProof),other);
 }
});
