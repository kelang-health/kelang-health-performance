import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fetchHdc,clearCache} from '../src/api/hdc/client.js';
import {provinceTotal,provinceResult,districtResult} from '../src/utils/province.js';
import {comparisonCharts,provinceGap,provinceTable} from '../src/views/area-province.js';
import {areaBars} from '../src/charts/area-bars.js';
import {ageRows} from '../src/utils/mmr.js';
const master=JSON.parse(fs.readFileSync(new URL('../src/config/kpi-master.json',import.meta.url)));
const epi=master.find(k=>k.kpi_id==='S_EPI_COMPLETE'),epi2=master.find(k=>k.kpi_id==='S_EPI2_DTP4');
const months=['10','11','12','01','02','03','04','05','06','07','08','09'];
const row=(id,hospcode,result,target,prefix='result')=>({id,hospcode,areacode:'52010501',b_year:'2570',date_com:'202612251929',result:result*12,target:target*12,
 ...Object.fromEntries(months.flatMap(m=>[[prefix+m,result],['target'+m,target]]))});

test('one HDC response supplies our units, the province total and each vaccine age group',async()=>{
 const original=globalThis.fetch;let calls=0;
 const rows=[epi.report_id,...epi.age_reports.map(r=>r.report_id)].flatMap((id,i)=>[row(id,'06116',1,2+i),row(id,'99999',3,4+i)]);
 globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify({data:rows,total:rows.length}));};
 try{
  clearCache();
  const result=await fetchHdc(epi,2570,[{facility_code:'06116'}],true,true);
  assert.equal(calls,1);
  assert.deepEqual(result.rows.map(r=>[r.id,r.hospcode]),[[epi.report_id,'06116']]);
  const q1=provinceResult(result,epi,'q1',2570);
  assert.deepEqual([q1.numerator,q1.denominator,q1.units],[12,18,2]);
  assert.equal(provinceResult(result,epi,'all',2570).denominator,72);
  assert.equal(provinceResult(result,epi,'q1',2569),null);
  assert.deepEqual(Object.keys(result.ages),['2','3','5']);
  assert.deepEqual(result.ages[5].rows.map(r=>r.hospcode),['06116']);
  assert.equal(provinceResult(result.ages[5],{...epi,report_id:epi.age_reports[2].report_id},'10',2570).denominator,5+7);
  assert.equal('province' in await fetchHdc(epi,2570,[{facility_code:'06116'}],true,true,true),false);
 }finally{globalThis.fetch=original;clearCache();}
});

test('MMR dose 2 uses the province row of its parent report',()=>{
 const dose=ageRows([epi2],2570)[1];
 const rows=['06116','99999'].map(code=>({...row(epi2.report_id,code,2,4,'dtp4_'),...Object.fromEntries(months.map(m=>['mmr2_'+m,3]))}));
 const dataset={province:provinceTotal(rows,[epi2,epi2.mmr],2570)};
 assert.equal(provinceResult(dataset,dose,'q1',2570).value,75);
 assert.equal(provinceResult(dataset,epi2,'q1',2570).value,50);
});

test('incomplete, impossible or duplicated province rows never produce a rate',()=>{
 for(const change of [{result10:null},{result10:9}]){
  const bad={...row(epi.report_id,'99999',1,2),...change};
  const dataset={province:provinceTotal([row(epi.report_id,'06116',1,2),bad],[epi],2570)};
  assert.equal(provinceResult(dataset,epi,'q1',2570).value,null);
  assert.equal(provinceResult(dataset,epi,'q2',2570).value,50);
 }
 const one=row(epi.report_id,'06116',1,2);
 assert.equal(provinceResult({province:provinceTotal([one,one],[epi],2570)},epi,'q1',2570),null);
 assert.equal(provinceResult({rows:[]},epi,'q1',2570),null);
});

