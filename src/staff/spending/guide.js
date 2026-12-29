import {fiscalOrder,cumulative,total} from './core.js';
import {startedMonths} from '../../utils/fiscal-progress.js?v=1.183';

const confirmed=(rows,month)=>rows.some(r=>+r.period===month&&r.status==='confirmed');
export function monthStarted(month,year,today){return startedMonths(today,year)>fiscalOrder.indexOf(+month);}

// Open on the first month still to be confirmed; once all are done, on the latest month that has begun.
export function firstOpenMonth(rows,year,today){
 const months=fiscalOrder.slice(0,Math.max(1,startedMonths(today,year)));
 return months.find(m=>!confirmed(rows,m))??months.at(-1);
}

// Some plans give one amount to a heading (6.2) and none to the lines under it (6.2.1, 6.2.2).
// The heading's amount is then the only limit those lines have, so it is followed as a line of its own.
export function ceilings(group){
 return group.rows.filter(r=>!r.input&&!r.main&&r.code&&r.annual>0).map(r=>({
  id:r.id,code:r.code,label:r.label,annual:r.annual,
  ids:group.rows.filter(x=>x.input&&x.code?.startsWith(r.code+'.')).map(x=>x.id)
 })).filter(c=>c.ids.length);
}
// "(1) …" rows that only describe the line above them, where the amount itself is entered.
export function isDetail(group,row){
 if(row.input||row.main||row.code||!/^\(\d+\)/.test(row.label??''))return false;
 return !!group.rows.slice(0,group.rows.indexOf(row)).findLast(r=>r.code)?.input;
}
// Notes about the source plan that still matter: a group with no budget has nothing to allocate.
export function planNotes(plan){
 return (plan.source_issues??[]).flatMap(x=>{
  const g=plan.groups.find(g=>String(g.id)===String(x.group)),own=x.difference===undefined;
  if(own&&g&&!g.annual)return [];
  const limits=own&&g?ceilings(g):[],covered=new Set(limits.flatMap(c=>c.ids));
  const open=g?g.rows.filter(r=>r.input&&r.annual===null):[];
  return [{...x,limits:open.length&&open.every(r=>covered.has(r.id))?limits.filter(c=>open.some(r=>c.ids.includes(r.id))):[]}];
 });
}

// The owner confirmed one line of two source plans at other amounts (columns of hp_transfer_base).
// Show them only while the plan is still the one they were confirmed against and its totals then add
// up; otherwise the source plan stays as it is, with its note. The stored plan is never changed.
export const confirmationField=(code,year)=>+year===2570?{'06120':'r41_confirmation','06118':'r81_confirmation'}[code]??null:null;
export function withConfirmedLine(row,proof){
 const plan=row?.payload;
 if(!proof||!confirmationField(row?.facility_code,row?.fiscal_year)||proof.unit!==row.facility_code||proof.year!==+row.fiscal_year||
  proof.revision!==+row.revision||!Number.isFinite(proof.verified)||proof.verified<0)return row;
 const group=plan.groups.find(g=>g.rows.some(r=>r.id===proof.line)),line=group?.rows.find(r=>r.id===proof.line);
 if(!line?.input)return row;
 const next=proof.slots===undefined?confirmedAnnual(group,line,proof):confirmedMonths(group,line,proof);
 if(!next)return row;
 const rows=group.rows.map(r=>r===line?next:r),settled=next.annual!==line.annual;
 return {...row,payload:{...plan,groups:plan.groups.map(g=>g===group?{...g,rows}:g),
  source_issues:(plan.source_issues??[]).filter(x=>!(settled&&String(x.group)===String(group.id)&&x.difference!==undefined))}};
}
const sum=values=>values.every(Number.isFinite)?round(values.reduce((s,v)=>s+v,0)):null;
// 06120 item 5.10: the year's amount. The group's lines must then equal the group's own budget.
function confirmedAnnual(group,line,proof){
 if(line.annual!==proof.source||line.source_cells?.Q!==proof.source||line.source_cells?.K!==proof.verified)return null;
 const next={...line,annual:proof.verified,sourceAnnual:proof.source};
 return sum(group.rows.filter(r=>r.input).map(r=>r===line?next.annual:r.annual))===group.annual?next:null;
}
// 06118 item 6.1.4.2: some months only. The lines under its heading must then equal the heading's budget.
function confirmedMonths(group,line,proof){
 const months=line.months,slots=proof.slots,limit=ceilings(group).find(c=>c.ids.includes(line.id));
 if(!limit||!Array.isArray(slots)||!slots.length||months?.length!==12||sum(months)!==proof.old_sum||slots.some(n=>months[n-1]!==proof.source))return null;
 const next={...line,months:months.map((v,i)=>slots.includes(i+1)?proof.verified:v),sourceMonths:months};
 const all=limit.ids.map(id=>id===line.id?next.months:group.rows.find(r=>r.id===id).months);
 return sum(next.months)===proof.new_sum&&all.every(m=>m?.length===12)&&sum(all.flat())===limit.annual?next:null;
}

