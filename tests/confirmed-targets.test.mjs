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
 assert.equal(confirmedTarget('s_dm_control',2570),40);
});

test('confirmed screening strictly exceeds 90 and other confirmed thresholds include their boundary',()=>{
 for(const table of ['s_dm_screen_risk','s_ht_screen_risk']){const k=managementKpi({table,metric_kind:'rate',unit:'%'},2570);assert.equal(kpiStatus(90,k).key,'near');assert.equal(kpiStatus(91,k).key,'pass');assert.equal(kpiStatus(90,k,{numerator:9,denominator:10},{assessSmallSample:true}).key,'near');}
 for(const [table,value] of [['s_dm_control',40],['s_ht_control',60],['s_ht_screen_follow',80],['s_ferrous6_12',80],['s_breast_screen',80],['s_ageing',90],['s_aged9',90]]){const k=managementKpi({table,metric_kind:'rate',unit:'%'},2570);assert.equal(k.target,value);assert.equal(kpiStatus(value,k).key,'pass');assert.equal(confirmedTarget(table,2569),null)}
 const nutrition={table:'s_nutrition_09',report_id:'02db515d852ee58f845b58cb90b037cf',metric_kind:'count_events',quarter_numerator_prefix:'result3_q',quarter_denominator_prefix:'target1_q'};
 assert.equal(managementKpi(nutrition,2570,'all').target,undefined);assert.equal(managementKpi(nutrition,2570,'q1').target,90);assert.equal(managementKpi({...nutrition,report_id:'wrong'},2570,'q1').target,undefined);
});
