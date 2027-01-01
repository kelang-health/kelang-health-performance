import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {hideWhatDiseaseHides,maskMental,mentalCategory} from '../src/utils/mental-privacy.js';
import {renderHdcReports} from '../src/views/hdc-reports.js';

// All numbers here are made up; this repository is public.
const catalog=JSON.parse(fs.readFileSync(new URL('../src/config/hdc-reports.json',import.meta.url)));
const mask=(table,rows,extra={})=>maskMental({[table+'|2570']:{rows,...extra}},catalog)[table+'|2570'];
const unit=(hospcode,values)=>({id:'r',hospcode,areacode:'52010101',b_year:'2570',...values});
const range=(from,to)=>Array.from({length:to-from+1},(_,i)=>from+i);
const small=v=>v>=1&&v<=4;

// Someone who knows every rule lists all inputs that give the same published row. Each hidden number must keep two or more values.
function cannotBeWorkedOut(inputs,publish,limit){
 const fields=Object.keys(inputs[0]),seen=new Map(),published=publish(inputs);
 inputs.forEach((input,i)=>{
  const key=JSON.stringify(fields.map(f=>published[i][f]));
  if(!seen.has(key))seen.set(key,{example:input,row:published[i],values:fields.map(()=>new Set())});
  fields.forEach((f,j)=>seen.get(key).values[j].add(input[f]));
 });
 for(const {example,row,values} of seen.values()){
  if(fields.some(f=>example[f]>limit))continue;
  fields.forEach((f,j)=>{if(typeof row[f]!=='number')assert.ok(values[j].size>1,`${f} in ${JSON.stringify(example)} → ${JSON.stringify(row)}`);});
 }
}
const rowsOf=table=>inputs=>mask(table,inputs.map(x=>unit('06116',x))).rows;

