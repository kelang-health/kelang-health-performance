import {organization} from './core.js';

export const noComparison='ไม่มีข้อมูลเปรียบเทียบ';

export function pairedPeriods(current,previous,kpi){
 const oldByUnit=new Map(previous.filter(row=>row.eligible && Number.isFinite(row.value))
  .map(row=>[row.facility.facility_code,row]));
 const pairs=current.filter(row=>row.eligible && Number.isFinite(row.value) &&
   oldByUnit.has(row.facility.facility_code));
 if(!pairs.length)return {current:null,previous:null,units:0};
 return {
  current:organization(pairs,kpi).value,
  previous:organization(pairs.map(row=>oldByUnit.get(row.facility.facility_code)),kpi).value,
  units:pairs.length
 };
}

export function pointRecords(rows,key,index){
 return rows.filter(row=>row.eligible).map(row=>({...row,...row[key]?.[index],value:row[key]?.[index]?.value??null}));
}
