import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {kpiForYear} from '../src/utils/kpi-versions.js';
import {calculate,kpiStatus} from '../src/utils/core.js';
import {gapToTarget} from '../src/utils/kpi-gap.js';
import {isRate} from '../src/utils/kpi-statistics.js';
import {crossDiseaseTotal,metricUnit,metricNote} from '../src/utils/kpi-metric-kind.js';
const master=JSON.parse(fs.readFileSync(new URL('../src/config/kpi-master.json',import.meta.url)));
test('repeated assessments retain the source formula and show the event numerator on the dashboard',()=>{
 const k=master.find(k=>k.kpi_id==='S_KPI_HEIGHT05');
 const row={id:k.report_id,resultq1:4,targetq1:5,resultq2:6,targetq2:10};
 assert.equal(calculate([row],k).value,10/15*100);
 const display=kpiForYear(k,2569);
 assert.equal(calculate([row],display).value,10);
 assert.equal(display.unit,'ครั้ง');
 assert.equal(display.target,null);
 assert.equal(kpiStatus(10,display).key,'info');
 assert.equal(gapToTarget({numerator:10,denominator:15},k).amount,null);
 assert.equal(isRate(k),false);
});
test('cross-disease total uses a non-unique unit and explanation',()=>{
 assert.equal(metricUnit(crossDiseaseTotal),'รายการโรค');
 assert.match(metricNote(crossDiseaseTotal),/นับคนเดิม/);
});
