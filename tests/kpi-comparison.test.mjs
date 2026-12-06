import assert from 'node:assert/strict';
import test from 'node:test';
import {pairedPeriods,pointRecords} from '../src/utils/kpi-comparison.js';
import {runChart} from '../src/charts/kpi-run.js';
const point=(value,denominator)=>({value,numerator:value*denominator/100,denominator});
const unit=(code,series)=>({eligible:true,facility:{facility_code:code},series});
test('comparison matches units with values in the same period and preserves measured zero',()=>{
 const current=[unit('A',[point(0,10)]),unit('B',[point(90,100)])];
 const previous=[unit('A',[point(20,10)]),unit('B',[null,point(50,100)])];
 assert.deepEqual(pairedPeriods(pointRecords(current,'series',0),pointRecords(previous,'series',0),{unit:'%'}),
  {current:0,previous:20,units:1});
 assert.deepEqual(pairedPeriods(pointRecords(current,'series',1),pointRecords(previous,'series',1),{unit:'%'}),
  {current:null,previous:null,units:0});
});
test('run chart leaves gaps and keeps real zeros',()=>{
 const chart=runChart([{label:'now',values:[0,null,30]},{label:'prior',values:[null,null,null]}],['Oct','Nov','Dec'],String);
 assert.equal((chart.match(/<circle/g)??[]).length,2);
 assert.doesNotMatch(chart,/<line /);
});