test('patients and results of 1–4 are hidden, zero and large numbers stay, screening bases stay',()=>{
 assert.deepEqual(mask('s_mental_f3x_w',[unit('06116',{result1:9,result2:'3',result3:2,result4:7})]).rows[0],unit('06116',{result1:9,result2:'<5',result3:'<5',result4:null}));
 assert.deepEqual(mask('s_2q_anc',[unit('06116',{target:3,result:0}),unit('06117',{target:1,result:1}),unit('06118',{target:30,result:2})]).rows.map(r=>[r.target,r.result]),[[3,0],['<5','<5'],[30,'<5']]);
 assert.deepEqual(mask('s_2q_adl',[unit('06116',{target:900,result:800,target_1:700,target_2:3,target_3:1})]).rows[0],unit('06116',{target:900,result:800,target_1:700,target_2:3,target_3:1}));
 assert.equal(mask('s_9q_chronic',[unit('06116',{target_all:900,result_all:0,target:4})]).rows[0].target,'<5');
 // A missing value stays missing.
 assert.deepEqual(Object.keys(mask('s_f20visit6m',[unit('06116',{result:3})]).rows[0]),['id','hospcode','areacode','b_year','result']);
});
test('a new field or a new mental-health report is hidden by default; other reports are untouched',()=>{
 assert.equal(mask('s_2q_anc',[unit('06116',{target:30,result:9,result_new:2})]).rows[0].result_new,'<5');
 const data={'s_new|2570':{rows:[unit('06116',{result:3})]},'s_epi5|2570':{rows:[unit('06116',{result:3})]}};
 const out=maskMental(data,[{table:'s_new',category:mentalCategory},{table:'s_epi5',category:'วัคซีนเด็ก'}]);
 assert.equal(out['s_new|2570'].rows[0].result,'<5');
 assert.equal(out['s_epi5|2570'],data['s_epi5|2570']);
});
test('no hidden number can be worked out from the same row, even by someone who knows the rules',()=>{
 const pairs=range(0,24).flatMap(target=>range(0,target).map(result=>({target,result})));
 cannotBeWorkedOut(pairs,rowsOf('s_f20visit6mr'),14);
 cannotBeWorkedOut(pairs,rowsOf('s_2q_anc'),14);
 cannotBeWorkedOut(pairs.map(p=>({target1:p.target,result1:p.result})),rowsOf('s_harm9'),14);
 cannotBeWorkedOut(pairs.map(p=>({total:p.target,target:p.result})),rowsOf('s_f20_5y'),14);
 cannotBeWorkedOut(pairs.flatMap(p=>range(p.target,24).map(total=>({total,...p}))),rowsOf('s_f20visit6m'),14);
 cannotBeWorkedOut(range(0,24).flatMap(people=>people?range(people,24).map(visits=>({result3:people,result4:visits})):[{result3:0,result4:0}]),rowsOf('s_mental_f20_w'),14);
});
test('a diagnosis group does not give away its subgroups, and insurance columns are not published',()=>{
 const group=(groupcode,total,v_total)=>unit('06116',{groupcode,total,v_total,ucs:total,sss:0,v_ucs:v_total});
 const family=(parent,parts)=>inputs=>inputs.map(x=>{
  const rows=mask('s_mental_group',[group(parent,x.all,x.allVisits),...parts.filter((p,i)=>x['p'+i]).map(p=>group(p,x['p'+parts.indexOf(p)],x['v'+parts.indexOf(p)]))]).rows;
  const find=code=>rows.find(r=>r.groupcode===code);
  return {all:find(parent).total,allVisits:find(parent).v_total,...Object.fromEntries(parts.flatMap((p,i)=>[['p'+i,find(p)?find(p).total:0],['v'+i,find(p)?find(p).v_total:0]]))};
 });
 const visits=(people,most)=>people?range(people,people+most):[0];
 // 4.1 and 4.2 together make up 4.0, in people and in visits.
 cannotBeWorkedOut(range(0,16).flatMap(p0=>range(0,16).flatMap(p1=>visits(p0,4).flatMap(v0=>visits(p1,4).map(v1=>({all:p0+p1,allVisits:v0+v1,p0,v0,p1,v1}))))),family('4.0',['4.1','4.2']),16);
 // 3.1 is only part of 3.0.
 cannotBeWorkedOut(range(0,20).flatMap(p0=>range(0,20).flatMap(rest=>visits(p0,3).flatMap(v0=>visits(rest,3).map(v=>({all:p0+rest,allVisits:v0+v,p0,v0}))))),family('3.0',['3.1']),14);
 const row=mask('s_mental_group',[group('5.0',12,30)]).rows[0];
 assert.deepEqual([row.total,row.v_total,'ucs' in row,'sss' in row,'v_ucs' in row],[12,30,false,false,false]);
 // The F3 report counts the patients of 4.2 as well.
 const both=maskMental({'s_mental_group|2570':{rows:[group('4.0',10,20)]},'s_mental_f3x_w|2570':{rows:[unit('06116',{result3:8,result4:15})]}},catalog);
 assert.equal(both['s_mental_group|2570'].rows[0].total,null);
});
test('a file masked earlier is carried forward unchanged, an older unmasked one is masked',()=>{
 const raw={rows:[unit('06116',{result1:0,result2:12,result3:3,result4:9})],fetched_at:'2026-12-01T00:00:00Z',stale:true};
 const once=maskMental({'s_mental_f90_w|2569':raw},catalog);
 assert.equal(once['s_mental_f90_w|2569'].masked,true);assert.equal(once['s_mental_f90_w|2569'].fetched_at,raw.fetched_at);
 assert.deepEqual(maskMental(once,catalog),once);
 assert.equal(raw.rows[0].result3,3);
});
test('numbers hidden on the disease page because of its totals are hidden here too',()=>{
 const disease={'f20_visit|2570':{units:{'06116':['<5','<5'],'06117':[null,null],'06118':[20,30]}}};
 const masked=maskMental({'s_f20visit6m|2570':{rows:[unit('06116',{total:3,target:3,result:2}),unit('06117',{total:12,target:12,result:12}),unit('06118',{total:30,target:30,result:20})]}},catalog);
 const out=hideWhatDiseaseHides(masked,disease);
 assert.deepEqual(out['s_f20visit6m|2570'].rows.map(r=>[r.total,r.target,r.result]),[['<5','<5','<5'],[null,null,null],[30,30,20]]);
 assert.deepEqual(hideWhatDiseaseHides(out,disease),out);
});
test('the report page shows "<5" and "ไม่แสดง", not zero or missing',()=>{
 const data=mask('s_mental_f3x_w',[unit('06116',{result1:0,result3:2,result4:7})],{fetched_at:new Date().toISOString()});
 const html=renderHdcReports({reports:catalog,datasets:{'s_mental_f3x_w|2570':data},year:2570,facility:'all',facilities:[{facility_code:'06116',short_name:'หน่วยหนึ่ง'}],selected:'s_mental_f3x_w',panel:(t,b)=>t+b,table:(h,rows)=>JSON.stringify(rows)});
 assert.match(html,/"52010101","0","&lt;5","ไม่แสดง"\]/);assert.match(html,/เพื่อความเป็นส่วนตัว/);
});
test('the committed file holds no count of 1–4 in a sensitive field',()=>{
 const published=JSON.parse(fs.readFileSync(new URL('../data/hdc-reports.json',import.meta.url))).datasets;
 const mental=new Set(catalog.filter(r=>r.category===mentalCategory).map(r=>r.table));
 const bases={s_st5_adl:['target','target_1','target_2','target_3'],s_2q_adl:['target','target_1','target_2','target_3'],s_st5_anc:['target'],s_2q_anc:['target'],s_st5_chronic:['target'],s_alcohol:['target'],s_8q_chronic:['target_all'],s_9q_chronic:['target_all']};
 const skip=new Set(['id','hospcode','areacode','date_com','yymm','b_year','groupcode']);
 let checked=0;
 for(const [key,data] of Object.entries(published)){
  const table=key.split('|')[0];
  if(!mental.has(table))continue;
  assert.equal(data.masked,true,key);
  for(const row of data.rows)for(const [f,v] of Object.entries(row))if(!skip.has(f)&&!bases[table]?.includes(f)){checked++;assert.ok(!small(Number(v??0)),key+' '+f);}
 }
 assert.ok(checked>0);
});
