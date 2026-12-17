import {number,sum,percent,monthsForPeriod,eligible,sourceDate,normalizeCode} from './core.js';
import {managementKpi} from '../config/confirmed-targets.js';

export function ageRows(items,year){
 return items.flatMap(item=>item.mmr?.years.includes(+year)
  ?[item,{...managementKpi({...item.mmr,table:item.mmr.kpi_id},year),table:item.mmr.table,assessmentUnavailable:+year!==2570,dose:true,parent:item.kpi_id}]
  :[item]);
}

export function mmrResults(dataset,k,units,year,period){
 const months=monthsForPeriod(period).map(m=>String(m).padStart(2,'0'));
 const rows=(dataset?.rows??[]).filter(r=>r.id===k.report_id&&Number(r.b_year)===Number(year));
 return units.map(facility=>{
  const allowed=eligible(k,facility);
  const selected=allowed?rows.filter(r=>normalizeCode(r.hospcode)===facility.facility_code):[];
  const pairs=selected.flatMap(r=>months.map(m=>[number(r[k.numerator_field+m]),number(r[k.denominator_field+m])]));
  const valid=pairs.length>0&&pairs.every(([n,d])=>Number.isSafeInteger(n)&&Number.isSafeInteger(d)&&n>=0&&n<=d);
  const numerator=valid?sum(pairs.map(p=>p[0])):null;
  const denominator=valid?sum(pairs.map(p=>p[1])):null;
  return {facility,eligible:allowed,numerator,denominator,value:percent(numerator,denominator,k.rate),
   pairIssue:pairs.length&&!valid?'ตรวจสอบคู่ข้อมูลรายเดือน':null,source_date:sourceDate(selected)};
 });
}
