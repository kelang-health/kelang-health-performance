import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,kpiStatus} from '../src/utils/core.js';
import {kpiForYear,comparableFormulas} from '../src/utils/kpi-versions.js';
import {migrateVersions} from '../scripts/migrate-kpi-versions.mjs';
const master=JSON.parse(fs.readFileSync(new URL('../src/config/kpi-master.json',import.meta.url)));
test('migration preserves 2569 only and is idempotent',()=>{
 assert.deepEqual(migrateVersions(master,[2568,2569,2570]),master);
 for(const k of master){
  assert.equal(kpiForYear(k,2569).target,k.metric_kind==='count_events'?null:k.target);
  for(const year of [2568,2570,2571]){
   const historical=kpiForYear(k,year);
   assert.equal(historical.target,null);
   assert.equal(historical.formula_ref,null);
   assert.equal(historical.source_url,null);
   assert.equal(historical.direction,k.metric_kind==='count_events'?'INFORMATION':null);
   assert.match(kpiStatus(100,historical).text,k.metric_kind==='count_events'?/ข้อมูลประกอบ/:/ไม่ประเมิน/);
  }
 }
});
test('existing snapshot fields remain readable and changed formulas suppress comparison',()=>{
 const legacy={unit:'%',target:40,direction:'HIGHER_BETTER',numerator_field:'result',denominator_field:'target'};
 const [k]=migrateVersions([legacy],[2568,2569]);
 assert.equal(kpiForYear(legacy,2568).target,null);
 assert.equal(calculate([{result:1,target:2}],kpiForYear(k,2568)).value,50);
 const alternate=kpiForYear({...k,formulas:{new:{numerator_field:'alternative',denominator_field:'population'}},
  versions:[...k.versions,{fiscal_year:2570,formula_ref:'new',target:null,direction:null,source_url:null}]},2570);
 assert.equal(calculate([{alternative:3,population:4}],alternate).value,75);
 assert.equal(comparableFormulas(alternate,kpiForYear(k,2569)),false);
});
