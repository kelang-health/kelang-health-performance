import fs from 'node:fs';
import {areaFiscalYear,areaHash} from '../src/utils/hdc-report-navigation.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {organization} from '../src/utils/core.js';
import {areaKpiAssessment,areaKpiReason,areaKpiFigure,summarizeAreaKpis,renderAreaKpiSummary} from '../src/views/area-kpi-summary.js';

test('Area summary counts near-target as fail and separates partial and missing data',()=>{
 const kpis=[
  {table:'s_epi2',kpi_id:'A',category:'วัคซีนเด็ก',name:'DTP4',target:90,direction:'HIGHER_BETTER'},
  {table:'s_epi3',kpi_id:'B',category:'วัคซีนเด็ก',name:'JE3',target:90,direction:'HIGHER_BETTER'},
  {table:'s_epi5',kpi_id:'C',category:'วัคซีนเด็ก',name:'DTP5',target:90,direction:'HIGHER_BETTER'},
  {table:'s_obesity05',kpi_id:'D',category:'โภชนาการ',name:'Obesity',target:12,direction:'LOWER_BETTER'},
  {table:'s_dm_screen_risk',kpi_id:'E',category:'NCD',name:'DM',target:null,direction:'HIGHER_BETTER'},
  {table:'s_ht_screen_risk',kpi_id:'F',category:'NCD',name:'HT',target:80,direction:'HIGHER_BETTER'}
 ];
 const values={A:{value:90},B:{value:89},C:{value:100,partial:true},D:{value:0},E:{value:100},F:{value:null}};
 const {groups,...total}=summarizeAreaKpis(kpis,k=>values[k.kpi_id]);
 assert.deepEqual(total,{pass:2,fail:1,unassessed:3,total:6});
 assert.deepEqual(groups.map(g=>[g.total,g.pass,g.fail,g.unassessed]),[[1,1,0,0],[3,1,1,1],[2,0,0,2]]);
 const html=renderAreaKpiSummary({groups,...total},'ปี 2569',(_title,body)=>body,(_headers,rows)=>rows.flat().join(''));
 assert.match(html,/66.7% ผ่านเกณฑ์จาก 3 ตัว/);
 assert.match(html,/ผ่านเกณฑ์ 2 ตัว, ไม่ผ่านเกณฑ์ 1 ตัว, ยังประเมินไม่ได้ 3 ตัว/);
 assert.match(html,/data-kpi="C"/);
});

test('Area opens at 2570 and preserves a valid year explicitly selected for comparison',()=>{
 const years=['2568','2569','2570'];
 assert.equal(areaFiscalYear(new URLSearchParams(),years),'2570');
 assert.equal(areaFiscalYear(new URLSearchParams('year=2571'),years),'2570');
 const link=areaHash({year:2569,facility:'06116',period:'q1'});
 assert.equal(link,'#area?year=2569&facility=06116&period=q1');
 assert.equal(areaFiscalYear(new URLSearchParams(link.split('?')[1]),years),'2569');
});

test('only numeric HDC thresholds may contribute to the assessed totals',()=>{
 const read=name=>JSON.parse(fs.readFileSync(new URL('../'+name,import.meta.url)));
 const official=read('docs/official-kpi-definitions.json');
 const master=read('src/config/kpi-master.json');
 for(const k of master){
  const definition=official.find(d=>d.table===k.table&&d.report_id===k.report_id);
  const targets=(definition?.charts??[]).filter(c=>c.target!=null&&String(c.target).trim()).map(c=>Number(c.target));
  if(!targets.length){
   assert.equal(k.target,null,k.table);
   assert.ok(k.versions.every(v=>v.target===null),k.table);
   assert.equal(areaKpiAssessment(k,{value:93}),'unassessed',k.table);
  }else if(k.target!==null)assert.ok(targets.includes(k.target),k.table);
 }
 const lower=master.find(k=>k.table==='s_nutrition_10');
 assert.equal(areaKpiAssessment(lower,{value:lower.target}),'pass');
 assert.equal(areaKpiAssessment(lower,{value:lower.target+1}),'fail');
 assert.equal(areaKpiReason(lower,{value:lower.target,partial:true}),'ข้อมูลผลงานไม่ครบ');
});

test('Area assesses small valid denominators and real zero against the reference threshold',()=>{
 const higher={unit:'%',metric_kind:'rate',target:90,direction:'HIGHER_BETTER'};
 const lower={...higher,target:5,direction:'LOWER_BETTER'};
 assert.equal(areaKpiAssessment(higher,{value:100,numerator:1,denominator:1}),'pass');
 assert.equal(areaKpiAssessment(higher,{value:0,numerator:0,denominator:1}),'fail');
 assert.equal(areaKpiAssessment(lower,{value:0,numerator:0,denominator:1}),'pass');
 assert.equal(areaKpiAssessment(higher,{value:null,numerator:0,denominator:0,zero_denominator:true}),'unassessed');
 assert.equal(areaKpiAssessment(higher,{value:100,numerator:1,denominator:1,partial:true}),'unassessed');
});

test('a zero-denominator unit is not missing data, a unit without a record still is, and the figure is shown either way',()=>{
 const kpi={unit:'%',target:30,direction:'HIGHER_BETTER'};
 const unit=(numerator,denominator)=>({eligible:true,numerator,denominator,value:denominator?numerator/denominator*100:null,zero_denominator:denominator===0});
 const none={eligible:true,numerator:null,denominator:null,value:null,zero_denominator:false};
 const whole=organization([unit(11,25),unit(0,0)],kpi);
 assert.deepEqual([whole.partial,whole.complete,whole.expected,whole.value],[false,2,2,44]);
 assert.equal(areaKpiAssessment(kpi,whole),'pass');
 const short=organization([unit(11,25),none],kpi);
 assert.equal(areaKpiAssessment(kpi,short),'unassessed');
 assert.equal(areaKpiFigure(kpi,short),'44% · มีข้อมูล 1/2 หน่วย');
 assert.equal(organization([unit(3,0),unit(11,25)],kpi).partial,true);
});
