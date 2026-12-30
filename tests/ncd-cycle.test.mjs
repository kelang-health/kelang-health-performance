import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {cycleModel,cycleReports,cycleTables,summarizeCycle,totalOf} from '../src/utils/ncd-cycle.js';
import {cycleView,needed} from '../src/views/ncd-cycle.js';
import {syncNcdCycle} from '../scripts/sync-ncd-cycle.mjs';

const codes=['06116','06117'],units=[{facility_code:'06116',short_name:'A',active:true,area_unit:true},{facility_code:'06117',short_name:'B',active:true,area_unit:true}];
const ldl=(hospcode,areacode,result,target,extra={})=>({id:cycleReports.ldl.report_id,b_year:'2570',hospcode,areacode,date_com:'202612251900',result,target,...extra});
const dataset=(id,rows)=>({source_date:'202612251900',rows:rows.map(r=>({id,b_year:'2570',areacode:'52010501',...r}))});
const datasets={
 's_dm_screen_risk|2570':dataset('323a75335033c5976566d99f5ad53b33',[{hospcode:'06116',target:100,result:80,normal:70,risk:5,high_risk:3},{hospcode:'06117',target:50,result:40,normal:40,risk:0,high_risk:0}]),
 's_dm_control|2570':dataset('137a726340e4dfde7bbbc5d8aeee3ac3',[{hospcode:'06116',target:50,result:10,hba1c:20}]),
 's_dm_incidence|2570':dataset('6b9af46d0cc1830d3bd34589c1081c68',[{hospcode:'06116',result:9}])
};
test('villages add up to units and other hospitals are ignored',()=>{
 const s=summarizeCycle([ldl('06116','1',3,5),ldl('06116','2',1,5),ldl('99999','1',9,9,{id:'x'})],'ldl',2570,codes);
 assert.deepEqual(s.units,{'06116':[4,10]});assert.deepEqual(totalOf([s.units['06116'],undefined]),[4,10]);assert.equal(totalOf([undefined]),null);
});
test('a village without cases is skipped instead of dropping the whole report',()=>{
 assert.deepEqual(summarizeCycle([ldl('06116','1',3,5),ldl('06117','2',null,null)],'ldl',2570,codes).units,{'06116':[3,5]});
});
test('wrong report code, year, duplicates, missing numbers and empty results are rejected',()=>{
 const good=ldl('06116','1',3,5);
 for(const rows of [[{...good,id:'x'}],[{...good,b_year:'2569'}],[good,good],[{...good,target:null}],[{...good,target:undefined,result:undefined}],[{...good,result:-1}],[]])assert.throws(()=>summarizeCycle(rows,'ldl',2570,codes));
});
test('a report served under another code is left out; a closed year uses the verified count',()=>{
 const history={annual:{dm_new_cases:{'06116':{2569:[890,'complete','202611150339'],2570:[981,'year_to_date','202612041102']}}}};
 assert.deepEqual(cycleModel({datasets,history,codes,year:2570}).dm_new.units,{});
 assert.deepEqual(cycleModel({datasets,history,codes,year:2569}).dm_new.units,{'06116':[890]});
});
test('the page shows the numbers still to do and never turns missing data into zero',()=>{
 const model=cycleModel({cycle:{'ldl|2570':summarizeCycle([ldl('06116','1',4,10)],'ldl',2570,codes)},datasets,history:null,codes,year:2570});
 const options={model,units,year:2570,ownLabel:'รวม',inProgress:true,tables:cycleTables};
 const {steps,table}=cycleView(options);
 assert.match(steps,/ยังไม่คัดกรอง<\/span><strong>30</);
 assert.match(steps,/ไม่ระบุผลอีก 2 คน/);
 assert.match(steps,/มีผลตรวจ คุมไม่ได้<\/span><strong>10</);
 assert.match(steps,/เบาหวานรายใหม่<\/span><strong><span class="subtle">ไม่มีข้อมูล/);
 assert.match(steps,/บางหน่วยไม่มีข้อมูล/);
 assert.match(table,/120 \/ 150/);assert.match(table,/80\.0%/);
 assert.doesNotMatch(steps+table,/NaN|undefined|Infinity/);
 const hidden=cycleView({...options,published:t=>t!=='s_dm_control'});
 assert.doesNotMatch(hidden.table,/คุมน้ำตาล|HbA1c/);
 assert.equal(needed(90,120,150),15);assert.equal(needed(65,7,10),0);
});
test('sync keeps newer published data, refreshes weekly and stops at the first rate limit',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cycle-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'c.json'),fresh={units:{},fetched_at:new Date().toISOString(),error:null};
 fs.writeFileSync(file,JSON.stringify({'pop|2570':{...fresh,fetched_at:'2026-01-01T00:00:00Z'}}));
 const calls=[];
 await syncNcdCycle(units,[2570],{delay:0,file,prior:async()=>({'pop|2570':fresh}),fetcher:async table=>{calls.push(table);if(calls.length===2)throw Object.assign(new Error('limit'),{status:429});return [{...ldl('06116','1',1,2),id:cycleReports.predm.report_id}];}});
 assert.deepEqual(calls,['s_ncd_screen_repleate','s_ncd_screen_repleate1']);
 const saved=JSON.parse(fs.readFileSync(file));
 assert.deepEqual(saved['pop|2570'],fresh);assert.deepEqual(saved['predm|2570'].units,{'06116':[1,2]});
});
