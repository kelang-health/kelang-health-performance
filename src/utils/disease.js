import {normalizeCode,sourceDate} from './core.js';
import {count} from './ncd-cycle.js?v=1.192';
import {districtCode} from './cancer.js?v=1.190';

const five=prefix=>[1,2,3,4,5].map(i=>prefix+i);
const each=fields=>fields.map(f=>[f]);
const caseFields=five('result_group');
const byAge={cases:caseFields,fields:[...each(caseFields),caseFields,...each(five('pop_group')),five('pop_group')],totalOnly:[0,1,2,3,4]};

// fields: every inner list is summed into one number of the stored tuple.
// protect: which numbers may point to a person when they are 1–4 in one unit (this site is public).
//   small  numbers replaced by "<5"          grid  numbers that add up to the number at `total`
//   pairs  [done, base]; the difference is also a group of people        follows  [number, number that would reveal it]
// noSum: people counted once per hospital, so adding hospitals would count one person twice.
// totalOnly: published for all units together, never per unit (patients by age are too few in one unit).
// Exacerbations: result counts hospital visits and target counts people; result1/target1 repeat them by treating hospital, so they are not used.
// cases: HDC joins cases to population, so a village without any case has a population and empty case columns.
export const diseaseReports={
 ckd_stage:{table:'s_ckd_stage_typearea',report_id:'5d523ced4c9569123109fa6f4071d35f',fields:[...each(five('stage')),five('stage')],protect:{small:[0,1,2,3,4,5],grid:[0,1,2,3,4],total:5}},
 ckd_screen:{table:'s_kpi_ckd_screen',report_id:'0f6df79c2f8887f50d7879b5fe91c080',fields:each(['result','target'])},
 ckd_found:{table:'s_kpi_ckd_incidence',report_id:'dbec55e36330055a8cf0b6d05c2c354a',fields:each(['result','target'])},
 ckd_drug:{table:'s_kpi_ckd_acei_arb',report_id:'7606d7f8e30d0fffcf0c2c3cffe2cd2b',fields:each(['result','target'])},
 ckd_egfr:{table:'s_kpi_ckd_egfr',report_id:'d843f25a088253c22344d771113cf409',fields:each(['result','target'])},
 stroke:{table:'s_stroke_pop_age',report_id:'3092c3c3250ae67155f7e134680c4152',...byAge},
 copd:{table:'s_copd_pop_age',report_id:'33b1c30a4652927ac32fee24e8906170',...byAge},
 copd_ex:{table:'s_copd60',report_id:'2ad3fe5a63502901dfb2a8fc231c27dc',fields:each(['result','target']),protect:{small:[0,1]}},
 heart:{table:'s_coronary_pop_age',report_id:'14f43de323e8ba70da1cb724cf64a98c',...byAge},
 stroke_ldl:{table:'s_i6069_ldl',report_id:'83681a38319f87e4ab83f01fab773a34',fields:each(['result','target','total'])},
 stroke_smoke:{table:'s_i6069_ciga',report_id:'289a2c49412aaf272e0ed8efd6415c30',fields:each(['target','total'])},
 q2_old:{table:'s_2q_adl',report_id:'8f104b5d2848b8a05a487205f0287991',fields:each(['result','target','1B0281']),protect:{small:[2]}},
 q2_chronic:{table:'s_2q_chronic',report_id:'234d24523894e656f33260494dddd968',fields:[['1519_1B130','1519_1B131','2059_1B130','2059_1B131','60_1B0280','60_1B0281'],['target'],['1519_1B130','1519_1B131','2059_1B130','2059_1B131'],['1519_1B131','2059_1B131','60_1B0281']],protect:{small:[3]}},
 q9_old:{table:'s_9q_adl',report_id:'1cabe82729905e268bb97fed7cb117dd',fields:each(['result','target']),protect:{small:[0,1],pairs:[[0,1]]}},
 st5_old:{table:'s_st5_adl',report_id:'7bd56fb9f20abea2eb72dfca24155e6a',fields:each(['result','target']),protect:{small:[0]}},
 f20:{table:'s_mental_f20_w',report_id:'31ad3425df7840afe354735d7d2ba957',fields:each(['result1','result2','result3','result4']),noSum:[0,2],protect:{small:[0,1,2,3],follows:[[2,3]]}},
 f3:{table:'s_mental_f3x_w',report_id:'61a59cc4548076dfa9efdc0ecb86f91b',fields:each(['result1','result2','result3','result4']),noSum:[0,2],protect:{small:[0,1,2,3],follows:[[2,3]]}},
 f20_visit:{table:'s_f20visit6m',report_id:'e8e6d6e5a088228680d4be573d712de0',fields:each(['result','target']),protect:{small:[0,1],pairs:[[0,1]]}}
};

