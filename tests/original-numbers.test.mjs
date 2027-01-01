import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {diseaseReports,protectAgain,protectedReports,summarizeDisease,topics} from '../src/utils/disease.js';
import {fetchOriginal} from '../src/api/hdc/original.js';
import {hidesNumbers,originalBar} from '../src/views/original-numbers.js';
import {renderHdcReports} from '../src/views/hdc-reports.js';

// All numbers here are made up; this repository is public.
const row=(hospcode,areacode,values)=>({id:diseaseReports.f3.report_id,b_year:'2570',hospcode,areacode,date_com:'202612302305',...values});
const rows=[row('06116','52010503',{result1:9,result2:30,result3:2,result4:7}),row('06117','52010602',{result1:8,result2:20,result3:12,result4:40}),row('99999','52020101',{result1:1,result2:1,result3:1,result4:1})];

test('a visitor is offered sign-in only; signed-in staff choose to show the numbers',()=>{
 assert.match(originalBar(),/id="original-login"/);assert.doesNotMatch(originalBar({on:true}),/original-(show|hide)/);
 assert.match(originalBar({allowed:true}),/id="original-show"/);
 assert.match(originalBar({allowed:true,on:true}),/id="original-hide"/);
 assert.match(originalBar({allowed:true,on:true,error:'<x>'}),/&lt;x&gt;.*ลองใหม่/);
});
test('real numbers are given only when asked for, and people treated at several units are still not added',()=>{
 const codes=['06116','06117'];
 assert.deepEqual(summarizeDisease(rows,'f3',2570,codes).units['06116'],[9,30,'<5',null]);
 const original=summarizeDisease(rows,'f3',2570,codes,true);
 assert.deepEqual(original.units['06116'],[9,30,2,7]);assert.deepEqual(original.own,[null,50,null,47]);
 for(const file of fs.readdirSync(new URL('../scripts/',import.meta.url)))if(/^(sync|build)/.test(file))assert.doesNotMatch(fs.readFileSync(new URL('../scripts/'+file,import.meta.url),'utf8'),/hdc\/original|original-numbers/,file);
});
test('every report with hidden numbers can be opened from its tab',()=>{
 const used=new Set([...Object.values(topics).flatMap(t=>t.indicators.map(i=>i.report)),'ckd_stage','f20','f3']);
 assert.deepEqual(Object.values(protectedReports).flat().sort(),[...used].filter(name=>diseaseReports[name].protect).sort());
});
test('carried-forward files from before a rule are masked; masked ones stay the same',()=>{
 const raw={'st5_old|2570':{units:{'06116':[20,900],'06117':[3,800],'06118':[30,700]},own:[53,2400],fetched_at:'x'},'f3|2570':{units:{'06116':[9,30,'<5',null]},own:[null,30,null,7]}};
 const out=protectAgain(raw);
 assert.deepEqual(out['st5_old|2570'],{units:{'06116':[null,900],'06117':['<5',800],'06118':[30,700]},own:[53,2400],fetched_at:'x'});
 assert.equal(out['f3|2570'],raw['f3|2570']);assert.deepEqual(protectAgain(out),out);
});
test('the HDC answer is read page by page and never stored in the browser',async t=>{
 const page=n=>Array.from({length:n},()=>({result:1})),asked=[];
 const before=globalThis.localStorage;
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem(){throw new Error('stored');}}});
 t.after(()=>Object.defineProperty(globalThis,'localStorage',{configurable:true,value:before}));
 t.mock.method(globalThis,'fetch',async(url,{body})=>{const {offset}=JSON.parse(body);asked.push(offset);return Response.json({total:10002,data:page(offset?2:10000)});});
 assert.equal((await fetchOriginal('s_x',2570)).length,10002);assert.deepEqual(asked,[0,10000]);
});
test('the report page offers the numbers only where something is hidden',()=>{
 const view=(data,original)=>renderHdcReports({reports:[{table:'s_x',title:'X'}],datasets:{'s_x|2570':data},year:2570,facility:'all',facilities:[],selected:'s_x',panel:(t,b)=>t+b,table:(h,r)=>JSON.stringify(r),original});
 const hidden={masked:true,rows:[{hospcode:'06116',result:'<5'}]},plain={masked:true,rows:[{hospcode:'06116',result:30}]};
 assert.match(view(hidden,{}),/original-login/);assert.doesNotMatch(view(plain,{}),/original-|ความเป็นส่วนตัว/);
 const shown=view({original:true,masked:false,rows:[{hospcode:'06116',result:3}]},{allowed:true,on:true});
 assert.match(shown,/"3"/);assert.match(shown,/original-hide/);assert.doesNotMatch(shown,/จำนวน 1–4 คนรายหน่วยแสดง/);
 assert.equal(hidesNumbers('s_mental_group',plain),true);assert.equal(hidesNumbers('s_x',undefined),false);
});
