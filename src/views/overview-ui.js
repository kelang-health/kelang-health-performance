import {escapeHtml as e} from '../utils/core.js';
import {areaKpiAssessment} from './area-kpi-summary.js';

// Use one fiscal year per total so the displayed sum never mixes years.
export function latestOverviewMetric(rows,units,field,selectedYear){
 const codes=new Set(units.map(unit=>unit.facility_code));
 const usable=rows.filter(row=>codes.has(row.facility_code)&&Number.isInteger(Number(row.fiscal_year))&&Number(row.fiscal_year)<=selectedYear&&row[field]!==null&&row[field]!==undefined&&row[field]!==''&&Number.isFinite(Number(row[field])));
 if(!usable.length)return {value:null,year:null,count:0,total:codes.size};
 const year=Math.max(...usable.map(row=>Number(row.fiscal_year)));
 const current=usable.filter(row=>Number(row.fiscal_year)===year);
 return {value:current.reduce((total,row)=>total+Number(row[field]),0),year,count:new Set(current.map(row=>row.facility_code)).size,total:codes.size};
}

export function countOverviewKpis(items){
 const totals={pass:0,fail:0,unassessed:0};
 for(const {k,a} of items)totals[areaKpiAssessment(k,a)]++;
 return totals;
}

export function overviewProgress(label,amount,total){
 if(!Number.isFinite(amount)||!Number.isFinite(total)||amount<0||total<=0){
  return `<p class="overview-progress-note subtle">ยังคำนวณสัดส่วนไม่ได้</p>`;
 }
 const share=amount/total*100;
 const percent=share.toLocaleString('th-TH',{maximumFractionDigits:1})+'%';
 return `<div class="overview-progress"><progress max="100" value="${Math.min(share,100)}" aria-label="${e(label)}" aria-valuetext="${e(percent)}"></progress><span>${e(percent)}</span></div>`;
}

export function overviewKpiGroups(kpis,renderCards,category){
 const groups=new Map();
 for(const kpi of kpis){
  if(!groups.has(kpi.category))groups.set(kpi.category,[]);
  groups.get(kpi.category).push(kpi);
 }
 if(!groups.size)return renderCards([]);
 return `<div class="overview-kpi-groups">${[...groups].map(([label,items])=>`<details class="overview-kpi-group"${category===label?' open':''}><summary><span>${e(label)}</span><span class="overview-kpi-count">${items.length} ตัวชี้วัด</span></summary>${renderCards(items)}</details>`).join('')}</div>`;
}

export function countPublishedPersonnel(rows,facilities,includeOrganization=false){
 const codes=new Set(facilities.map(unit=>unit.facility_code));
 return new Set(rows.filter(person=>person.active&&person.published&&(codes.has(person.facility_code)||(includeOrganization&&!person.facility_code))).map(person=>person.id)).size;
}

export function headlineKpis(kpis){
 return kpis.filter(kpi=>kpi.headline===true);
}
