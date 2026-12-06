import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {calculate,facilityResults,fiscalMonths,kpiStatus,normalizeCode,organization} from '../src/utils/core.js';
import {snapshotWarnings} from '../scripts/check-kpi-snapshot.mjs';
const read=path=>JSON.parse(fs.readFileSync(new URL(path,import.meta.url),'utf8'));
const facilities=read('../src/config/facilities.json');
const master=read('../src/config/kpi-master.json');
const snapshot=read('../data/hdc-snapshot.json');
const golden=read('./fixtures/kpi-hdc-2569.json');

test('five corrected KPI formulas match offline aggregate HDC reference cases',()=>{
 for(const example of golden.cases){
  const {id,period,unit,numerator,denominator,target}=example;
  const kpi=master.find(k=>k.kpi_id===id);
  const dataset=snapshot.datasets[kpi.table+'|2569'];
  const rows=facilityResults(dataset.rows,kpi,facilities,period);
  const row=rows.find(record=>record.facility.facility_code===unit);
  assert.deepEqual([row.numerator,row.denominator,row.value],[numerator,denominator,numerator/denominator*100],id);
  assert.equal(kpi.versions.find(v=>v.fiscal_year===2569).target,target,id);
  if(example.organization){
   const total=organization(rows,kpi);
   assert.deepEqual([total.numerator,total.denominator],example.organization,id);
  }
  if(id==='S_KPI_CHILDDEV2'){
   assert.equal(kpi.direction,'HIGHER_BETTER');
   assert.equal(kpiStatus(20,kpi).key,'pass');
   assert.notEqual(kpiStatus(19.99,kpi).key,'pass');
  }
 }
});

test('AREA and SERVICE snapshot totals reconcile and all rates stay finite and bounded',()=>{
 const periods=['all','q1','q2','q3','q4',...fiscalMonths.map(String)];
 for(const kpi of master){
  for(const year of [2568,2569,2570]){
   const input=snapshot.datasets[kpi.table+'|'+year]?.rows??[];
   for(const period of periods){
    const context=[kpi.kpi_id,year,period].join(' / ');
    const records=facilityResults(input,kpi,facilities,period);
    const valid=records.filter(r=>r.eligible && r.value!==null);
    const total=organization(records,kpi);
    const codes=new Set(valid.map(r=>r.facility.facility_code));
    const independent=calculate(input.filter(row=>codes.has(normalizeCode(row.hospcode))),kpi,period);
    assert.equal(records.filter(r=>r.eligible).length,kpi.scope==='AREA'?7:8,context);
    // Reconcile complete periods against the raw rows selected by independently known valid unit codes.
    if(period==='all' && valid.length)assert.deepEqual([total.numerator,total.denominator],
     [independent.numerator,independent.denominator],context);
    for(const row of [...records,total]){
     for(const key of ['value','numerator','denominator'])assert.ok(row[key]===null || Number.isFinite(row[key]),context+' '+key);
     if(row.numerator!==null && row.denominator!==null)assert.ok(row.numerator<=row.denominator,context);
    }
    for(const key of ['numerator','denominator']){
     const present=valid.map(r=>r[key]).filter(v=>v!==null);
     assert.equal(total[key],present.length?present.reduce((sum,n)=>sum+n,0):null,context+' '+key);
    }
   }
  }
 }
});

test('snapshot comparison warns on large same-year jumps and tolerates missing or stale data',()=>{
 const kpi={kpi_id:'TEST',table:'test',scope:'AREA',unit:'%',numerator_field:'result',denominator_field:'target'};
 const dataset=(n,options)=>({rows:[{hospcode:'06116',result:n,target:100}],...options});
 const previous={datasets:{'test|2569':dataset(30)}};
 const current={datasets:{'test|2569':dataset(90),'test|2570':dataset(100)}};
 assert.deepEqual(snapshotWarnings(current,previous,[kpi],facilities),
  [{key:'test|2569',kpi_id:'TEST',unit:'06116',before:30,current:90}]);
 current.datasets['test|2569'].stale=true;
 assert.deepEqual(snapshotWarnings(current,previous,[kpi],facilities),[]);
});
