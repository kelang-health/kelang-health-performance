import {normalizeCode,number,sum} from './core.js';

export const populationReportTable='s_persontype';
export const populationReportFields=['type1c','type2c','type3c'];

export function populationSnapshot(datasets,reportId){
 return Object.fromEntries(Object.entries(datasets).filter(([key])=>key.startsWith(populationReportTable+'|')).map(([key,data])=>[
  key.split('|')[1],
  {source_date:data.source_date,stale:data.stale,error:data.error,rows:data.rows.filter(row=>row.id===reportId).map(row=>({
   hospcode:row.hospcode,
   ...Object.fromEntries(populationReportFields.map(field=>[field,row[field]]))
  }))}
 ]));
}

function populationCount(value){
 const count=number(value);
 return Number.isSafeInteger(count)&&count>=0?count:null;
}

function pair(row,first,second){
 const left=populationCount(row?.[first]);
 const right=populationCount(row?.[second]);
 return left===null||right===null?null:left+right;
}

export function populationComparison(facilities,enteredRows,hdcRows,year){
 const rows=facilities.filter(f=>f.active&&f.area_unit).map(facility=>{
  const entered=enteredRows.find(row=>normalizeCode(row.facility_code)===facility.facility_code&&Number(row.fiscal_year)===Number(year));
  const matches=hdcRows.filter(row=>normalizeCode(row.hospcode)===facility.facility_code);
  // This report provides one population total per unit.
  const hdc=matches.length===1?matches[0]:null;
  return {facility,entered:populationCount(entered?.population),target:pair(hdc,'type1c','type3c'),registered:pair(hdc,'type1c','type2c')};
 });
 const totals=Object.fromEntries(['entered','target','registered'].map(key=>{
  const values=rows.map(row=>row[key]);
  return [key,{value:sum(values),count:values.filter(value=>value!==null).length}];
 }));
 return {rows,totals};
}
