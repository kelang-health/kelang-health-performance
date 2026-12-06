import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ncdAnnualPoints,ncdHistoryKpi,ncdHistoryView,ncdSamePeriod} from '../src/views/ncd-history.js';
const snapshot=JSON.parse(fs.readFileSync(new URL('../data/hdc-ncd-history.json',import.meta.url),'utf8'));
test('annual and same-window counts use validated HDC aggregates',()=>{
 assert.equal(snapshot.areaUnits.length,7);
 assert.deepEqual(snapshot.partialFiscalYears,[2570]);
 assert.equal(ncdSamePeriod(snapshot,'ALL_AREA','dm_new_cases',2569),180);
 assert.equal(ncdSamePeriod(snapshot,'ALL_AREA','dm_new_cases',2570),124);
 assert.equal(ncdSamePeriod(snapshot,'ALL_AREA','ht_new_cases',2569),395);
 assert.equal(ncdSamePeriod(snapshot,'ALL_AREA','ht_new_cases',2570),262);
 assert.equal(ncdSamePeriod(snapshot,'45030','ht_new_cases',2570),null);
 const sums=snapshot.areaUnits.map(unit=>ncdSamePeriod(snapshot,unit,'dm_new_cases',2570));
 assert.equal(sums.reduce((sum,count)=>sum+count,0),124);
});
test('historical gaps, a closed publication year and YTD stay out of the line chart',()=>{
 const scratch=structuredClone(snapshot);
 scratch.annual.dm_screen_35.ALL_AREA['2566']=[0,'complete',null,7,7,100];
 const visible=(_metric,year)=>year!==2568;
 const points=ncdAnnualPoints(scratch,'dm_screen_35','ALL_AREA',visible);
 assert.deepEqual(points.find(({year})=>year===2568).point,[null,'hidden']);
 const render=ncdHistoryView({snapshot:scratch,metric:'dm_screen_35',unit:'ALL_AREA',name:'พื้นที่',
  visible,table:(headers,rows)=>headers.join('|')+rows.flat().join('|')});
 assert.match(render,/0%/);
 assert.match(render,/พักการแสดงผล/);
 assert.match(render,/ยอดระหว่างปี/);
 const svg=render.match(/<svg.*?<\/svg>/s)[0];
 assert.doesNotMatch(svg,/2570/);
 assert.equal(ncdHistoryKpi('dm_suspected_follow_up'),'S_DM_SCREEN_FOLLOW');
 assert.equal(ncdHistoryKpi('ht_control_combined_report'),'S_HT_CONTROL');
});
