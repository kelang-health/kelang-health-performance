import {escapeHtml as e} from '../utils/core.js';
import {icon,statusIcon} from '../utils/ui-icons.js?v=1.192';

const width=(value,max)=>Math.min(100,value/max*100);
// rows: [{name, value (null = no bar), text, title, reference, goal}]; line: one marker for every row; goal: a marker for that row only.
export function bars(rows,label,line=null,{max:fixed}={}){
 const max=fixed??(Math.max(line??0,...rows.map(r=>Math.max(r.value??0,r.goal??0)))*1.02||1);
 const mark=r=>r.goal??(r.reference?null:line);
 return `<div class="area-bar-chart disease-bars" role="img" aria-label="${e(label+': '+rows.map(r=>r.name+' '+r.text).join(', '))}">${rows.map(r=>`<div class="area-bar-row${r.reference?' area-bar-province':''}" title="${e(r.title??r.name+' '+r.text)}"><div class="area-bar-name">${e(r.name)}</div><div class="area-bar-track" aria-hidden="true">${typeof r.value==='number'?`<span class="area-bar-fill" style="width:${width(r.value,max)}%"></span>`:''}${typeof mark(r)==='number'?`<span class="area-bar-target" style="left:${width(mark(r),max)}%"></span>`:''}</div><strong class="area-bar-value">${e(r.text)}</strong></div>`).join('')}</div>`;
}
// rows: [{name, points, text, key, note}]; bars grow left or right from the province's result.
export function gapBars(rows,label){
 const max=Math.max(1,...rows.map(r=>Math.abs(r.points)));
 return `<div class="gap-chart" role="img" aria-label="${e(label+': '+rows.map(r=>`${r.name} ${r.text} ${r.note}`).join(', '))}">${rows.map(r=>{const half=Math.abs(r.points)/max*50;return `<div class="gap-row ${e(r.key)}" title="${e(`${r.name} ${r.text} ${r.note}`)}"><div class="area-bar-name">${e(r.name)}</div><div class="gap-track" aria-hidden="true"><span class="gap-fill" style="left:${r.points<0?50-half:50}%;width:${half}%"></span></div><div class="gap-value">${statusIcon(r.key)}<strong>${e(r.text)}</strong><small>${e(r.note)}</small></div></div>`;}).join('')}</div>`;
}
export const chartBlock=(name,title,note,body)=>`<section class="chart-block"><div class="chart-head"><span class="disease-icon">${icon(name)}</span><div><h3>${e(title)}</h3>${note?`<p class="subtle">${e(note)}</p>`:''}</div></div>${body}</section>`;
