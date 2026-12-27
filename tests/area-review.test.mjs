import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {reviewItem,reference,reviewArea} from '../src/utils/area-review.js';
import {renderReview,areaReviewHash} from '../src/views/area-review.js';
import {heatmapKpi} from '../src/config/jreport-targets.js';
import {kpiForYear} from '../src/utils/kpi-versions.js';
import {calculate} from '../src/utils/core.js';

const all=JSON.parse(fs.readFileSync(new URL('../src/config/kpi-master.json',import.meta.url)));
const master=all.filter(x=>x.scope==='AREA');
const find=table=>master.find(x=>x.table===table);
const units=['06116','06117'].map(facility_code=>({facility_code,active:true,area_unit:true}));
const dm='s_dm_screen_risk';
function evaluate(table,values,period='all',count=1,extra={}){
 const k=find(table);
 const rows=values.map((v,i)=>({hospcode:'06116',areacode:String(52010000+i),id:k.report_id,b_year:2570,...v}));
 return reviewItem(k,{rows,...extra},units.slice(0,count),2570,period);
}
const rate=(result,target=100)=>({result,target});
test('27 area indicators pinned to report IDs and FY2570 reference comparisons',()=>{
 assert.equal(master.length,27);
 for(const raw of master){
  const [id,goal,cycle]=reference[raw.table];
  assert.equal(id,raw.report_id);
  const k=heatmapKpi(kpiForYear(raw,2570),2570,cycle==='quarter'?'q1':'all');
  assert.equal((k.strictMinimum?'>':k.direction==='LOWER_BETTER'?'≤':'≥')+k.target,goal,k.table);
 }
});
test('strict screening boundary and unrounded pass',()=>{
 assert.equal(evaluate(dm,[rate(90)]).gap.amount,1);
 assert.equal(evaluate('s_ht_screen_risk',[rate(90001,100000)]).status,'pass');
 assert.equal(evaluate('s_dm_control',[rate(40)]).status,'pass');
 assert.equal(evaluate('s_ht_control',[rate(59999,100000)]).status,'fail');
 assert.equal(evaluate('s_child',[rate(7)]).status,'pass');
 assert.equal(evaluate('s_child',[rate(8)]).gap.reason,'excess');
});
test('zero numerator is real, zero denominator or malformed counts do not score',()=>{
 assert.equal(evaluate(dm,[rate(0,10)]).status,'fail');
 assert.equal(evaluate(dm,[rate(0,10)]).small,true);
 for(const v of [rate(0,0),rate(101),rate(-1),rate(null),rate(''),rate(1.5),rate(4,'x')])
  assert.equal(evaluate(dm,[v]).status,'wait');
});
test('weighted totals, no missing units or duplicate areas',()=>{
 const r=evaluate(dm,[rate(5,5),{...rate(81,95),hospcode:'06117'}],'all',2);
 assert.equal(r.value,86);assert.equal(r.status,'fail');
 assert.equal(evaluate(dm,[rate(100)],'all',2).status,'wait');
 assert.equal(evaluate(dm,[rate(90),{...rate(90),areacode:'52010000'}]).status,'wait');
 assert.equal(evaluate(dm,[rate(100),{...rate(0,0),hospcode:'06117'}],'all',2).status,'pass');
});
test('do not reuse a different year, report or stale snapshot',()=>{
 for(const v of [{b_year:2569},{id:'wrong'},{areacode:'invalid'}])
  assert.equal(evaluate(dm,[{...rate(95),...v}]).status,'wait');
 for(const extra of [{year:2569},{error:'offline'},{stale:true},{duplicate_rows:['a']}])
  assert.equal(evaluate(dm,[rate(95)],'all',1,extra).status,'wait');
 assert.equal(reviewItem({...find(dm),report_id:'x'},null,units,2570,'all').goal,'—');
 assert.equal(reviewItem(find(dm),null,units,2569,'all').goal,'—');
});
test('HT F1 and F5 are explicitly held apart',()=>{
 const r=evaluate('s_ht_screen_follow',[{...rate(95),result_13:55,target_13:100}]);
 assert.equal(r.status,'wait');assert.match(r.fields,/result_13.*target_13.*result.*target/);
});
test('quarterly and annual cohorts are not interchangeable',()=>{
 assert.equal(evaluate(dm,[rate(99)],'q1').status,'wait');
 assert.equal(evaluate('s_kpi_height05',[rate(100)]).status,'wait');
 assert.equal(evaluate('s_ferrous6_5',[{...rate(10),resultq2:80,targetq2:100}],'q2').status,'pass');
 assert.equal(evaluate('s_nutrition_09',[{result3_q3:90,target1_q3:100}],'q3').status,'pass');
 assert.equal(evaluate('s_nutrition_10',[{result1_q3:11,target1_q3:100}],'q3').status,'fail');
 assert.equal(evaluate('s_kpi_childdev1',[{result1:90,target1:100}],'q1').status,'fail');
 assert.equal(evaluate('s_kpi_childdev3',[{result1:100,target1:100,resultq1:90}],'q1').status,'wait');
});
test('ADL subgroups must sum to assessed population',()=>{
 assert.equal(evaluate('s_ageing',[{...rate(90),result1:80,result2:5,result3:5}]).status,'pass');
 assert.equal(evaluate('s_ageing',[{...rate(90),result1:80,result2:5,result3:6}]).status,'wait');
});
test('all views respect area scope, filter selection and empty totals',()=>{
 const state={facilities:units,facility:'all',year:2570,period:'all',hdc:{},category:'NCD'};
 assert.equal(reviewArea(all,state).length,27);
 assert.match(areaReviewHash(state,true),/view=review&category=NCD/);
 const html=renderReview(master,state,'<example>');
 assert.match(html,/&lt;example&gt;/);assert.doesNotMatch(html,/NaN|Infinity|<example>/);
 assert.match(html,/ยังไม่มีตัวชี้วัดที่ประเมินได้ในรอบนี้/);
 assert.doesNotMatch(html,/\{assessed\?/);
 const k=find(dm);
 state.facility='06116';
 state.hdc[k.kpi_id]={rows:[{...rate(91),hospcode:'06116',areacode:'52010001',id:k.report_id,b_year:2570}]};
 const populated=renderReview(master,state,'');
 assert.match(populated,/ผ่าน 1 จาก 1 ตัวที่ประเมินได้/);
 assert.doesNotMatch(populated,/ยังไม่มีตัวชี้วัดที่ประเมินได้ในรอบนี้/);
});
test('vaccines sum birthday-month pairs for the chosen round, with the definition caveat kept',()=>{
 const codes=['10','11','12','01','02','03','04','05','06','07','08','09'];
 const row=(k,n,d)=>Object.fromEntries(codes.flatMap(m=>[[k.numerator_field+m,n],[k.denominator_field+m,d]]));
 for(const table of ['s_epi_complete','s_epi2','s_epi3','s_epi5']){
  const k=find(table),values={...row(k,9,10),result:108,target:120};
  const q1=evaluate(table,[values],'q1');
  assert.deepEqual([q1.n,q1.d,q1.status],[27,30,'pass'],table);
  assert.equal(evaluate(table,[values]).d,120);
  assert.equal(evaluate(table,[{...values,[k.numerator_field+'10']:8}],'q1').status,'fail');
  assert.equal(q1.pendingDefinition,table!=='s_epi_complete');
  for(const bad of [null,11])assert.equal(evaluate(table,[{...values,[k.numerator_field+'10']:bad}],'q1').status,'wait');
 }
 assert.equal(evaluate('s_epi_complete',[{...row(find('s_epi_complete'),9,10),result:107,target:120}]).status,'wait');
});
test('antenatal, postnatal and child iron use the same quarterly pair in the summary and the review',()=>{
 const months=['10','11','12','01','02','03','04','05','06','07','08','09'];
 const fixtures={
  s_kpi_anc12:{...rate(80),result1:30,target1:40,result2:50,target2:60},
  s_anc5insur:{...rate(80),result1:30,target1:40,result2:50,target2:60},
  s_ferrous6_5:{...rate(80),resultq1:30,targetq1:40,resultq2:50,targetq2:60},
  s_postnatal:{...rate(96,120),...Object.fromEntries(months.flatMap((m,i)=>[['result'+m,i<3?9:i<6?10:i<9?8:5],['target'+m,10]]))}
 };
 const expected={s_kpi_anc12:[30,40,50,60],s_anc5insur:[30,40,50,60],s_ferrous6_5:[30,40,50,60],s_postnatal:[27,30,30,30]};
 for(const [table,values] of Object.entries(fixtures)){
  const k=heatmapKpi(kpiForYear(find(table),2570),2570,'q1');
  const row={hospcode:'06116',areacode:'52010000',id:k.report_id,b_year:2570,...values};
  const pairs=['q1','q2'].flatMap(q=>{
   const summary=calculate([row],k,q),review=evaluate(table,[values],q);
   assert.deepEqual([review.n,review.d],[summary.numerator,summary.denominator],table+q);
   assert.notEqual(review.status,'wait',table+q);
   return [summary.numerator,summary.denominator];
  });
  assert.deepEqual(pairs,expected[table],table);
 }
 for(const table of ['s_kpi_anc12','s_anc5insur','s_postnatal'])assert.notEqual(evaluate(table,[fixtures[table]]).status,'wait',table);
 assert.equal(evaluate('s_postnatal',[{...fixtures.s_postnatal,result:95}]).status,'wait');
 assert.equal(evaluate('s_ferrous6_5',[fixtures.s_ferrous6_5]).status,'wait');
});
