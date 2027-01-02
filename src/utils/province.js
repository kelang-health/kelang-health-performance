import {facilityResults,number,sourceDate} from './core.js';
import {mmrResults} from './mmr.js';
import {districtCode} from './cancer.js?v=1.198';

// The province total is stored as one summed row, so it uses the same formulas as a facility.
export const provinceUnit={facility_code:'00052',facility_name:'จังหวัดลำปาง',short_name:'จังหวัดลำปาง',active:true,area_unit:true,service_unit:false};
export const districtName='อำเภอเมืองลำปาง';
// The village code says which district a row belongs to. A facility code does not.
const inDistrict=row=>String(row.areacode??'').startsWith(districtCode);

const months=['10','11','12','01','02','03','04','05','06','07','08','09'];

function fieldPairs(kpi){
 const {numerator_field:n,denominator_field:d,quarter_numerator_prefix:qn,quarter_denominator_prefix:qd}=kpi;
 const pairs=n&&d?[[n,d],...months.map(m=>[n+m,d+m])]:[];
 (kpi.summary_numerator_fields??[]).forEach((field,i)=>pairs.push([field,kpi.summary_denominator_fields?.[i]]));
 if(qn&&qd)for(let q=1;q<=4;q++)pairs.push([qn+q,qd+q]);
 return pairs.filter(([a,b])=>a&&b);
}

function reader(kpi){
 const official=new Map(Object.entries(kpi.quarter_aliases??{}).flatMap(([raw,name])=>[1,2,3,4].map(q=>[raw+q,name+q])));
 return (row,field)=>{
  const a=number(row[field]),b=official.has(field)?number(row[official.get(field)]):null;
  return a!==null&&b!==null&&a!==b?NaN:a??b;
 };
}

export function provinceTotal(rows,kpis,year){
 if(!rows.length)return null;
 const keys=new Set(rows.map(r=>`${r.id}|${r.hospcode}|${r.areacode}|${r.yymm??''}`));
 if(keys.size!==rows.length)return {error:'HDC มีแถวซ้ำในข้อมูลจังหวัด'};
 const row={id:rows[0].id,hospcode:provinceUnit.facility_code,b_year:String(year),date_com:sourceDate(rows)};
 for(const kpi of kpis){
  const read=reader(kpi);
  for(const [n,d] of fieldPairs(kpi)){
   let numerator=0,denominator=0,found=false,invalid=false;
   for(const source of rows){
    const a=read(source,n),b=read(source,d);
    if(a===null&&b===null)continue;
    found=true;
    if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||b<0||a>b){invalid=true;break;}
    numerator+=a;denominator+=b;
   }
   if(!found)continue;
   // An incomplete pair must not produce a plausible-looking province rate.
   row[n]=invalid?null:numerator;
   if(!invalid||!(d in row))row[d]=invalid?null:denominator;
  }
 }
 return {units:new Set(rows.map(r=>r.hospcode)).size,row};
}

// Keeps data that the facility filter would discard. No additional HDC request is made.
export function areaExtras(allRows,kpi,year,isLocal){
 if(kpi.scope!=='AREA'||!kpi.report_id)return {};
 const report=id=>allRows.filter(r=>r.id===id);
 const doses=kpi.mmr?.table===kpi.table&&kpi.mmr.report_id===kpi.report_id?[kpi.mmr]:[];
 const totals=(rows,kpis)=>({province:provinceTotal(rows,kpis,year),district:provinceTotal(rows.filter(inDistrict),kpis,year)});
 const extras=totals(report(kpi.report_id),[kpi,...doses]);
 if(kpi.age_reports)extras.ages=Object.fromEntries(kpi.age_reports.map(({age,report_id})=>{
  const rows=report(report_id),local=rows.filter(isLocal);
  const duplicate=new Set(local.map(r=>r.hospcode+'|'+r.areacode)).size!==local.length;
  return [age,{rows:duplicate?[]:local,...totals(rows,[kpi])}];
 }));
 return extras;
}

function totalResult(total,kpi,period,year){
 const row=total?.row;
 if(!row||String(row.b_year)!==String(year))return null;
 const result=kpi.dose?mmrResults({rows:[row]},kpi,[provinceUnit],year,period)[0]:facilityResults([row],kpi,[provinceUnit],period)[0];
 return {...result,units:total.units};
}
export const provinceResult=(dataset,kpi,period,year)=>totalResult(dataset?.province,kpi,period,year);
export const districtResult=(dataset,kpi,period,year)=>totalResult(dataset?.district,kpi,period,year);
