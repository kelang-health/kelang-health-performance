import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ageRows,mmrResults} from '../src/utils/mmr.js';
import {kpiStatus} from '../src/utils/core.js';
const json=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
const master=json('src/config/kpi-master.json');
const defs=json('docs/official-kpi-definitions.json');
const unit=json('src/config/facilities.json')[0];
for(const i of [1,2])test('MMR '+i+' scoped to dose, year, period and valid field pairs',()=>{
 const parent=master.find(k=>k.mmr?.kpi_id==='mmr'+i);
 const [p,k]=ageRows([parent],2570);
 assert.equal(p,parent);
 assert.equal(k.target,95);
 assert.equal(ageRows([parent],2569)[1].target,null);
 assert.equal(ageRows([parent],2568).length,1);
 const d=defs.find(x=>x.report_id===k.report_id&&x.fiscal_year===2570);
 assert.ok(d.formulas[0].formula.includes('#{'+k.numerator_field.slice(0,-1)+'}/#{target}'));
 const row={id:k.report_id,hospcode:unit.facility_code,b_year:2570,dtp4_10:99,mmr1_10:98};
 for(let m of [10,11,12]){row[k.numerator_field+m]=95;row['target'+m]=100}
 const run=()=>mmrResults({rows:[row]},k,[unit],2570,'q1')[0];
 assert.equal(run().value,95);assert.equal(kpiStatus(run().value,k,run()).key,'pass');
 row[k.numerator_field+10]=null;assert.equal(run().value,null);
 for(let m of [10,11,12]){row[k.numerator_field+m]=0;row['target'+m]=0}
 assert.equal(kpiStatus(run().value,k,run()).key,'zero-denominator');
 row.b_year=2569;assert.equal(run().denominator,null);
});
