import {normalizeCode,sourceDate} from './core.js';

// Reports that only this page needs. They are summed per unit when synced; every inner list becomes one number.
export const cycleReports={
 pop:{table:'s_ht_pop_age',report_id:'6b9af46d0cc1830d3bd34589c1081c68',fields:[['pop_group2'],['pop_group3','pop_group4'],['pop_group5']]},
 predm:{table:'s_ncd_screen_repleate',report_id:'cc7ca5d68ea315208e2039d7c64792ce',fields:[['result'],['target']]},
 dm_confirm:{table:'s_ncd_screen_repleate1',report_id:'e9e461e793e8258f47d46d6956f12832',fields:[['result_13'],['target_13']]},
 dm_visit:{table:'s_dm_visit',report_id:'e9fb648fe9f1858878714a410222eef1',fields:[['result'],['target']]},
 ldl:{table:'s_ncd_ldl_n1',report_id:'0f23318497737af76b19e98304dbcec7',fields:[['result'],['target']]},
 kidney:{table:'s_dm_ckd',report_id:'4787b961e9782d2de685bf65bb23b8f1',fields:[['result'],['target']]},
 eye:{table:'s_dm_retina_kpi',report_id:'d0726b6e82496162f596395050cb6c8c',fields:[['result'],['target']]},
 foot:{table:'s_dm_foot',report_id:'1932e7f6482a5e1e3c20b51927ef4adc',fields:[['result'],['target']]}
};
// Reports the site already loads.
const loaded={
 dm_screen:{table:'s_dm_screen_risk',report_id:'323a75335033c5976566d99f5ad53b33',fields:['result','target','normal','risk','high_risk']},
 ht_screen:{table:'s_ht_screen_risk',report_id:'6833128a5d76a6afcae3e4a6af0e718c',fields:['result','target','normal','risk','high_risk']},
 ht_confirm:{table:'s_ht_screen_follow',report_id:'b57439ff27302ade8c38d1dd189644a4',fields:['result_13','target_13']},
 dm_control:{table:'s_dm_control',report_id:'137a726340e4dfde7bbbc5d8aeee3ac3',fields:['result','target','hba1c']},
 ht_control:{table:'s_ht_control',report_id:'2e3813337b6b5377c2f68affe247d5f9',fields:['result','target','bp']},
 dm_new:{table:'s_dm_incidence',report_id:'eeeab22e386d32e7f5f5ecefebce0001',fields:['result'],history:'dm_new_cases'},
 ht_new:{table:'s_ht_incidence',report_id:'29eec762c9591d1f8092da14c7462361',fields:['result'],history:'ht_new_cases'}
};
export const cycleTables=Object.fromEntries(Object.entries({...cycleReports,...loaded}).map(([key,r])=>[key,r.table]));

const add=(a,b)=>a?a.map((v,i)=>v+b[i]):b;
export const totalOf=tuples=>tuples.filter(Boolean).reduce(add,null);
export function count(value){
 const n=value===null||value===''||value===undefined?NaN:Number(value);
 if(!Number.isSafeInteger(n)||n<0)throw new Error('จำนวนในรายงาน HDC ไม่ถูกต้อง');
 return n;
}
function sumUnits(rows,{report_id,fields},year,codes){
 const seen=new Set(),units={};
 for(const row of rows){
  const code=normalizeCode(row.hospcode);
  if(!codes.includes(code))continue;
  // HDC has served one report's rows under another report's code, so the code is checked on every row.
  if(row.id!==report_id||Number(row.b_year)!==Number(year))throw new Error('รหัสรายงานหรือปีข้อมูลไม่ตรงกัน');
  // HDC sends a village without any case as a row of nulls. A partly empty row is still an error.
  if(fields.flat().every(f=>row[f]===null))continue;
  const key=code+'|'+row.areacode;
  if(seen.has(key))throw new Error('HDC มีแถวซ้ำ');
  seen.add(key);
  units[code]=add(units[code],fields.map(list=>list.reduce((s,f)=>s+count(row[f]),0)));
 }
 return units;
}
export function summarizeCycle(rows,name,year,codes){
 const units=sumUnits(rows,cycleReports[name],year,codes);
 if(!Object.keys(units).length)throw new Error('ไม่มีข้อมูลของหน่วยในพื้นที่');
 return {units,source_date:sourceDate(rows)};
}

// One entry per measure: {units:{code:tuple}, date, stale}. A measure that cannot be trusted has no units.
export function cycleModel({cycle,datasets,history,codes,year}){
 const model={};
 for(const name of Object.keys(cycleReports)){
  const s=cycle?.[name+'|'+year];
  model[name]={units:s?.units??{},date:s?.source_date??null,stale:!!s?.error};
 }
 for(const [name,report] of Object.entries(loaded)){
  const closed=report.history&&Object.fromEntries(codes.map(code=>[code,history?.annual?.[report.history]?.[code]?.[year]]).filter(([,p])=>p?.[1]==='complete'&&Number.isFinite(p[0])));
  // A closed year keeps the verified year-end count; HDC sometimes reprocesses old years incorrectly.
  if(closed&&Object.keys(closed).length){
   model[name]={units:Object.fromEntries(Object.entries(closed).map(([code,p])=>[code,[p[0]]])),date:Object.values(closed)[0][2],stale:false};
   continue;
  }
  const d=datasets?.[report.table+'|'+year];
  const fields=report.fields.map(f=>[f]);
  try{model[name]={units:sumUnits(d?.rows??[],{...report,fields},year,codes),date:d?.source_date??null,stale:!!d?.stale};}
  catch{model[name]={units:{},date:null,stale:false};}
 }
 return model;
}
