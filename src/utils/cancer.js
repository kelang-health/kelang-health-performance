import {normalizeCode,sourceDate} from './core.js';

export const cancerReports={
 fit:{table:'s_colon_screen_w',report_id:'9844395374ca85817d6a4633c46e1381'},
 cervix:{table:'s_cervix_screen_n66',report_id:'c0cb85481f434d563be6ec98a01cbb92'}
};
export const districtCode='5201';
const quarters=[1,2,3,4];
export const count=value=>{
 if(value===null||value===undefined||String(value).trim()==='')return 0;
 const n=Number(value);
 if(!Number.isSafeInteger(n)||n<0)throw new Error('จำนวนคัดกรองไม่ถูกต้อง');
 return n;
};
function checked(rows,{report_id},year){
 if(rows.some(r=>r.id!==report_id||Number(r.b_year)!==Number(year)))throw new Error('รหัสรายงานหรือปีข้อมูลไม่ตรงกัน');
 return rows;
}
const add=(a,b)=>a.map((pair,i)=>[pair[0]+b[i][0],pair[1]+b[i][1]]);

// HDC publishes the number of FIT tests by result and quarter. It has no target population.
export function summarizeFit(rows,year,facilityCodes){
 checked(rows,cancerReports.fit,year);
 const seen=new Set(),units={};
 let province=quarters.map(()=>[0,0]),district=null;
 for(const row of rows){
  const code=normalizeCode(row.hospcode),key=code+'|'+row.areacode;
  if(seen.has(key))throw new Error('HDC มีแถวซ้ำ');
  seen.add(key);
  const pairs=quarters.map(q=>[count(row['fitposq'+q]),count(row['fitnegq'+q])]);
  province=add(province,pairs);
  if(String(row.areacode).startsWith(districtCode))district=district?add(district,pairs):pairs;
  if(facilityCodes.includes(code))units[code]=units[code]?add(units[code],pairs):pairs;
 }
 return {units,province:{units:new Set(rows.map(r=>normalizeCode(r.hospcode))).size,quarters:province},district:district&&{quarters:district},source_date:sourceDate(rows)};
}

// Each row is one whole district. Its hospcode only marks a facility in that district and must not be read as the owner.
export function summarizeCervix(rows,year){
 checked(rows,cancerReports.cervix,year);
 const districts={};
 for(const row of rows){
  const code=String(row.areacode).slice(0,4);
  if(!/^52\d{2}$/.test(code)||districts[code])throw new Error('แถวระดับอำเภอไม่ถูกต้องหรือซ้ำ');
  districts[code]={target:count(row.target),result:count(row.result)};
 }
 return {districts,source_date:sourceDate(rows)};
}

export function fitTotal(pairs,period){
 if(!pairs)return null;
 const picked=period==='all'?pairs:/^q[1-4]$/.test(period)?[pairs[Number(period[1])-1]]:null;
 if(!picked)return null;
 const positive=picked.reduce((s,p)=>s+p[0],0),tested=positive+picked.reduce((s,p)=>s+p[1],0);
 return {positive,tested,rate:tested?positive*100/tested:null};
}
