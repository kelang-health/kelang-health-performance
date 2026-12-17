import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {confirmedTarget,managementKpi} from '../src/config/confirmed-targets.js';
import {kpiForYear} from '../src/utils/kpi-versions.js';
import {kpiStatus} from '../src/utils/core.js';
test('2570 management criteria are scoped and HDC remains unchanged',()=>{
 const master=JSON.parse(fs.readFileSync(new URL('../src/config/kpi-master.json',import.meta.url)));
 for(const table of ['s_kpi_anc12','s_anc5insur','s_epi_complete','s_epi2','s_epi3','s_epi5']){
  const raw=kpiForYear(master.find(k=>k.table===table),2570);
  const k=managementKpi(raw,2570);
  assert.equal(k.target,table.includes('anc')?75:90);
  assert.equal(kpiStatus(k.target,k).key,'pass');
  assert.equal(kpiStatus(k.target-1,k).key,'near');
  assert.equal(kpiStatus(null,k,{denominator:0}).key,'zero-denominator');
  assert.equal(raw.target,null);
  assert.equal(confirmedTarget(table,2569),null);
 }
 for(const dose of ['mmr1','mmr2'])assert.equal(confirmedTarget(dose,2570),95);
 assert.equal(confirmedTarget('s_dm_control',2570),null);
});
