import fs from 'node:fs';
import {areaFiscalYear,areaHash} from '../src/utils/hdc-report-navigation.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {areaKpiAssessment,areaKpiReason,summarizeAreaKpis,renderAreaKpiSummary} from '../src/views/area-kpi-summary.js';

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

test('HDC metadata limits use the correct lower-is-better direction',()=>{
 const kpis=JSON.parse(fs.readFileSync(new URL('../src/config/kpi-master.json',import.meta.url)));
 for(const [table,target] of [['s_child',7],['s_obesity05',10],['s_thin05',5]]){
  const kpi=kpis.find(row=>row.table===table);
  assert.equal(kpi.target,target);
  assert.equal(kpi.direction,'LOWER_BETTER');
  const complete=value=>({value,partial:false});
  assert.equal(areaKpiAssessment(kpi,complete(target)),'pass');
  assert.equal(areaKpiAssessment(kpi,complete(target+1)),'fail');
  assert.equal(areaKpiReason(kpi,{value:target,partial:true}),'ข้อมูลผลงานไม่ครบ');
 }
 assert.equal(areaKpiReason({target:null,direction:'HIGHER_BETTER'},{value:90}),'ยังไม่พบเกณฑ์ HDC');
});

test('Six user-specified KPI thresholds count exact targets as passing',()=>{
 const kpis=JSON.parse(fs.readFileSync(new URL('../src/config/kpi-master.json',import.meta.url)));
 const expected={s_dm_screen_risk:90,s_ht_screen_risk:90,s_nutrition_09:90,s_breast_screen:70,s_ageing:95,s_aged9:80};
 for(const [table,target] of Object.entries(expected)){
  const kpi=kpis.find(row=>row.table===table);
  assert.equal(kpi.target,target);
  assert.equal(areaKpiAssessment(kpi,{value:target}),'pass');
  assert.equal(areaKpiAssessment(kpi,{value:target-.01}),'fail');
  assert.equal(areaKpiAssessment(kpi,{value:target,partial:true}),'unassessed');
 }
 assert.deepEqual(kpis.filter(k=>k.target===null).map(k=>k.table),['s_opd_all','s_dental_2']);
});