const add=(a,b)=>a?a.map((v,i)=>v+b[i]):b;
const few=v=>v>=1&&v<=4;
export const FEW='<5';

// Can a reader who knows the total still not work out any hidden number?
// few: hidden numbers shown as "<5" (1–4). other: numbers hidden to protect them (5 or more).
function safe(total,fewCount,other){
 if(!fewCount&&!other)return true;
 if(!fewCount)return other>1&&total-5*other>=1;
 if(other)return total-(fewCount-1)-5*other>=2;
 return Math.min(4,total-(fewCount-1))>Math.max(1,total-4*(fewCount-1));
}
// Rows and columns read together can still pin down a hidden number. Returns the first one that has a single possible value.
// ranges: [low, high] per hidden number; sums: [positions, total] per line whose total is published.
function pinned(ranges,sums){
 const narrow=box=>{
  for(let changed=true;changed;){
   changed=false;
   for(const [at,total] of sums)for(const j of at){
    let low=total,high=total;
    for(const k of at)if(k!==j){low-=box[k][1];high-=box[k][0];}
    if(low>box[j][0]){box[j][0]=low;changed=true;}
    if(high<box[j][1]){box[j][1]=high;changed=true;}
    if(box[j][0]>box[j][1])return null;
   }
  }
  return box;
 };
 const fix=(box,j,v)=>box.map((r,k)=>k===j?[v,v]:[...r]);
 const possible=start=>{
  const box=narrow(start);
  if(!box)return false;
  const open=box.map((r,j)=>[r[1]-r[0],j]).filter(([w])=>w>0).sort((a,b)=>a[0]-b[0])[0];
  if(!open)return true;
  const [low,high]=box[open[1]];
  for(let v=low;v<=high;v++)if(possible(fix(box,open[1],v)))return true;
  return false;
 };
 const box=narrow(ranges.map(r=>[...r]));
 return box?box.findIndex((r,j)=>{let found=0;for(let v=r[0];v<=r[1]&&found<2;v++)if(possible(fix(box,j,v)))found++;return found<2;}):-1;
}
// Returns published copies: a number, "<5", or null (withheld because it would reveal another number).
export function protect(units,own,{small=[],grid=[],total,pairs=[],follows=[]}={},noSum=[]){
 const out=Object.fromEntries(Object.entries(units).map(([c,t])=>[c,[...t]]));
 const sum=own&&own.map((v,i)=>noSum.includes(i)?null:v);
 for(const [c,t] of Object.entries(units)){
  for(const i of small)if(few(t[i]))out[c][i]=FEW;
  for(const [a,b] of pairs)if(t[a]>4&&few(t[b]-t[a]))out[c][a]=null;
  for(const [a,b] of follows)if(out[c][a]===FEW&&t[b]>0)out[c][b]=null;
 }
 for(const i of small)if(sum&&few(sum[i]))sum[i]=FEW;
 if(!own)return {units:out,own};
 const codes=Object.keys(units);
 const lines=[
  ...small.filter(i=>!noSum.includes(i)).map(i=>({cells:codes.map(c=>[c,i]),read:()=>sum[i],hide:()=>{sum[i]=null;}})),
  ...(grid.length?codes.map(c=>({cells:grid.map(i=>[c,i]),read:()=>out[c][total],hide:()=>{out[c][total]=null;}})):[])
 ];
 for(let changed=true;changed;){
  changed=false;
  for(const line of lines){
   if(typeof line.read()!=='number')continue;
   const hidden=line.cells.filter(([c,i])=>typeof out[c][i]!=='number');
   const fewCount=hidden.filter(([c,i])=>out[c][i]===FEW).length;
   if(safe(hidden.reduce((s,[c,i])=>s+units[c][i],0),fewCount,hidden.length-fewCount))continue;
   const next=line.cells.filter(([c,i])=>typeof out[c][i]==='number'&&out[c][i]>4).sort((a,b)=>units[a[0]][a[1]]-units[b[0]][b[1]])[0];
   if(next)out[next[0]][next[1]]=null;else line.hide();
   changed=true;
  }
  if(changed||!grid.length)continue;
  const cells=codes.flatMap(c=>grid.filter(i=>typeof out[c][i]!=='number').map(i=>[c,i]));
  const open=lines.map(line=>({line,value:line.read()})).filter(x=>typeof x.value==='number').map(({line})=>line);
  const position=([c,i])=>cells.findIndex(x=>x[0]===c&&x[1]===i);
  const sums=open.map(line=>{const at=line.cells.map(position).filter(j=>j>=0);return [at,at.reduce((t,j)=>t+units[cells[j][0]][cells[j][1]],0)];}).filter(([at])=>at.length);
  const most=Math.max(0,...sums.map(([,t])=>t));
  const j=pinned(cells.map(([c,i])=>out[c][i]===FEW?[1,4]:[5,Math.max(5,most)]),sums);
  if(j<0)continue;
  const near=open.filter(line=>line.cells.some(x=>position(x)===j));
  const next=near.flatMap(line=>line.cells).filter(([c,i])=>typeof out[c][i]==='number'&&out[c][i]>4).sort((a,b)=>units[a[0]][a[1]]-units[b[0]][b[1]])[0];
  if(next)out[next[0]][next[1]]=null;else if(near[0])near[0].hide();else continue;
  changed=true;
 }
 return {units:out,own:sum};
}

