import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cancerReports,summarizeFit,summarizeCervix,fitTotal} from '../src/utils/cancer.js';
import {renderCancer} from '../src/views/area-cancer.js';
import {renderHdcReports} from '../src/views/hdc-reports.js';

const fitRow=(hospcode,pos,neg,extra={})=>({id:cancerReports.fit.report_id,b_year:'2570',hospcode,areacode:'5201'+hospcode.slice(1),date_com:'202612251907',...Object.fromEntries(pos.flatMap((p,i)=>[['fitposq'+(i+1),p],['fitnegq'+(i+1),neg[i]]])),...extra});
const cervixRow=(areacode,target,result,extra={})=>({id:cancerReports.cervix.report_id,b_year:'2570',hospcode:'06117',areacode,target,result,date_com:'202612251900',...extra});
const units=[{facility_code:'06116',short_name:'A'},{facility_code:'06117',short_name:'B'}];

test('FIT counts tests by quarter, keeps local units and totals every provincial row',()=>{
 const s=summarizeFit([fitRow('06116',[2,1,0,0],[8,9,0,0]),fitRow('99999',[5,0,0,0],[5,0,0,0],{areacode:'52020101'})],2570,['06116','06117']);
 assert.equal(fitTotal(s.district.quarters,'q1').tested,10);
 assert.deepEqual(Object.keys(s.units),['06116']);
 assert.deepEqual(fitTotal(s.units['06116'],'q1'),{positive:2,tested:10,rate:20});
 assert.equal(fitTotal(s.units['06116'],'all').tested,20);
 assert.equal(fitTotal(s.province.quarters,'q1').tested,20);
 assert.equal(fitTotal(s.units['06116'],'q3').rate,null);
 assert.equal(fitTotal(s.units['06116'],'10'),null);
 assert.equal(fitTotal(undefined,'q1'),null);
});
test('wrong report, wrong year, duplicates and invalid counts are rejected',()=>{
 const good=fitRow('06116',[1,0,0,0],[1,0,0,0]);
 for(const rows of [[{...good,id:'x'}],[{...good,b_year:'2569'}],[good,good],[{...good,fitposq1:-1}],[{...good,fitposq1:1.5}]])assert.throws(()=>summarizeFit(rows,2570,[]));
 assert.throws(()=>summarizeCervix([cervixRow('52010101',1,1),cervixRow('52010102',1,1)],2570));
 assert.throws(()=>summarizeCervix([cervixRow('50010101',1,1)],2570));
});
test('cervical totals belong to the district and never to a facility or a percentage',()=>{
 const cervix=summarizeCervix([cervixRow('52010101',5735,5283),cervixRow('52020101',1553,545)],2570);
 assert.deepEqual(cervix.districts['5201'],{target:5735,result:5283});
 const fit=summarizeFit([fitRow('06116',[2,0,0,0],[8,0,0,0])],2570,['06116','06117']);
 const html=renderCancer({fit,cervix,breast:null,units,period:'q1',ownLabel:'รวม 2 หน่วย'});
 assert.match(html,/อำเภอเมืองลำปาง/);assert.match(html,/5,735/);assert.match(html,/7,288/);
 assert.doesNotMatch(html,/92\.1|NaN|undefined|Infinity/);
 assert.match(html,/ผลบวก 2 \(20\.0%\)/);assert.match(html,/มีรายงาน 1\/2 หน่วย/);assert.match(html,/ไม่มีรายงานใน HDC/);
 const none=renderCancer({fit:undefined,cervix:summarizeCervix([cervixRow('52010101',0,839)],2570),breast:null,units,period:'10',ownLabel:'x'});
 assert.match(none,/HDC ยังไม่มีเป้าหมาย/);assert.doesNotMatch(none,/NaN|undefined/);
});
test('the HDC report page labels the cervical row as district data for any facility filter',()=>{
 const reports=[{table:'s_cervix_screen_n66',title:'ปากมดลูก',report_id:cancerReports.cervix.report_id}];
 const datasets={'s_cervix_screen_n66|2569':{rows:[{...cervixRow('52010101',5735,5283),hospcode:'06116'}]}};
 for(const facility of ['all','06116','06117']){
  const html=renderHdcReports({reports,datasets,year:2569,facility,facilities:units,panel:(t,b)=>t+b,table:(_,rows)=>JSON.stringify(rows)});
  assert.match(html,/อำเภอเมืองลำปาง \(ทั้งอำเภอ\)/);assert.doesNotMatch(html,/\["A"/);
 }
});
test('the committed cancer snapshot is included in the public build',()=>{
 const data=JSON.parse(fs.readFileSync(new URL('../data/cancer.json',import.meta.url)));
 for(const year of [2568,2569,2570])for(const name of ['fit','cervix'])assert.ok(data[name+'|'+year],name+year);
 assert.match(fs.readFileSync(new URL('../scripts/build.mjs',import.meta.url),'utf8'),/cancer\.json/);
});
