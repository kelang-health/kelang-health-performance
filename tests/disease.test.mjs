import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {diseaseReports,measure,neededForProvince,nextSteps,protect,summarizeDisease,topicOf,yearJump} from '../src/utils/disease.js';
import {diseaseView,reportUrl} from '../src/views/disease.js';
import {syncDisease} from '../scripts/sync-disease.mjs';
import {filterHash} from '../src/utils/filter-state.js';

const codes=['06116','06117','06118','06119','06120','06121','06122'];
const units=codes.map(c=>({facility_code:c,short_name:'หน่วย'+c,active:true,area_unit:true}));
const base=(name,hospcode,areacode,extra)=>({id:diseaseReports[name].report_id,b_year:'2570',hospcode,areacode,date_com:'202612302305',...extra});
const screen=(code,area,result,target,extra={})=>base('ckd_screen',code,area,{result,target,...extra});
const summary=(rows,name)=>summarizeDisease(rows,name,2570,codes);
// Acceptance numbers: HDC FY2570 processed 30–31 Dec 2569. The two last rows complete the district and the province.
// Splits that could point to 1–4 people (stages, abnormal results, ages) are made up; this repository is public.
const expected=JSON.parse(fs.readFileSync(new URL('./fixtures/disease-2570.json',import.meta.url)));
const fixture=name=>summary(expected[name].rows.map(([code,area,extra])=>base(name,code,area,extra)),name);