// A carried-forward file may be older than a rule above. Reports that were already masked hold no number of 1–4 here.
export function protectAgain(data){
 return Object.fromEntries(Object.entries(data).map(([key,s])=>{
  const spec=diseaseReports[key.split('|')[0]],small=spec?.protect?.small??[];
  const open=s.units&&[...Object.values(s.units),s.own??[]].some(t=>small.some(i=>few(t[i])));
  return [key,open?{...s,...protect(s.units,s.own,spec.protect,spec.noSum)}:s];
 }));
}

// original: real numbers for signed-in staff. Never use it for a published file.
export function summarizeDisease(rows,name,year,codes,original=false){
 const spec=diseaseReports[name],seen=new Set(),units={};
 let district=null,province=null,own=null;
 for(const row of rows){
  // HDC has served one report's rows under another report's code, so every row is checked.
  if(row.id!==spec.report_id||Number(row.b_year)!==Number(year))throw new Error('รหัสรายงานหรือปีข้อมูลไม่ตรงกัน');
  const code=normalizeCode(row.hospcode),area=String(row.areacode),key=code+'|'+area;
  if(seen.has(key))throw new Error('HDC มีแถวซ้ำ');
  seen.add(key);
  if(spec.fields.flat().every(f=>row[f]===null))continue;
  const noCase=spec.cases?.every(f=>row[f]===null);
  const tuple=spec.fields.map(list=>list.reduce((s,f)=>s+(noCase&&spec.cases.includes(f)?0:count(row[f])),0));
  province=add(province,tuple);
  if(area.startsWith(districtCode))district=add(district,tuple);
  if(codes.includes(code)){units[code]=add(units[code],tuple);own=add(own,tuple);}
 }
 if(!province)throw new Error('HDC ส่งข้อมูลว่าง');
 const wide=t=>t&&t.map((v,i)=>spec.noSum?.includes(i)?null:v);
 for(const t of Object.values(units))for(const i of spec.totalOnly??[])t[i]=null;
 return {...protect(units,own,original?{}:spec.protect,spec.noSum),district:wide(district),province:wide(province),source_date:sourceDate(rows)};
}

