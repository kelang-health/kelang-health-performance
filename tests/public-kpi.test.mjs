import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {profileTables} from '../src/api/supabase/client.js';
import {calculate,kpiStatus} from '../src/utils/core.js';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url)));
const master=read('src/config/kpi-master.json');
test('public profile never requests personnel or free-text review records',()=>{
 assert.ok(profileTables(false).includes('hp_personnel_totals'));
 for(const t of ['hp_personnel','hp_data_quality']){
  assert.equal(profileTables(false).includes(t),false);
  assert.equal(profileTables(true).includes(t),true);
 }
});
test('missing, zero denominator, true zero, unassessed and out-of-scope remain distinct',()=>{
 const k=master.find(k=>k.table==='s_dm_screen_risk');
 const calc=r=>calculate([{...r,id:k.report_id}],k);
 const status=r=>kpiStatus(r.value,k,r).key;
 assert.equal(status(calc({result:5})),'missing');
 assert.equal(status(calc({result:0,target:0})),'zero-denominator');
 assert.equal(calc({result:0,target:0}).missing_denominator,false);
 assert.equal(calc({result:0,target:100}).value,0);
 assert.equal(status(calc({result:2631,target:2830})),'no-target');
 assert.equal(status({eligible:false,value:null}),'na');
});
test('quarter aliases match HDC definitions and the offline Open Data rows',()=>{
 const official=read('docs/official-kpi-definitions.json');
 const {datasets}=read('data/hdc-snapshot.json');
 for(const table of ['s_kpi_childdev1','s_kpi_childdev2','s_kpi_childdev3']){
  const k=master.find(k=>k.table===table);
  const d=official.find(d=>d.table===table);
  const sample=datasets[table+'|2569'].rows[0];
  for(let q=1;q<=4;q++){
   assert.ok(d.formulas.some(f=>f.formula.includes('#{resultq'+q+'}/#{targetq'+q+'}')));
   assert.ok(Object.hasOwn(sample,'result'+q)&&Object.hasOwn(sample,'target'+q));
   const calc=r=>calculate([{id:k.report_id,...r}],k,'q'+q);
   const fields={['targetq'+q]:50,['resultq'+q]:10};
   assert.equal(calc(fields).value,20);
   assert.equal(calc({...fields,['result'+q]:10}).numerator,10);
   assert.equal(calc({...fields,['result'+q]:9}).value,null);
  }
 }
});
