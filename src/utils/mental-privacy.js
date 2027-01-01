import {FEW,protect} from './disease.js';

export const mentalCategory='สุขภาพจิตและสารเสพติด';
const metadata=new Set(['id','hospcode','areacode','date_com','yymm','b_year','groupcode']);
// Every count is sensitive unless it is listed in `open`, so a field or report that HDC adds later is hidden by default.
//   open     people who should be screened, or elderly people by ability: no mental-health result in the number
//   within   [part, whole]; the people in between are a group too
//   follows  [people, visits]: 1 visit means 1 person
//   capped   [part, open base]: a base of 1 would reveal the part
//   around   [whole, part, smaller part]: the whole gives way, so the other two stay readable
const screening={open:['target','target_1','target_2','target_3'],capped:[['result','target']]};
const chronic={open:['target_all']};
const care={follows:[['result3','result4']]};
const rules={
 s_st5_adl:screening,s_st5_anc:screening,s_2q_adl:screening,s_2q_anc:screening,s_alcohol:screening,
 s_st5_chronic:{open:['target']},s_8q_chronic:chronic,s_9q_chronic:chronic,
 s_2q_adl_plus:{within:[['result','target'],['result9q','target']]},
 s_harm9:{within:[['result1','target1'],['result2','target2']]},
 s_mental_f20_w:care,s_mental_f3x_w:care,s_mental_f90_w:care,s_mental_f84_w:care,
 s_f20_5y:{within:[['target','total']]},
 s_f20visit6m:{within:[['result','target']],around:[['total','target','result']]},
 s_f20visit6mr:{within:[['result','target']]}
};
const few=v=>v>=1&&v<=4;
const number=v=>v===undefined||v===null||v===''?NaN:Number(v);

function maskRow(row,rule){
 const fields=Object.keys(row).filter(f=>!metadata.has(f)),at=f=>fields.indexOf(f);
 const pairs=list=>(list??[]).map(p=>p.map(at)).filter(p=>!p.includes(-1));
 const values=fields.map(f=>number(row[f])),within=pairs(rule.within);
 const out=protect({row:values},null,{small:fields.map((f,i)=>i).filter(i=>!rule.open?.includes(fields[i])),pairs:within,follows:pairs(rule.follows)}).units.row;
 // A withheld part is 5 or more, so a whole below 9 leaves too few possible values.
 for(let changed=true;changed;){
  changed=false;
  for(const [a,b] of within)if(out[a]===null&&typeof out[b]==='number'&&out[b]<9){out[b]=null;changed=true;}
 }
 for(const [c,b,a] of pairs(rule.around)){
  const gap=values[c]-values[b];
  if(typeof out[c]==='number'&&(typeof out[b]!=='number'||gap&&(typeof out[a]!=='number'||few(gap)||few(values[c]-values[a]))))out[c]=null;
 }
 for(const [a,b] of pairs(rule.capped))if(out[a]===FEW&&few(values[b]))out[b]=FEW;
 return {...row,...Object.fromEntries(fields.map((f,i)=>[f,typeof out[i]==='number'?row[f]:out[i]]))};
}

// Diagnosis groups and the subgroups inside them. The F20 and F3 reports count the same people again.
const subgroups={'1.0':['1.1'],'2.0':['2.1','2.2'],'3.0':['3.1'],'4.0':['4.1','4.2']};
const sameAs={'3.0':'s_mental_f20_w','4.0':'s_mental_f3x_w'};
// The columns by insurance scheme are not published: most rows have 1–4 people in one of them, and groups, subgroups,
// people and visits could be subtracted from each other to find them.
function maskGroups(rows,others){
 const key=row=>row.hospcode+'|'+row.areacode+'|',total=new Map(rows.map(r=>[key(r)+Number(r.groupcode).toFixed(1),number(r.total)]));
 return rows.map(row=>{
  const code=Number(row.groupcode).toFixed(1),value=number(row.total),visits=number(row.v_total);
  const parts=(subgroups[code]??[]).map(c=>total.get(key(row)+c)).filter(v=>v>0),shown=parts.filter(v=>v>4),hidden=parts.length-shown.length;
  const same=number(others[sameAs[code]]?.find(r=>r.hospcode===row.hospcode)?.result3);
  const gives=few(value-shown.reduce((s,v)=>s+v,0))||[...shown,same].some(v=>v>4&&few(value-v))||hidden>1&&!shown.length&&value>=4*hidden-1;
  const out={};
  for(const f of Object.keys(row))if(metadata.has(f))out[f]=row[f];
  if(!Number.isNaN(value))out.total=few(value)?FEW:value>4&&gives?null:row.total;
  if(!Number.isNaN(visits))out.v_total=visits>0&&(few(value)||gives&&value>4||hidden)?null:row.v_total;
  return out;
 });
}

// Runs just before hdc-reports.json is written. Datasets carried forward from an earlier masked file are left alone.
export function maskMental(datasets,reports){
 const tables=new Set(reports.filter(r=>r.category===mentalCategory).map(r=>r.table)),out={...datasets};
 for(const [key,data] of Object.entries(datasets)){
  const [table,year]=key.split('|');
  if(!tables.has(table)||data.masked||!Array.isArray(data.rows))continue;
  const others=Object.fromEntries(Object.values(sameAs).map(t=>[t,datasets[t+'|'+year]?.rows??[]]));
  out[key]={...data,masked:true,rows:table==='s_mental_group'?maskGroups(data.rows,others):data.rows.map(row=>maskRow(row,rules[table]??{}))};
 }
 return out;
}

// The disease page also publishes totals for all units, so what it hides must not be readable here. Dates may differ between the files.
const shared={s_mental_f20_w:['f20',['result1','result2','result3','result4']],s_mental_f3x_w:['f3',['result1','result2','result3','result4']],s_f20visit6m:['f20_visit',['result','target']],s_st5_adl:['st5_old',['result']]};
export function hideWhatDiseaseHides(datasets,disease){
 const out={...datasets};
 for(const [key,data] of Object.entries(datasets)){
  const [table,year]=key.split('|'),units=shared[table]&&disease[shared[table][0]+'|'+year]?.units;
  if(!units)continue;
  out[key]={...data,rows:data.rows.map(row=>{
   const tuple=units[String(row.hospcode).padStart(5,'0')],next={...row};
   if(!tuple)return next;
   shared[table][1].forEach((f,i)=>{if(typeof tuple[i]!=='number'&&row[f]!==FEW&&row[f]!==undefined)next[f]=null;});
   if(table==='s_f20visit6m'&&next.target===null&&typeof next.total!=='string'&&next.total!==undefined)next.total=null;
   return next;
  })};
 }
 return out;
}
