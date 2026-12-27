import test from 'node:test';
import assert from 'node:assert/strict';
import {renderOverviewKpis,spendingAsOf,yearIncomplete} from '../src/views/overview-kpi.js';
import {summarizeAreaKpis,renderAreaKpiSummary} from '../src/views/area-kpi-summary.js';
import {filterHash,usesScope,usesCategory} from '../src/utils/filter-state.js';

const kpi=(id,target)=>({kpi_id:id,name:'<'+id+'>',table:'s_child',category:'NCD',unit:'%',direction:'HIGHER_BETTER',metric_kind:'rate',target,scope:'AREA'});
const kpis=[kpi('A',50),kpi('B',90)];
const aggregate=()=>({value:60,numerator:60,denominator:100,complete:7,expected:7});
test('the home digest shows the same counts as the area page and links each gap',()=>{
 const summary=summarizeAreaKpis(kpis,aggregate);
 const area=renderAreaKpiSummary(summary,'',(_t,body)=>body,()=>'');
 const gaps=Array.from({length:7},()=>({kpi:kpis[1],result:aggregate(),gap:{amount:30}}));
 const html=renderOverviewKpis({summary,gaps,context:'ปี 2570',criterion:()=>'≥ 90%',valueLabel:v=>v+' %',gapLabel:g=>'ขาด '+g.amount+' คน'});
 const rate=/50% ผ่านเกณฑ์จาก 2 ตัวที่ประเมินได้/;
 assert.match(area,rate);assert.match(html,rate);
 assert.equal(html.match(/data-kpi="B"/g).length,5);
 assert.match(html,/&lt;B&gt;/);assert.doesNotMatch(html,/<B>/);
 assert.match(renderOverviewKpis({summary,gaps:[],context:'',criterion:()=>'',valueLabel:()=>'',gapLabel:()=>''}),/ยังไม่มีรายการที่มีช่องว่าง/);
});
test('spending is labelled with its latest confirmed month in fiscal order',()=>{
 const months=[10,11,12,1,2,3,4,5,6,7,8,9];
 const row=(month,facility_code)=>({month,facility_code});
 assert.deepEqual(spendingAsOf([row(10,'a'),row(11,'a'),row(11,'b')],months),{index:1,units:2});
 assert.deepEqual(spendingAsOf([row(12,'a'),row(1,'b')],months),{index:3,units:1});
 assert.equal(spendingAsOf([],months),null);
});
test('KPI management keeps its filters and hides the one it cannot use',()=>{
 const state={route:'kpi-admin',year:2569,period:'q2',facility:'all',scope:'all',category:'NCD',kpi:'A'};
 assert.equal(filterHash(state),'#kpi-admin?year=2569&facility=all&period=q2&category=NCD');
 assert.equal(usesScope(state),false);assert.equal(usesCategory(state),true);
 assert.equal(usesCategory({...state,route:'finance'}),false);
});
test('a cumulative view says so only while the fiscal year is still open',()=>{
 assert.equal(yearIncomplete('202612251811',2570),true);
 assert.equal(yearIncomplete('202611150240',2569),false);
 assert.equal(yearIncomplete(undefined,2570),false);
});
