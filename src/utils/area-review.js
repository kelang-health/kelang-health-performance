import {gapToTarget} from './kpi-gap.js';
import {normalizeCode, formatSourceDate, monthsForPeriod} from './core.js';
import {min_denominator} from '../config/kpi-policy.js';

// FY2570 reference only. See docs/area-review.md for the source and exclusions.
// Pin both the table and report ID so a future change cannot silently reuse a target.
export const reference={
 s_dm_screen_risk:['323a75335033c5976566d99f5ad53b33','>90','annual'],
 s_ht_screen_risk:['6833128a5d76a6afcae3e4a6af0e718c','>90','annual'],
 s_dm_control:['137a726340e4dfde7bbbc5d8aeee3ac3','≥40','annual'],
 s_ht_control:['2e3813337b6b5377c2f68affe247d5f9','≥60','annual'],
 s_ht_screen_follow:['b57439ff27302ade8c38d1dd189644a4','≥80','annual'],
 s_epi_complete:['28dd2c7955ce926456240b2ff0100bde','≥90','vaccine'],
 s_anc5insur:['6db04792c4d6dab8961290cb85dc8a20','≥75','both'],
 s_kpi_anc12:['1c1b8e24aff59258a806f122e264031e','≥75','both'],
 s_postnatal:['f50124b9cbc6636272844273980ca42e','≥85','births'],
 s_child:['ce4f9fcd9cd41b6cb2f79b2440a6f4cc','≤7','annual'],
 s_kpi_childdev1:['7afc5cd38a8cc47af037cbd3613f268b','>90','quarter'],
 s_kpi_childdev2:['684e99dc7538c8b1a97f19f91a100f08','≥30','quarter'],
 s_kpi_childdev3:['442ce7230a27324442ae3e049041c519','≥100','quarter'],
 s_kpi_height05:['67e41dbb1ce5d844d49f6b7b10e30d01','≥54','quarter'],
 s_ferrous6_5:['1fe1b6263a1db45127a7841704e0ca77','≥80','quarter'],
 s_ferrous6_12:['99a9ae5b11353e27cbe21d898020c3a8','≥80','half'],
 s_nutrition_09:['02db515d852ee58f845b58cb90b037cf','≥90','quarter'],
 s_nutrition_10:['7190b07ced690add4560887aa2bff5ac','≤10','quarter'],
 s_obesity05:['d448e02a391064fe1ae015c7f8d3b26c','≤10','quarter'],
 s_thin05:['4067e70ea9a7b37cb6ecc32ec3bd686b','≤5','quarter'],
 s_kpi_food:['4164a7c49fcb2b8c3ccca67dcdf28bd0','≥60','annual'],
 s_breast_screen:['308526013808e90ce8f30d66e3b5ad82','≥80','criteria'],
 s_ageing:['953a2fc648be8ce76a8115fbb955bb51','≥90','annual'],
 s_aged9:['aa86b13e8cb60cae6c3216b7e3e5f151','≥90','annual'],
 s_epi2:['71e49e4b61aafee17761601c506d5f85','≥90','vaccine'],
 s_epi3:['267ce09f2a704eb7783997e25d1f18ba','≥90','vaccine'],
 s_epi5:['c47283d3c2c1e6528ddcf88c254f21b3','≥90','vaccine']
};
const modes={annual:'รายปี',quarter:'รายไตรมาส',half:'รายครึ่งปี',both:'รายไตรมาสและสะสมปี',births:'รายไตรมาสและสะสมปี',vaccine:'ตามเดือนที่ครบอายุ',criteria:'เทียบเฉพาะเกณฑ์'};
const valid=x=>['number','string'].includes(typeof x)&&/^\d+$/.test(String(x))&&Number.isSafeInteger(Number(x));
const pct=(n,d)=>n*100/d;
function pairFor(k,q){
 if(k.table==='s_nutrition_09')return ['result3_q'+q,'target1_q'+q];
 if(k.table==='s_nutrition_10')return ['result1_q'+q,'target1_q'+q];
 const suffix=k.table.startsWith('s_kpi_childdev')||['s_kpi_anc12','s_anc5insur'].includes(k.table)?q:'q'+q;
 return ['result'+suffix,'target'+suffix];
}
export function reviewItem(k,data,units,year,period){
 const base={k,expected:units.length,complete:0,status:'wait',goal:'—',cycle:'',fields:'',source:''};
 const wait=reason=>({...base,reason});
 const spec=Object.hasOwn(reference,k.table)?reference[k.table]:null;
 if(+year!==2570)return wait('ยังไม่ได้เทียบเกณฑ์ปีนี้');
 if(!spec||spec[0]!==k.report_id)return wait('รอตรวจสอบรหัสรายงาน');
 const [,goal,mode]=spec;
 base.goal=goal+'%';
 base.cycle=modes[mode];
 if(!units.length)return wait('ไม่มีหน่วยพื้นที่เข้าเกณฑ์');
 if(mode==='criteria')return wait('ยืนยันเกณฑ์แล้ว รอเทียบสูตร');
 if(mode==='half')return wait('ตรวจแยก 2 รอบครึ่งปีในรายงานเดิม');
 const vaccine=mode==='vaccine',monthly=vaccine||mode==='births';
 const quarter=mode==='quarter'||(mode==='both'&&period!=='all');
 if(quarter&&!/^q[1-4]$/.test(period))return wait('เลือกไตรมาสเพื่อดูผล');
 if(!quarter&&!monthly&&period!=='all')return wait('ดูผลในรอบปีเท่านั้น');
 const q=period.slice(1);
 // Vaccines and postnatal care publish monthly fields; each person is counted in one month only.
 const months=monthly?monthsForPeriod(period).map(m=>String(m).padStart(2,'0')):[];
 const [nf,df]=quarter?pairFor(k,q):monthly?[k.numerator_field,k.denominator_field]:['result','target'];
 const kn=quarter?k.quarter_numerator_prefix+q:k.numerator_field;
 const kd=quarter?k.quarter_denominator_prefix+q:k.denominator_field;
 base.fields=monthly?`Σ ${nf}MM / Σ ${df}MM (${months[0]}–${months.at(-1)})`:nf+' / '+df;
 base.pendingDefinition=vaccine&&k.definition_verified===false;
 const differs=kn!==nf||kd!==df;
 if(differs){
  base.fields='KHP '+kn+' / '+kd+' · J-Report '+base.fields;
  return wait('สูตรต่างกัน รอยืนยันตัวตั้งและตัวหาร');
 }
 if(!vaccine&&k.definition_verified===false)return wait('รอยืนยันนิยาม HDC');
 if(!data||!Array.isArray(data.rows)||!data.rows.length)return wait('ยังไม่มีข้อมูลของรอบนี้');
 if(data.stale||data.error||data.duplicate_rows?.length)return wait('ตรวจสอบข้อมูลต้นทางก่อนประเมิน');
 if(data.year!=null&&+data.year!==+year)return wait('ปีข้อมูลไม่ตรงกัน');
 if(data.source_date)base.source=formatSourceDate(data.source_date);
 let n=0,d=0;
 const areas=new Set(),seen=new Set(),allowed=new Set(units.map(u=>u.facility_code));
 for(const r of data.rows){
  const code=normalizeCode(r.hospcode);
  if(!allowed.has(code)||r.id!==k.report_id)continue;
  if(+r.b_year!==+year||!/^\d{8}$/.test(String(r.areacode)))return wait('ปีหรือรหัสพื้นที่ไม่ถูกต้อง');
  const key=code+'/'+r.areacode;
  if(areas.has(key))return wait('พบข้อมูลพื้นที่ซ้ำ');
  areas.add(key);
  if(['s_dm_control','s_ht_control'].includes(k.table)&&r[nf]===null&&r[df]===null)continue;
  const pairs=monthly?months.map(m=>[r[nf+m],r[df+m]]):[[r[nf],r[df]]];
  if(pairs.some(([a,b])=>!valid(a)||!valid(b)||+a>+b))return wait('ตรวจสอบคู่ตัวตั้งและตัวหาร');
  if(k.table==='s_ageing'){
   const parts=[r.result1,r.result2,r.result3];
   if(!parts.every(valid)||parts.reduce((s,a)=>s+Number(a),0)!==+r.result)return wait('ยอดแยกกลุ่ม ADL ไม่ตรงยอดรวม');
  }
  if(k.quarter_aliases&&['result','target'].some(f=>r[f+'q'+q]!=null&&+r[f+'q'+q]!==+r[f+q]))return wait('ข้อมูลไตรมาสสองชุดไม่ตรงกัน');
  const rn=pairs.reduce((s,p)=>s+Number(p[0]),0),rd=pairs.reduce((s,p)=>s+Number(p[1]),0);
  if(['s_epi_complete','s_postnatal'].includes(k.table)&&period==='all'&&(rn!==+r.result||rd!==+r.target))return wait('ยอดรายเดือนไม่ตรงยอดสะสม');
  n+=rn;d+=rd;seen.add(code);
 }
 base.complete=seen.size;
 if(seen.size!==allowed.size)return wait('มีข้อมูลเพียง '+seen.size+'/'+allowed.size+' หน่วย');
 if(!d)return wait('ตัวหารเป็น 0');
 const target=Number(goal.slice(1)),direction=goal[0]==='≤'?'LOWER_BETTER':'HIGHER_BETTER';
 const gap=gapToTarget({numerator:n,denominator:d},{unit:'%',metric_kind:'rate',target,direction,strictMinimum:goal[0]==='>'});
 if(gap.amount==null)return wait('จำนวนอยู่นอกช่วงคำนวณ');
 return {...base,n,d,value:pct(n,d),small:d<min_denominator,gap,status:gap.amount?'fail':'pass',reason:''};
}
export function reviewArea(kpis,state){
 const units=state.facilities.filter(u=>u.active&&u.area_unit&&(state.facility==='all'||u.facility_code===state.facility));
 return kpis.filter(k=>k.scope==='AREA').map(k=>reviewItem(k,state.hdc[k.kpi_id],units,state.year,state.period));
}
