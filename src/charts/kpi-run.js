import {escapeHtml as e} from '../utils/core.js';

export function runChart(series,labels,format,chartLabel='Run chart รายเดือน ดูตัวเลขได้ในตาราง'){
 const values=series.flatMap(item=>item.values).filter(Number.isFinite);
 if(!values.length)return '<p>ไม่มีข้อมูลเปรียบเทียบ</p>';
 const width=760;
 const max=Math.max(1,...values);
 const x=i=>65+i*(width-100)/Math.max(1,labels.length-1);
 const y=value=>205-165*value/max;
 const lines=series.map(({label,values},j)=>values.map((value,i)=>{
  if(!Number.isFinite(value))return '';
  const previous=values[i-1];
  return (Number.isFinite(previous)?`<line x1="${x(i-1)}" y1="${y(previous)}" x2="${x(i)}" y2="${y(value)}" stroke="currentColor" ${j?'stroke-dasharray="5 4"':''}/>`:'')+
   `<circle cx="${x(i)}" cy="${y(value)}" r="4" stroke="currentColor" fill="${j?'var(--surface)':'currentColor'}"><title>${e(label)} · ${e(labels[i])} · ${e(format(value))}</title></circle>`;
 }).join('')).join('');
 return `<div class="chart-scroll"><svg class="chart" viewBox="0 0 ${width} 245" role="img" aria-label="${e(chartLabel)}">
 <path d="M65 40 V205 H725" stroke="currentColor" fill="none"/><text x="60" y="44" text-anchor="end" fill="currentColor">${e(format(max))}</text>
 ${lines}${labels.map((label,i)=>`<text x="${x(i)}" y="228" text-anchor="middle" fill="currentColor">${e(label)}</text>`).join('')}</svg></div>
 ${series.length>1?`<p class="subtle">${e(series[0].label)} เส้นทึบ • ${e(series[1].label)} เส้นประ</p>`:''}`;
}
