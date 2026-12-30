import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {calendarDataset,perHundredThousand,situationReports,summarizeSituation,totalOf,womenOnly} from '../src/utils/cancer-situation.js';
import {renderHepatitis,renderLiver,renderPrevalence} from '../src/views/cancer-page.js';
import {needsRefresh,syncSituation} from '../scripts/sync-cancer.mjs';

const units=[{facility_code:'06116',short_name:'A'},{facility_code:'06117',short_name:'B'}],codes=['06116','06117'];
const ca=(hospcode,areacode,sick,pop,extra={})=>({id:situationReports.ca_breast.report_id,b_year:'2570',hospcode,areacode,date_com:'202612251900',result_group1:null,result_group2:0,result_group3:0,result_group4:0,result_group5:sick,pop_group1:0,pop_group2:0,pop_group3:0,pop_group4:0,pop_group5:pop,...extra});
const hep=(hospcode,a,b,c)=>({id:situationReports.hepb.report_id,b_year:'2569',hospcode,areacode:'52010501',date_com:'202608251400',a_total:String(a),b_total:String(b),c_total:String(c)});

test('prevalence sums villages into units and keeps district and province totals',()=>{
 const s=summarizeSituation([ca('06116','52010501',2,500),ca('06116','52010502',1,500),ca('99999','52010101',1,1000),ca('88888','52020101',0,2000)],'ca_breast',2570,codes);
 assert.deepEqual(s.units,{'06116':[3,1000]});
 assert.deepEqual(s.district,[4,2000]);assert.deepEqual(s.province,[4,4000]);
 assert.equal(perHundredThousand(s.units['06116']),300);
 assert.equal(perHundredThousand([0,0]),null);assert.equal(perHundredThousand(undefined),null);
 assert.equal(totalOf([undefined]),null);
});
test('wrong report, year, duplicate rows and renamed columns are rejected',()=>{
 const good=ca('06116','52010501',1,10);
 const renamed=Object.fromEntries(Object.entries(good).filter(([k])=>!k.startsWith('pop_group')));
 for(const rows of [[{...good,id:'x'}],[{...good,b_year:'2569'}],[good,good],[renamed],[{...good,pop_group5:-1}]])assert.throws(()=>summarizeSituation(rows,'ca_breast',2570,codes));
});
test('a missing unit is reported as missing, never as zero',()=>{
 const data={'ca_lung|2570':{units:{},district:null,province:[1,2000]},'ca_breast|2570':summarizeSituation([ca('06116','52010501',2,1000)],'ca_breast',2570,codes),'hepb|2569':summarizeSituation([hep('06116',2,18,20)],'hepb',2569,codes)};
 const html=renderPrevalence({data,units,year:2570,ownLabel:'รวม 2 หน่วย'});
 assert.match(html,/200\.0/);assert.match(html,/ไม่มีข้อมูล/);assert.doesNotMatch(html,/NaN|undefined|Infinity/);
 const h=renderHepatitis({data,units,year:2570,ownLabel:'x'});
 assert.match(h,/ปีปฏิทิน 2569/);assert.match(h,/ผลบวก 2 \(10\.0%\)/);assert.match(h,/ไม่มีรายงานใน HDC/);assert.match(h,/มีรายงาน 1\/2 หน่วย/);
 assert.equal(calendarDataset(data,'hepb',2568),null);
 assert.match(renderLiver({data,year:2570}),/ยังไม่มีข้อมูล/);
 assert.match(renderPrevalence({data:{},units,year:2570,ownLabel:'x'}),/ยังไม่มีข้อมูล/);
});
test('a women\'s cancer divided by the whole population is not shown as a rate',()=>{
 const make=women=>({'ca_breast|2569':{units:{'06116':[20,women/2]},district:[20,women],province:[20,women]},'ca_lung|2569':{units:{},district:[1,2000],province:[1,2000]}});
 assert.equal(womenOnly(make(1050),'ca_breast',2569),true);assert.equal(womenOnly(make(2000),'ca_breast',2569),false);
 assert.equal(womenOnly({'ca_breast|2569':make(1050)['ca_breast|2569']},'ca_breast',2569),false);
 const html=renderPrevalence({data:make(2000),units,year:2569,ownLabel:'x'});
 const lungYear=count=>({units:{},district:[1,2000],province:[count,2000]});
 const warned=years=>/อย่าเทียบข้ามปี/.test(renderPrevalence({data:Object.fromEntries(years.map(([y,c])=>['ca_lung|'+y,lungYear(c)])),units,year:2570,ownLabel:'x'}));
 assert.equal(warned([[2569,900],[2570,39]]),true);assert.equal(warned([[2569,45],[2570,39]]),false);assert.equal(warned([[2570,39]]),false);
 assert.match(html,/ประชากรรวมสองเพศ/);assert.doesNotMatch(html,/<h3>มะเร็งเต้านม/);assert.match(html,/<h3>มะเร็งปอด/);
});
test('sync refreshes weekly, stops at the first rate limit and keeps earlier results',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cancer-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'cancer.json');
 const old={province:[1,2],fetched_at:'2026-01-01T00:00:00Z',error:null};
 fs.writeFileSync(file,JSON.stringify({'fit|2570':{x:1},'ca_cervix|2570':old}));
 const calls=[];
 await syncSituation([{active:true,facility_code:'06116'}],[2570],{delay:0,file,fetcher:async table=>{calls.push(table);if(table==='s_ca_cervix_pop_age')throw Object.assign(new Error('limit'),{status:429});return [ca('06116','52010501',1,10)];}});
 assert.deepEqual(calls,['s_ca_breast_pop_age','s_ca_cervix_pop_age']);
 const saved=JSON.parse(fs.readFileSync(file));
 assert.deepEqual(saved['ca_breast|2570'].units['06116'],[1,10]);assert.deepEqual(saved['ca_cervix|2570'],old);assert.deepEqual(saved['fit|2570'],{x:1});
 const now=Date.parse('2026-12-30T00:00:00Z');
 assert.equal(needsRefresh({fetched_at:'2026-12-28T00:00:00Z',error:null},now),false);
 assert.equal(needsRefresh({fetched_at:'2026-12-28T00:00:00Z',error:'x'},now),true);
 assert.equal(needsRefresh(old,now),true);assert.equal(needsRefresh(undefined,now),true);
});
test('every situation report has a verified id and committed data for the newest year',()=>{
 const data=JSON.parse(fs.readFileSync(new URL('../data/cancer.json',import.meta.url)));
 for(const [name,r] of Object.entries(situationReports)){assert.ok(r.report_id,name);assert.ok(data[name+'|'+(r.calendar?2569:2570)]?.province,name);for(const [key,item] of Object.entries(data))if(r.provinceOnly&&key.startsWith(name+'|'))assert.deepEqual(item.units,{},key);}
});
