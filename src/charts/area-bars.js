import {escapeHtml as e} from '../utils/core.js';

export function areaBars(rows,kpi,references=[]){
 const units=rows.filter(row=>row.eligible);
 const entries=[...units,...references];
 if(!units.length)return '<p class="empty">ไม่พบหน่วยบริการในขอบเขตที่เลือก</p>';
 const target=typeof kpi.target==='number'&&Number.isFinite(kpi.target)&&kpi.target>=0?kpi.target:null;
 const values=entries.map(r=>Number.isFinite(r.value)&&r.value>=0?r.value:null);
 // Percentages keep one fixed 0–100 scale so bars and the target line are comparable between indicators.
 const max=Math.max(kpi.unit==='%'?100:1,...values.filter(v=>v!==null),target??0);
 const format=v=>v===null?'ไม่มีข้อมูล':v.toLocaleString('th-TH',{maximumFractionDigits:1})+(kpi.unit==='%'?'%':kpi.unit?' '+kpi.unit:'');
 const charts=entries.map((r,i)=>{
  const value=values[i],name=r.facility.short_name??r.facility.facility_name;
  return `<div class="area-bar-row${r.kind?' area-bar-'+r.kind:''}"><div class="area-bar-name">${e(name)}</div><div class="area-bar-track" aria-hidden="true">${value!==null?`<span class="area-bar-fill" style="width:${value/max*100}%"></span>`:''}${target!==null?`<span class="area-bar-target" style="left:${target/max*100}%"></span>`:''}</div><strong class="area-bar-value">${e(format(value))}</strong></div>`;
 }).join('');
 const key=target===null?'ยังไม่มีเกณฑ์เป้าหมายสำหรับช่วงนี้':`เส้นประแสดงเป้าหมาย ${format(target)}`;
 return `<div class="area-bar-chart" role="img" aria-label="กราฟแท่งผลงานรายหน่วย ${e(key)}${e(references.map(r=>` ${r.facility.short_name} ${format(Number.isFinite(r.value)?r.value:null)}`).join(''))}">${charts}<div class="area-bar-legend">${target!==null?'<span aria-hidden="true" class="area-bar-key"></span>':''}${e(key)}</div></div>`;
}