test('villages add up to units, district and province; 0 stays 0 and a missing unit stays missing',()=>{
 const s=summary([screen('06116','52010501',3,5),screen('06116','52010502',1,5),screen('06117','52010601',0,9),screen('99999','52020101',2,10),screen('06118','52010701',null,null)],'ckd_screen');
 assert.deepEqual(s.units,{'06116':[4,10],'06117':[0,9]});
 assert.deepEqual([s.own,s.district,s.province],[[4,19],[4,19],[6,29]]);
 assert.equal(s.units['06118'],undefined);
});
test('wrong report code, wrong year, duplicates, missing values and empty answers are rejected',()=>{
 const good=screen('06116','52010501',3,5);
 for(const rows of [[{...good,id:'x'}],[{...good,b_year:'2569'}],[good,good],[{...good,target:null}],[{...good,target:undefined,result:undefined}],[{...good,result:-1}],[]])assert.throws(()=>summary(rows,'ckd_screen'));
});
test('a village with a population but no case row counts as no case; other gaps are still errors',()=>{
 const none=Object.fromEntries([1,2,3,4,5].flatMap(i=>[['result_group'+i,null],['pop_group'+i,10]]));
 assert.equal(summary([base('stroke','06116','52010501',none)],'stroke').units['06116'][5],0);
 assert.throws(()=>summary([base('stroke','06116','52010501',{...none,result_group1:0})],'stroke'));
});
test('acceptance numbers match for every indicator, unit, district and province',()=>{
 for(const [name,x] of Object.entries(expected)){
  const s=fixture(name);
  for(const [a,b,unitPairs,own,district,province] of x.check){
   codes.forEach((c,i)=>assert.deepEqual([s.units[c][a],s.units[c][b]],unitPairs[i],name+' '+c));
   assert.deepEqual([[s.own[a],s.own[b]],[s.district[a],s.district[b]],[s.province[a],s.province[b]]],[own,district,province],name);
  }
 }
 const stage=fixture('ckd_stage');
 assert.deepEqual(stage.own,[13,35,133,55,11,247]);assert.deepEqual(stage.district.slice(0,5),[56,126,466,156,33]);
});
test('numbers from 1 to 4 are hidden and cannot be worked out from the totals',()=>{
 const one=protect({a:[1],b:[9],c:[20]},[30],{small:[0]});
 assert.deepEqual(one.units,{a:['<5'],b:[null],c:[20]});assert.deepEqual(one.own,[30]);
 assert.deepEqual(protect({a:[4],b:[0]},[4],{small:[0]}),{units:{a:['<5'],b:[0]},own:['<5']});
 // 1+1 with a visible total of 2 below five is hidden as a whole; 4+4=8 would give both away.
 assert.equal(protect({a:[4],b:[4],c:[9]},[17],{small:[0]}).units.c[0],null);
 // Difference between base and result is also a group of people.
 assert.equal(protect({a:[5,7],b:[30,60],c:[40,90]},[75,157],{small:[0,1],pairs:[[0,1]]}).units.a[0],null);
 assert.deepEqual(protect({a:[9,9,3,8]},[9,9,3,8],{small:[2],follows:[[2,3]]},[0,2]).units.a,[9,9,'<5',null]);
 assert.deepEqual(protect({},null,{small:[0]}),{units:{},own:null});
 // Brute force: for every column, each hidden "<5" still has at least two possible values.
 const stage=fixture('ckd_stage'),real=expected.ckd_stage.raw;
 for(let i=0;i<5;i++){
  const hidden=codes.filter(c=>typeof stage.units[c][i]!=='number');
  const rest=stage.own[i]-codes.filter(c=>!hidden.includes(c)).reduce((t,c)=>t+stage.units[c][i],0);
  const solutions=c=>{const seen=new Set();const walk=(left,sum,mine)=>{if(!left.length){if(sum===rest)seen.add(mine);return;}const [h,...more]=left;const range=stage.units[h][i]==='<5'?[1,2,3,4]:Array.from({length:Math.max(0,rest-4)},(_,k)=>k+5);for(const v of range)if(sum+v<=rest)walk(more,sum+v,h===c?v:mine);};walk(hidden,0,null);return seen.size;};
  for(const c of hidden)assert.ok(solutions(c)>1,'stage '+(i+1)+' '+c);
  for(const c of codes)if(real[c][i]>0&&real[c][i]<5)assert.equal(stage.units[c][i],'<5');
 }
});
test('row and column totals read together do not give a hidden number away',()=>{
 // Column by column this looks safe, but a: 9-7=2 follows from its own row unless more is hidden.
 const s=protect({a:[2,7,9],b:[3,20,23],c:[9,8,17]},[14,35,49],{small:[0,1,2],grid:[0,1],total:2});
 assert.equal(s.units.a[0],'<5');
 const visible=c=>s.units[c].filter(v=>typeof v==='number').length;
 assert.ok(visible('a')<2);assert.ok(visible('b')<2);
});
test('stroke patients by age are published only for all units together',()=>{
 const s=fixture('stroke');
 for(const t of Object.values(s.units))assert.deepEqual(t.slice(0,5),[null,null,null,null,null]);
 assert.equal(typeof s.own[4],'number');
});
test('people treated at several hospitals are never added across units',()=>{
 const row=(c,a)=>base('f20',c,a,{result1:20,result2:10,result3:8,result4:30});
 const s=summary([row('06116','52010501'),row('06117','52010601')],'f20');
 assert.deepEqual(s.own,[null,20,null,60]);assert.equal(s.province[0],null);
});
test('zero base gives no rate, small bases are flagged and the shortfall uses exact counts',()=>{
 const pair={a:0,b:1};
 assert.equal(measure([0,0],pair).rate,null);assert.equal(measure(undefined,pair).a,undefined);
 assert.equal(measure([5,19],pair).small,true);assert.equal(measure([5,20],pair).small,false);
 assert.equal(measure(['<5',30],pair).rate,null);
 const province=measure([50,100],pair);
 assert.equal(neededForProvince(measure([10,41],pair),province),11);assert.equal(neededForProvince(measure([30,40],pair),province),0);
 assert.equal(neededForProvince(measure([null,40],pair),province),null);
});
test('neighbouring years more than twice apart raise a warning',()=>{
 const data={'ckd_stage|2569':{own:[0,0,0,0,0,1177]},'ckd_stage|2570':{own:[0,0,0,0,0,247]},'ckd_stage|2568':{own:[0,0,0,0,0,1200]}},own=s=>s?.own;
 assert.deepEqual(yearJump(data,'ckd_stage',5,2570,own),[[2569,1177],[2570,247]]);
 assert.equal(yearJump({...data,'ckd_stage|2570':{own:[0,0,0,0,0,900]}},'ckd_stage',5,2569,own),null);
});
test('the page explains gaps, hides nothing silently and never prints broken values',()=>{
 const data=Object.fromEntries(Object.keys(expected).map(k=>[k+'|2570',fixture(k)]));
 const show=(topic,selected=units,extra={})=>diseaseView({data,topic,units:selected,allUnits:units,year:2570,ownLabel:'รวม 7 หน่วย',inProgress:true,...extra}).map(p=>p.join(' ')).join('\n');
 for(const topic of ['kidney','stroke','mental'])for(const selected of [units,[units[0]],[units[4]]])assert.doesNotMatch(show(topic,selected),/NaN|undefined|Infinity|\[object/);
 const kidney=show('kidney');
 assert.match(kidney,/30\.6%/);assert.match(kidney,/ไม่มีรายงานระดับหน่วย|ไม่มีข้อมูล/);assert.match(kidney,/&lt;5/);assert.ok(kidney.includes(reportUrl('ckd_screen')));
 assert.match(show('stroke'),/ฐานต่ำกว่า 20 คน/);assert.match(show('stroke'),/การเลิกบุหรี่ยังประเมินไม่ได้/);
 assert.doesNotMatch(show('mental'),/8Q/);
 const steps=nextSteps({data,topic:'kidney',units,year:2570});
 assert.match(steps[0],/หน่วย06121ได้ 16\.1% \(188\/1,169\) จังหวัดได้ 29\.8% ต้องทำเพิ่ม 161 คน/);
 assert.ok(nextSteps({data,topic:'mental',units,year:2570}).some(s=>/^ควรตรวจสอบการลงรหัส 2Q.*6 คน/.test(s)));
 assert.doesNotMatch(show('kidney',units,{shown:t=>t!=='s_kpi_ckd_screen'}),/30\.6%/);
 assert.match(diseaseView({data:{},topic:'stroke',units,allUnits:units,year:2570,ownLabel:'x'})[0][1],/ยังไม่มีข้อมูล/);
});
test('the chosen disease is kept in the link',()=>{
 assert.equal(filterHash({route:'disease',diseaseTopic:'stroke',year:2570,facility:'all',period:'all'}),'#disease?disease=stroke&year=2570&facility=all');
 assert.equal(topicOf('x'),'kidney');assert.equal(topicOf('mental'),'mental');
});
test('sync stops at the first rate limit, keeps earlier data and writes no small mental-health number',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'disease-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'d.json'),old={units:{'06116':[1,2]},fetched_at:'2026-01-01T00:00:00Z',error:null};
 fs.writeFileSync(file,JSON.stringify({'ckd_screen|2570':old,'ckd_found|2570':old}));
 const calls=[];
 const limited=await syncDisease(units,[2570],{delay:0,file,prior:async()=>({}),fetcher:async table=>{calls.push(table);
  if(table==='s_kpi_ckd_incidence')throw Object.assign(new Error('limit'),{status:429});
  if(table==='s_kpi_ckd_screen')throw new Error('broken');
  return expected.ckd_stage.rows.map(([c,a,x])=>base('ckd_stage',c,a,x));}});
 assert.equal(limited,true);assert.deepEqual(calls,['s_ckd_stage_typearea','s_kpi_ckd_screen','s_kpi_ckd_incidence']);
 const saved=JSON.parse(fs.readFileSync(file));
 assert.equal(saved['ckd_screen|2570'].error,'broken');assert.deepEqual(saved['ckd_screen|2570'].units,old.units);assert.deepEqual(saved['ckd_found|2570'],old);
 const published=JSON.parse(fs.readFileSync(new URL('../data/disease.json',import.meta.url)));
 for(const [key,s] of Object.entries(published)){
  const small=diseaseReports[key.split('|')[0]].protect?.small??[];
  for(const tuple of [...Object.values(s.units),s.own??[]])for(const i of small)assert.ok(!(tuple[i]>=1&&tuple[i]<=4),key);
 }
});
