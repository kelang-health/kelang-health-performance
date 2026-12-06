import {escapeHtml as e} from '../utils/core.js';
import {areaKpiAssessment} from './area-kpi-summary.js';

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
