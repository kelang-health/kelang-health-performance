import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {heatmapKpi} from '../src/config/jreport-targets.js';
import {kpiStatus} from '../src/utils/core.js';
import {kpiForYear} from '../src/utils/kpi-versions.js';
const master=JSON.parse(fs.readFileSync('src/config/kpi-master.json'));
const raw=(table,y=2570)=>kpiForYear(master.find(k=>k.table===table),y);
const result=(k,n,d)=>kpiStatus(d?n/d*100:null,k,{numerator:n,denominator:d});
test('eleven verified J-Report matches only, no overwrite of HDC or other years',()=>{
 const expected={s_kpi_height05:54,s_nutrition_10:10,s_thin05:5,s_obesity05:10,s_postnatal:85,s_child:7,s_kpi_childdev1:90,s_kpi_childdev2:30,s_kpi_childdev3:100,s_ferrous6_5:80,s_kpi_food:60};
 for(const {table} of master){
  const v=raw(table),k=heatmapKpi(v,2570,'q1');
  assert.equal(Boolean(k.jreport),table in expected);
  if(!k.jreport)continue;
  assert.equal(k.target,expected[table]);assert.equal(v.target,null);
  assert.equal(result(k,k.target,100).key,table==='s_kpi_childdev1'?'near':'pass');
  assert.equal(result(k,k.target+(k.direction==='LOWER_BETTER'?1:-1),100).key==='pass',false);
  assert.equal(heatmapKpi(raw(table,2569),2569).jreport,undefined);
  assert.equal(heatmapKpi({...v,target:99},2570,'q1').target,99);
 }
});
test('small sample, detection versus follow-up, absent and zero pairs',()=>{
 const k=t=>heatmapKpi(raw(t),2570);
 assert.match(result(k('s_child'),1,8).text,/^ไม่ผ่าน · ข้อมูลน้อย$/);
 assert.match(result(k('s_child'),0,2).text,/^ผ่านเป้า · ข้อมูลน้อย$/);
 assert.match(result(k('s_kpi_childdev2'),1,27).text,/^ไม่ผ่าน · ข้อมูลน้อย$/);
 assert.equal(result(k('s_kpi_childdev3'),0,0).key,'zero-denominator');
 assert.equal(result(k('s_postnatal'),null,null).key,'missing');
});
import {gapToTarget} from '../src/utils/kpi-gap.js';
test('screening is strictly above 90%, detection at least 30%, follow-up exactly 100%',()=>{
 const [a,b,c]=[1,2,3].map(i=>heatmapKpi(raw('s_kpi_childdev'+i),2570));
 assert.equal(result(a,91,100).key,'pass');
 assert.equal(gapToTarget({numerator:90,denominator:100},a).amount,1);
 assert.match(result(a,9,10).text,/^ใกล้เป้า · ข้อมูลน้อย$/);
 assert.equal(result(b,30,100).key,'pass');
 assert.equal(result(b,29,100).key,'near');
 assert.equal(result(c,99,100).key,'near');
 assert.equal(result(c,100,100).key,'pass');
 assert.match(result(c,1,1).text,/^ผ่านเป้า · ข้อมูลน้อย$/);
});

test('nutrition uses matched quarterly pairs only and leaves cumulative event counts intact',()=>{
 const k=raw('s_nutrition_10');
 assert.equal(heatmapKpi(k,2570).metric_kind,'count_events');
 assert.equal(heatmapKpi(k,2570,'q2').unit,'%');
 assert.equal(heatmapKpi({...k,report_id:'other'},2570,'q2').target,null);
 assert.equal(heatmapKpi({...k,quarter_denominator_prefix:'other'},2570,'q2').target,null);
});