// What the figures become if this month's entries are confirmed as typed.
export function projection(groups,rows,month,draft){
 const others=rows.filter(r=>+r.period!==+month);
 return groups.map(g=>{
  const items=g.rows.filter(r=>r.input).map(r=>{
   const spent=round(cumulative(others,month,[r.id])+total(draft,[r.id]));
   return {id:r.id,label:r.label,annual:r.annual,over:over(spent,r.annual)};
  });
  const ids=items.map(i=>i.id),current=total(draft,ids),spent=round(cumulative(others,month,ids)+current);
  const limits=ceilings(g).map(c=>{
   const now=total(draft,c.ids),used=round(cumulative(others,month,c.ids)+now);
   return {id:c.id,label:c.label,annual:c.annual,current:now,spent:used,over:over(used,c.annual)};
  });
  return {id:g.id,label:g.label,current,spent,over:over(spent,g.annual),limits,items};
 });
}
const round=n=>Math.round(n*100)/100;
const over=(spent,annual)=>Number.isFinite(annual)&&spent>annual?round(spent-annual):0;

export function overPlan(projected){
 return projected.flatMap(g=>[
  ...(g.over?[{label:'หมวด '+g.id+'. '+g.label,amount:g.over}]:[]),
  ...[...g.limits,...g.items].filter(i=>i.over).map(i=>({label:i.label,amount:i.over}))
 ]);
}

export const usedShare=(spent,annual)=>annual>0?(spent/annual*100).toLocaleString('th-TH',{minimumFractionDigits:1,maximumFractionDigits:1})+'%':'—';

// Budget, confirmed spending and what is left, per group and for the whole plan, up to one month.
export function groupSummary(plan,rows,month){
 const line=(id,label,annual,ids)=>{const spent=cumulative(rows,month,ids);return {id,label,annual,spent,left:Number.isFinite(annual)?round(annual-spent):null,over:over(spent,annual)};};
 return {groups:plan.groups.map(g=>line(g.id,g.id+'. '+g.label,g.annual,g.rows.filter(r=>r.input).map(r=>r.id))),total:line('total','รวมทุกหมวด',plan.annual)};
}
// The same summary for several units side by side. Groups are matched by their number: the source
// plans word a few names differently. A unit without a plan keeps an empty column, outside the total.
export function compareUnits(units,rows,month,year,today){
 const columns=units.map(u=>{const own=rows.filter(r=>r.facility_code===u.code),plan=own.find(r=>+r.period===0)?.payload;
  return {...u,summary:plan?groupSummary(plan,own,month):null,...summaryMonths(own,month,year,today)};});
 const add=cells=>{const have=cells.filter(Boolean),annual=round(have.reduce((s,c)=>s+(c.annual??0),0)),spent=round(have.reduce((s,c)=>s+c.spent,0));return {annual,spent,left:round(annual-spent),over:over(spent,annual)};};
 const labels=new Map(columns.flatMap(c=>c.summary?.groups??[]).reverse().map(g=>[String(g.id),g.label]));
 const line=(id,label,cells)=>({id,label,cells,total:add(cells)});
 return {columns,uneven:new Set(columns.filter(c=>c.summary).map(c=>c.counted.join())).size>1,
  total:line('total','รวมทุกหมวด',columns.map(c=>c.summary?.total??null)),
  groups:[...labels].sort((a,b)=>a[0]-b[0]).map(([id,label])=>line(id,label,columns.map(c=>c.summary?.groups.find(g=>String(g.id)===id)??null)))};
}
// Which months up to the chosen one are in those figures, and which have begun but are not.
export function summaryMonths(rows,month,year,today){
 const months=fiscalOrder.slice(0,fiscalOrder.indexOf(+month)+1);
 return {counted:months.filter(m=>confirmed(rows,m)),missing:months.filter(m=>!confirmed(rows,m)&&monthStarted(m,year,today))};
}

// Confirmed totals per month for the whole-year table; null marks a month without a confirmed report.
export function yearTotals(rows,ids){
 const months=fiscalOrder.map(m=>{const r=rows.find(x=>+x.period===m&&x.status==='confirmed');return r?total(r.payload.amounts,ids):null;});
 return {months,sum:months.every(v=>v===null)?null:round(months.reduce((s,v)=>s+(v??0),0))};
}
