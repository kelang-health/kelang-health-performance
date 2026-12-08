import assert from 'node:assert/strict';
import test from 'node:test';
import {countOverviewKpis,overviewProgress,overviewKpiGroups,countPublishedPersonnel} from '../src/views/overview-ui.js';

test('Overview counts partition the same KPI list used for cards',()=>{
 const k={target:90,direction:'HIGHER_BETTER'};
 const items=[{k,a:{value:90}},{k,a:{value:89}},{k,a:{value:100,partial:true}},{k:{...k,target:null},a:{value:100}}];
 const counts=countOverviewKpis(items);
 assert.deepEqual(counts,{pass:1,fail:1,unassessed:2});
 assert.equal(Object.values(counts).reduce((sum,n)=>sum+n,0),items.length);
});

test('Progress shows real zero, unavailable denominator and over-budget percentage',()=>{
 assert.match(overviewProgress('KPI',0,12),/value="0".*aria-valuetext="0%"/);
 assert.doesNotMatch(overviewProgress('งบประมาณ',4,0),/<progress/);
 assert.match(overviewProgress('งบประมาณ',105,100),/value="100".*aria-valuetext="105%"/);
});

test('Accordion groups show counts and open the selected category',()=>{
 const html=overviewKpiGroups([{category:'NCD'},{category:'NCD'},{category:'วัคซีนเด็ก'}],items=>String(items.length),'วัคซีนเด็ก');
 assert.match(html,/NCD<\/span><span class="overview-kpi-count">2 ตัวชี้วัด/);
 assert.match(html,/<details class="overview-kpi-group" open><summary><span>วัคซีนเด็ก/);
});

test('Personnel count is unique, published, active, and follows the selected units',()=>{
 const rows=[
  {id:'one',facility_code:'06116',active:true,published:true},
  {id:'one',facility_code:'06116',active:true,published:true},
  {id:'two',facility_code:'06117',active:true,published:true},
  {id:'three',facility_code:'06116',active:true,published:false},
  {id:'four',facility_code:'06116',active:false,published:true},
  {id:'director',facility_code:null,active:true,published:true}
 ];
 assert.equal(countPublishedPersonnel(rows,[{facility_code:'06116'}]),1);
 assert.equal(countPublishedPersonnel(rows,[{facility_code:'06116'},{facility_code:'06117'}],true),3);
});

test('only explicitly approved headline KPIs appear in the overview selection',async()=>{
 const {headlineKpis}=await import('../src/views/overview-ui.js');
 const headline={kpi_id:'A',headline:true};
 assert.deepEqual(headlineKpis([headline,{headline:false},{}]),[headline]);
 const {readFileSync}=await import('node:fs');
 const master=JSON.parse(readFileSync(new URL('../src/config/kpi-master.json',import.meta.url)));
 assert.deepEqual(headlineKpis(master),[]);
});

test('Latest overview totals use one fiscal year and report partial coverage',async()=>{
 const {latestOverviewMetric}=await import('../src/views/overview-ui.js');
 const units=[{facility_code:'a'},{facility_code:'b'}];
 const rows=[{facility_code:'a',fiscal_year:2569,households:10},{facility_code:'b',fiscal_year:2569,households:20},{facility_code:'a',fiscal_year:2570,households:12},{facility_code:'b',fiscal_year:2570,households:null}];
 assert.deepEqual(latestOverviewMetric(rows,units,'households',2569),{value:30,year:2569,count:2,total:2});
 assert.deepEqual(latestOverviewMetric(rows,units,'households',2570),{value:12,year:2570,count:1,total:2});
 assert.deepEqual(latestOverviewMetric(rows,units,'households',2568),{value:null,year:null,count:0,total:2});
});