// watch: patients on the register, where neither a high nor a low rate is a result of work. times: a counts visits, b counts people.
// a/b: positions in the stored tuple. work: more is better, so the number still to do can be counted.
export const topics={
 kidney:{label:'โรคไตเรื้อรัง',indicators:[
  {key:'ckd_screen',report:'ckd_screen',a:0,b:1,label:'คัดกรองไตในผู้ป่วยเบาหวาน/ความดัน',work:true,goal:80,chart:true},
  {key:'ckd_found',report:'ckd_found',a:0,b:1,label:'คัดกรองแล้วพบผลไตผิดปกติ',note:'ผลที่พบ ไม่ใช่ผลงาน'},
  {key:'ckd_drug',report:'ckd_drug',a:0,b:1,label:'ผู้ป่วยไตระยะ 1–4 ได้ยา ACEi/ARB',goal:60,wide:true},
  {key:'ckd_egfr',report:'ckd_egfr',a:0,b:1,label:'ค่าไต (eGFR) ลดน้อยกว่า 5 ต่อปี',goal:66,wide:true}]},
 stroke:{label:'โรคหลอดเลือดสมอง',indicators:[
  {key:'stroke_rate',report:'stroke',a:5,b:11,label:'ผู้ป่วยหลอดเลือดสมองสะสม',per:1000,note:'อัตราป่วย ไม่ใช่ผลงาน',chart:true},
  {key:'ldl_test',report:'stroke_ldl',a:1,b:2,label:'สมองขาดเลือด (I63) ได้ตรวจ LDL',work:true,chart:true},
  {key:'ldl_ok',report:'stroke_ldl',a:0,b:1,label:'ผู้ที่ตรวจแล้ว LDL ต่ำกว่า 100',work:true},
  {key:'smoke',report:'stroke_smoke',a:0,b:1,label:'พบว่าสูบบุหรี่ (ไตรมาส 1–2)',note:'การเลิกบุหรี่ยังประเมินไม่ได้'}]},
 mental:{label:'สุขภาพจิต',indicators:[
  {key:'q2_old',report:'q2_old',a:0,b:1,label:'ผู้สูงอายุได้คัดกรองซึมเศร้า (2Q)',work:true,chart:true},
  {key:'q2_found',report:'q2_old',a:2,b:0,label:'ผู้สูงอายุที่ผล 2Q ผิดปกติ',note:'ผลคัดกรอง ไม่ใช่การวินิจฉัย'},
  {key:'q9_old',report:'q9_old',a:0,b:1,label:'ผู้สูงอายุที่ 2Q ผิดปกติ ได้ประเมิน 9Q',work:true},
  {key:'q2_chronic',report:'q2_chronic',a:0,b:1,label:'ผู้ป่วยโรคเรื้อรังได้คัดกรองซึมเศร้า (2Q)',work:true,chart:true},
  {key:'st5_old',report:'st5_old',a:0,b:1,label:'ผู้สูงอายุได้คัดกรองความเครียด (ST-5)',work:true},
  {key:'f20_visit',report:'f20_visit',a:0,b:1,label:'ผู้ป่วยจิตเภทรักษาต่อเนื่องใน 6 เดือน',work:true,late:true}]},
 copd:{label:'โรคปอดอุดกั้นเรื้อรัง',indicators:[
  {key:'copd_rate',report:'copd',a:5,b:11,label:'ผู้ป่วยปอดอุดกั้นเรื้อรังสะสม',per:1000,note:'อัตราป่วย ไม่ใช่ผลงาน',chart:true,watch:'J44'},
  {key:'copd_ex',report:'copd_ex',a:0,b:1,label:'กำเริบจนต้องรักษาที่โรงพยาบาล (อายุ 40 ปีขึ้นไป)',note:'จำนวนครั้งต่อผู้ป่วยที่มารักษาในปีนี้ ยิ่งน้อยยิ่งดี',chart:true,times:true}]},
 heart:{label:'โรคหัวใจและหลอดเลือด',indicators:[
  {key:'heart_rate',report:'heart',a:5,b:11,label:'ผู้ป่วยโรคหัวใจและหลอดเลือดสะสม',per:1000,note:'อัตราป่วย ไม่ใช่ผลงาน',chart:true,watch:'I00–I09, I20–I28 และ I30–I52'}]}
};
// Reports on each tab with hidden numbers.
export const protectedReports={kidney:['ckd_stage'],stroke:[],copd:['copd_ex'],heart:[],mental:['q2_old','q9_old','q2_chronic','st5_old','f20','f3','f20_visit']};
export const topicOf=value=>Object.hasOwn(topics,value)?value:'kidney';
export const SMALL_BASE=20;

