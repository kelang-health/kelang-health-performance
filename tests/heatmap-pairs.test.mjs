import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calculate,kpiStatus,organization} from '../src/utils/core.js';
import {kpiForYear} from '../src/utils/kpi-versions.js';
const json=file=>JSON.parse(fs.readFileSync(new URL('../'+file,import.meta.url)));
const master=json('src/config/kpi-master.json');
const official=json('docs/official-kpi-definitions.json');
const iron=master.find(k=>k.table==='s_ferrous6_12');
const k=kpiForYear(iron,2569);
const row={id:k.report_id,result1:53,target1:100,result2:0,target2:50};
const calc=(data={},period='all')=>calculate([{...row,...data}],k,period);
const status=(r,key=k)=>kpiStatus(r.value,key,r);
test('school iron uses the two official pairs and year-specific chart threshold',()=>{
 const d=official.find(d=>d.table===iron.table&&d.report_id===iron.report_id);
 for(const [i,field] of k.summary_numerator_fields.entries()){
  assert.equal(+d.charts[i].target,k.target);
  assert.equal(d.formulas[i].formula,'(#{'+field+'}/#{'+k.summary_denominator_fields[i]+'})*rate');
 }
 const annual=calc();
 assert.equal(annual.value,53/150*100);
 assert.equal(status(annual.rounds[0]).key,'pass');
 assert.equal(status(annual.rounds[1]).key,'low');
 assert.equal(status(annual).key,'low');
 assert.equal(status(calc({result1:52}).rounds[0]).key,'near');
 assert.equal(status(calc({target2:0}).rounds[1]).key,'zero-denominator');
 assert.equal(calc({},'q1').value,null);
 assert.equal(calc({},'q1').rounds[0].value,53);
 assert.equal(organization([{...annual,eligible:true},{...calc({result1:53,result2:40,target2:100}),eligible:true}],k).value,146/350*100);
});
test('do not join partial pairs, substitute missing values or use a different report',()=>{
 for(const data of [{result1:null},{target1:null},{result1:101},{result1:-1},{target1:100.5}]){
  const r=calc(data);
  assert.equal(status(r).key,'missing');
  assert.equal(r.value,null);
  assert.equal(r.rounds[1].value,0);
 }
 assert.equal(calc({id:'wrong'}).value,null);
 assert.equal(calculate([{...row,result1:null},{...row,target1:null}],k).value,null);
});
test('distinguish unconfirmed fiscal year, no HDC threshold and unverified definition',()=>{
 const r=calc();
 assert.match(status(r,kpiForYear(iron,2570)).text,/รายปี/);
 const screening=master.find(k=>k.table==='s_dm_screen_risk');
 assert.equal(official.find(d=>d.table===screening.table).charts[0].target,null);
 assert.match(status(r,kpiForYear(screening,2569)).text,/HDC ไม่ระบุ/);
 assert.match(status(r,kpiForYear(master.find(k=>k.table==='s_epi2'),2569)).text,/รอยืนยันนิยาม/);
 assert.equal(status({value:29/100*100,numerator:29,denominator:100},{...k,target:29}).key,'pass');
});
test('rows cannot supply opposite halves of a percentage across different areas',()=>{
 const dm=kpiForYear(master.find(k=>k.table==='s_dm_control'),2569);
 const id=dm.report_id;
 for(const rows of [[{id,result:50},{id,target:100}],[{id,result:101,target:100}]]){
  const r=calculate(rows,dm);
  assert.equal(r.value,null);
  assert.equal(status(r,dm).key,'missing');
 }
});