test('gap wording follows KPI direction and does not judge small or partial data',()=>{
 const k={unit:'%',metric_kind:'rate',direction:'HIGHER_BETTER'};
 const own={value:60,numerator:30,denominator:50};
 assert.equal(provinceGap(k,own,{value:80}).note,'ด้อยกว่าจังหวัด');
 assert.equal(provinceGap(k,own,{value:80}).text,'−20.0 จุด');
 assert.equal(provinceGap(k,{...own,value:60.377},{value:80.336}).points,-19.9);
 assert.equal(provinceGap({...k,direction:'LOWER_BETTER'},own,{value:80}).key,'pass');
 assert.equal(provinceGap(k,own,{value:60.4}).note,'ใกล้เคียงจังหวัด');
 assert.equal(provinceGap(k,{...own,denominator:10,numerator:6},{value:80}).note,'ข้อมูลน้อย');
 assert.equal(provinceGap(k,{...own,partial:true},{value:80}).key,'info');
 assert.equal(provinceGap({...k,pendingDefinition:true},own,{value:80}).key,'info');
 assert.equal(provinceGap(k,own,null),null);
});

test('province comparison keeps missing data explicit in the table and chart',()=>{
 const k={name:'<b>',unit:'%',metric_kind:'rate',direction:'HIGHER_BETTER',target:90};
 const html=provinceTable([{label:'อายุ',items:[{kpi:k,units:[],own:{value:50,numerator:1,denominator:2},province:null}]}],{ownLabel:'รวม',criterion:()=>'',badge:s=>s.text});
 assert.match(html,/ยังไม่มีข้อมูล/);assert.doesNotMatch(html,/<b>/);
 const chart=areaBars([{eligible:true,facility:{short_name:'ก'},value:50}],k,[{facility:{short_name:'จังหวัดลำปาง'},value:null,kind:'province'}]);
 assert.match(chart,/area-bar-province/);assert.match(chart,/จังหวัดลำปาง ไม่มีข้อมูล/);
});

test('the district total follows the village code and never changes the province total',async()=>{
 const original=globalThis.fetch;
 const rows=[epi.report_id,...epi.age_reports.map(r=>r.report_id)].flatMap(id=>[row(id,'06116',1,2),row(id,'10672',1,4),{...row(id,'99999',3,4),areacode:'52020101'}]);
 globalThis.fetch=async()=>new Response(JSON.stringify({data:rows,total:rows.length}));
 try{
  clearCache();
  const result=await fetchHdc(epi,2570,[{facility_code:'06116'}],true,true);
  const pick=r=>[r.numerator,r.denominator,r.units];
  assert.deepEqual(pick(districtResult(result,epi,'q1',2570)),[6,18,2]);
  assert.deepEqual(pick(provinceResult(result,epi,'q1',2570)),[15,30,3]);
  assert.deepEqual(pick(districtResult(result.ages[5],{...epi,report_id:epi.age_reports[2].report_id},'10',2570)),[2,6,2]);
  assert.equal(districtResult({province:result.province},epi,'q1',2570),null);
 }finally{globalThis.fetch=original;clearCache();}
});

test('the comparison shows district and province side by side with their own wording',()=>{
 const kpi={name:'ก',unit:'%',metric_kind:'rate',direction:'HIGHER_BETTER',target:90};
 const r=value=>({value,numerator:value*10,denominator:1000}),item={kpi,units:[],own:r(50),district:r(40),province:r(60)};
 const html=provinceTable([{label:'g',items:[item]}],{ownLabel:'รวม',criterion:()=>'',badge:s=>s.text});
 assert.ok(html.indexOf('ดีกว่าอำเภอเมือง')<html.indexOf('ด้อยกว่าจังหวัด'));assert.match(html,/ดีกว่าอำเภอเมือง/);
 const charts=comparisonCharts([{label:'g',items:[item]}]);
 assert.match(charts,/ต่างจากอำเภอเมืองกี่จุด/);assert.match(charts,/ต่างจากจังหวัดกี่จุด/);
 assert.doesNotMatch(comparisonCharts([{label:'g',items:[{...item,district:null}]}]),/อำเภอเมือง/);
});