// {a,b,rate}. a/b are numbers, "<5", null (withheld) or undefined (no report). rate only when both can be shown.
export function measure(tuple,{a,b,per=100}){
 const x=tuple?.[a],y=tuple?.[b];
 return {a:x,b:y,rate:typeof x==='number'&&y>0?x*per/y:null,small:typeof y==='number'?y<SMALL_BASE:y!==undefined};
}
// People still needed to reach the provincial proportion; exact integers, no rounding of the percentage first.
export function neededForProvince(own,province){
 if(own?.rate===null||own?.rate===undefined||!(province?.b>0)||typeof province.a!=='number')return null;
 return Math.max(0,Math.ceil(province.a*own.b/province.b-1e-9)-own.a);
}

// Neighbouring years more than twice apart were counted differently or are not complete yet.
export function yearJump(data,report,index,year,pick){
 const found=[year-1,year,year+1].map(y=>[y,pick(data?.[report+'|'+y])?.[index]]).filter(([,v])=>typeof v==='number'&&v>0);
 const near=found.filter(([y,v])=>y===year||found.some(([z,w])=>z===year&&Math.max(v,w)>2*Math.min(v,w)));
 return near.length>1?near:null;
}

const n=v=>v.toLocaleString('th-TH');
const p=v=>v.toLocaleString('th-TH',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';
// Reports that hold no work result: what to check in the register, who to follow, and where flare-ups exceed the province.
function watchSteps({data,topic,units,year,shown}){
 const out=[],several=units.length>1,name=u=>u.short_name??u.facility_name,rate=v=>v.toLocaleString('th-TH',{minimumFractionDigits:1,maximumFractionDigits:1});
 for(const ind of topics[topic].indicators){
  const s=data?.[ind.report+'|'+year];
  if(!s||!shown(ind))continue;
  const province=measure(s.province,ind),district=measure(s.district??undefined,ind),found=units.map(u=>({u,m:measure(s.units[u.facility_code],ind)})).filter(x=>x.m.rate!==null&&!x.m.small);
  if(province.rate===null||!found.length&&!ind.times)continue;
  const say=({u,m})=>`${name(u)} ${rate(m.rate)} (${n(m.a)} คน)`;
  if(ind.watch){
   const low=found.filter(x=>x.m.rate*2<province.rate).sort((a,b)=>a.m.rate-b.m.rate),high=found.filter(x=>x.m.rate>province.rate*1.5).sort((a,b)=>b.m.rate-a.m.rate);
   if(low.length)out.push(`ควรตรวจสอบการลงรหัส ${ind.watch} และโครงสร้างอายุ: พบผู้ป่วยไม่ถึงครึ่งของอัตราจังหวัด (จังหวัด ${rate(province.rate)}${district.rate===null?'':` อำเภอ ${rate(district.rate)}`} ต่อพันคน) ${several?low.length+' หน่วย ':''}ได้แก่ ${low.map(say).join(', ')}`);
   if(high.length)out.push(`ควรตรวจสอบว่าเกิดจากประชากรสูงอายุหรือการลงรหัส: พบผู้ป่วยเกิน 1.5 เท่าของอัตราจังหวัด (${rate(province.rate)} ต่อพันคน) ได้แก่ ${high.map(say).join(', ')}`);
   const own=several?s.own:s.units[units[0].facility_code],most=[...found].sort((a,b)=>b.m.a-a.m.a)[0];
   if(typeof own?.[5]==='number'&&own[5]>0)out.push(`ติดตามผู้ป่วยในเขต ${n(own[5])} คน`+(several?` มากที่สุดที่${name(most.u)} ${n(most.m.a)} คน`+(typeof own[4]==='number'?` ผู้ป่วยอายุ 60 ปีขึ้นไปมี ${n(own[4])} คน (${p(own[4]*100/own[5])})`:''):''));
  }else if(ind.times){
   const side=x=>x&&(several?x.own:x.units[units[0].facility_code]),treated=side(s)?.[ind.b],known=side(data[topic+'|'+year])?.[5];
   if(treated>known)out.unshift(`ควรตรวจสอบทะเบียนผู้ป่วย: HDC พบผู้มารักษาด้วยโรคนี้ในปี ${year} ${n(treated)} คน มากกว่าผู้ป่วยสะสมที่นับได้ ${n(known)} คน`);
   const above=found.filter(x=>x.m.rate>province.rate).sort((a,b)=>b.m.rate-a.m.rate);
   if(above.length)out.push(`ทบทวนการดูแลผู้ป่วยที่กำเริบ: ${above.map(({u,m})=>`${name(u)} ${n(m.a)} ครั้ง ในผู้ป่วย ${n(m.b)} คน (${rate(m.rate)} ครั้งต่อ 100 คน)`).join(', ')} จังหวัด ${rate(province.rate)}`);
  }
 }
 return out.slice(0,4);
}
// Rules only. Each sentence repeats numbers that are on the page; an unproven cause starts with "ควรตรวจสอบ".
export function nextSteps({data,topic,units,year,inProgress,shown=()=>true}){
 if(topics[topic].indicators.some(i=>i.watch))return watchSteps({data,topic,units,year,shown});
 const steps=[],more=[],several=units.length>1,name=u=>u.short_name??u.facility_name;
 for(const ind of topics[topic].indicators){
  const s=data?.[ind.report+'|'+year];
  if(!ind.work||!s||!shown(ind)||ind.late&&inProgress)continue;
  const province=measure(s.province,ind);
  if(ind.key==='q9_old'){
   const m=measure(several?s.own:s.units[units[0].facility_code],ind);
   if(typeof m.a==='number'&&typeof m.b==='number'&&m.b-m.a>4)steps.push({people:m.b-m.a,text:`${ind.label} แล้ว ${n(m.a)} จาก ${n(m.b)} คน ยังไม่พบผลอีก ${n(m.b-m.a)} คน ควรตรวจสอบว่ายังไม่ได้ประเมินหรือยังไม่ได้บันทึก`});
   continue;
  }
  const gaps=units.map(u=>({u,m:measure(s.units[u.facility_code],ind)})).filter(x=>!x.m.small).map(x=>({...x,need:neededForProvince(x.m,province)})).filter(x=>x.need>0).sort((x,y)=>y.need-x.need);
  if(!gaps.length)continue;
  const total=gaps.reduce((t,x)=>t+x.need,0);
  gaps.forEach(({u,m,need},i)=>(i?more:steps).push({people:need,text:`${ind.label}: ${name(u)}ได้ ${p(m.rate)} (${n(m.a)}/${n(m.b)}) จังหวัดได้ ${p(province.rate)} ต้องทำเพิ่ม ${n(need)} คนจึงเท่าจังหวัด${!i&&gaps.length>1?` รวมทุกหน่วยที่ต่ำกว่าจังหวัด ${gaps.length} หน่วย ต้องเพิ่ม ${n(total)} คน`:''}${m.rate<1?' ควรตรวจสอบการลงรหัส เพราะแทบไม่มีผลใน HDC':''}`}));
 }
 const down=(x,y)=>y.people-x.people;
 // One line per indicator first; with fewer than three, the next units furthest behind fill the list.
 steps.push(...more.sort(down).slice(0,Math.max(0,3-steps.length)));
 steps.sort(down);
 const chronic=data?.['q2_chronic|'+year];
 if(topic==='mental'&&chronic&&shown(topics.mental.indicators.find(i=>i.key==='q2_chronic'))){
  const t=several?chronic.own:chronic.units[units[0].facility_code];
  if(typeof t?.[2]==='number'&&t[1]>=SMALL_BASE&&t[2]*100<t[1])steps.splice(3,0,{people:null,text:`ควรตรวจสอบการลงรหัส 2Q ของผู้ป่วยโรคเรื้อรังอายุ 15–59 ปี HDC นับได้ ${n(t[2])} คน เพราะนับเฉพาะรหัส 1B130 และ 1B131`});
 }
 return steps.slice(0,4).map(s=>s.text);
}
