import test from 'node:test';
import assert from 'node:assert/strict';
import {wilson95,funnelLimits,intervalCrossesTarget,isSmallSample} from '../src/utils/kpi-statistics.js';
import {kpiStatus,rank} from '../src/utils/core.js';
import {kpiFunnel} from '../src/charts/kpi-funnel.js';
const kpi={unit:'%',target:50,direction:'HIGHER_BETTER'};
test('Wilson handles boundaries and invalid binomial counts',()=>{
 assert.deepEqual(wilson95(50,100).map(v=>v.toFixed(4)),['0.4038','0.5962']);
 assert.equal(wilson95(0,10)[0],0);
 assert.equal(wilson95(10,10)[1],1);
 assert.equal(wilson95(11,10),null);
 assert.equal(wilson95(0,0),null);
 assert.equal(intervalCrossesTarget(wilson95(50,100),kpi),true);
});
test('funnel limits widen for small denominators and the 99.8% band',()=>{
 assert.ok(funnelLimits(.5,10,1.96)[1]>funnelLimits(.5,100,1.96)[1]);
 assert.ok(funnelLimits(.5,100,3.090232)[1]>funnelLimits(.5,100,1.96)[1]);
 const row={eligible:true,numerator:1,denominator:2,value:50,facility:{short_name:'<1>'}};
 assert.match(kpiFunnel([row],row,kpi),/&lt;1&gt;.*n=2/);
 assert.equal(isSmallSample(row,kpi),true);
 assert.equal(kpiStatus(row.value,kpi,row).key,'small');
 assert.match(kpiStatus(row.value,kpi,row).text,/ · ข้อมูลน้อย$/);
 assert.equal(isSmallSample({denominator:30},kpi),false);
 assert.deepEqual(rank([row],kpi),[]);
});
