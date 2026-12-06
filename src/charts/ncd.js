import {crossDiseaseTotal,metricUnit,metricNote} from '../utils/kpi-metric-kind.js';
import {diseaseSummary,filterDisease} from './disease-summary.js';
import {rateToggle} from './rate-toggle.js';
import {number,sum,percent,ncdSummary,periodMatches,formatSourceDate,escapeHtml as e} from '../utils/core.js';
import {columnChart} from './charts.js';
const fmt=(v,d=0)=>v===null?'—':v.toLocaleString('th-TH',{maximumFractionDigits:d});
const colors=['#96ccfa','#f58cb4','#ffcf82','#a7d7aa','#cb95d9','#81dce5'];
export function ncdModel({rows,population,units,year,period,rate}){
 const eligible=rate?units.filter(f=>f.area_unit):units;
 const codes=new Set(eligible.map(f=>f.facility_code));
 const selected=rows.filter(r=>codes.has(r.facility_code)&&+r.fiscal_year===year&&(r.case_type==='รายเก่า'||periodMatches(r,year,period)));
 const summary=ncdSummary(selected);
 const pop=code=>number(population.find(r=>r.facility_code===code&&+r.fiscal_year===year)?.population);
 const denominator=eligible.length&&eligible.every(f=>pop(f.facility_code)>0)?sum(eligible.map(f=>pop(f.facility_code))):null;
 const convert=(v,p)=>rate?percent(v,p,100000):v;
 const diseases=[...new Set(summary.map(r=>r.disease))].map(disease=>{
  const records=summary.filter(r=>r.disease===disease);
  
  const aggregate=key=>convert(sum(records.map(r=>r[key])),denominator);
  return {disease,old:aggregate('old'),new:aggregate('new'),total:aggregate('total'),count:sum(records.map(r=>r.total))};
 }).sort((a,b)=>(b.count??-1)-(a.count??-1));
 const unitRows=units.map(f=>({facility:f,values:diseases.map(d=>{const r=summary.find(r=>r.facility_code===f.facility_code&&r.disease===d.disease);return rate&&!f.area_unit?'N/A':convert(r?.total??null,pop(f.facility_code));})}));
 return {diseases,unitRows,denominator,rate};
}
function donut(items){
 const valid=items.filter(r=>r.count!==null&&r.count>0),total=sum(valid.map(r=>r.count));
 if(!total)return '<div class="empty">ยังไม่มีจำนวนผู้ป่วยที่ใช้แสดงสัดส่วนได้</div>';
 let angle=-Math.PI/2;
 const arcs=valid.map(r=>{const start=angle,size=r.count/total*Math.PI*2;angle+=size;const mid=start+size/2,color=colors[items.indexOf(r)%colors.length];const x=a=>180+120*Math.cos(a),y=a=>180+120*Math.sin(a);const path=size>=Math.PI*2-.00001?'<circle cx="180" cy="180" r="120" fill="none" stroke="'+color+'" stroke-width="58"/>':'<path d="M '+x(start)+' '+y(start)+' A 120 120 0 '+(size>Math.PI?1:0)+' 1 '+x(angle)+' '+y(angle)+'" fill="none" stroke="'+color+'" stroke-width="58"/>';return '<g><title>'+e(r.disease)+': '+fmt(r.count)+' ('+fmt(r.count/total*100,1)+'%)</title>'+path+(size>.3?'<text x="'+x(mid)+'" y="'+y(mid)+'" text-anchor="middle" class="ncd-slice-label">'+fmt(r.count)+'<tspan x="'+x(mid)+'" dy="16">('+fmt(r.count/total*100,1)+'%)</tspan></text>':'')+'</g>';}).join('');
 return '<svg class="ncd-donut" viewBox="0 0 360 360" role="img" aria-label="สัดส่วนจำนวนตามประเภทโรค"><title>สัดส่วนจำนวนตามประเภทโรค</title>'+arcs+'</svg><div class="legend">'+items.map((r,i)=>'<span><i style="background:'+colors[i%colors.length]+'"></i>'+e(r.disease)+' '+fmt(r.count)+(r.count!==null?' ('+fmt(r.count/total*100,1)+'%)':'')+'</span>').join('')+'</div>';
}
export function ncdView(context){
 const all=ncdModel(context),m=filterDisease(all,context.selectedDisease),{panel,table}=context,unit=context.rate?'ต่อ 100,000 คน':'ราย',digits=context.rate?2:0;
 const controls='<div class="controls">'+rateToggle(context.rate)+'<button data-export="ncd">ส่งออก CSV</button></div>';
 const comparison=columnChart([{label:'ผู้ป่วยเดิม (รายเก่า) · '+unit,color:colors[0],values:m.diseases.map(d=>d.old)},{label:'ผู้ป่วยรายใหม่ · '+unit,color:colors[1],values:m.diseases.map(d=>d.new)}],m.diseases.map(d=>d.disease));
 const values=m.unitRows.map(r=>['<button class="table-link" data-ncd-unit="'+e(r.facility.facility_code)+'">'+e(r.facility.short_name)+'</button>',...r.values.map(v=>typeof v==='string'?v:fmt(v,digits)),r.values.some(v=>v==='N/A')?'N/A':r.values.some(v=>v===null)?'—':fmt(sum(r.values),digits)]);
 values.push(['<strong>รวมหน่วยที่เลือก</strong>',...m.diseases.map(d=>'<strong>'+fmt(d.total,digits)+'</strong>'),m.diseases.some(d=>d.total===null)?'—':fmt(sum(m.diseases.map(d=>d.total)),digits)]);
 return controls+diseaseSummary(all.diseases,context.rate,context.selectedDisease)+(context.rate?'<p class="notice">อัตรา = จำนวนตามข้อมูลโรค ÷ ประชากรพื้นที่ปีเดียวกัน × 100,000 ใช้เฉพาะหน่วยที่มีพื้นที่รับผิดชอบ คำนวณจากข้อมูลโรคที่ได้รับเทียบประชากรพื้นที่ทั้งหมดที่เลือก หากไม่มีข้อมูลโรคหรือฐานประชากร จะแสดง —; รายการที่ขาดไม่ถือเป็นศูนย์ และยังไม่ยืนยันว่ารายงานครบทุกหน่วย; หน่วยไม่มีพื้นที่แสดง N/A</p>':'')+'<div class="ncd-chart-grid">'+panel('เปรียบเทียบผู้ป่วยเดิมและผู้ป่วยรายใหม่ (เรียงจำนวนรวมมากไปน้อย)',comparison,'หน่วย: '+unit)+panel('สัดส่วนจำแนกตามประเภทโรค',donut(m.diseases),'สัดส่วนคำนวณจากจำนวนรายตามข้อมูลโรค')+'</div>'+panel('แจกแจงผู้ป่วยโรคเรื้อรังรายหน่วยบริการ',table(['หน่วยบริการ',...m.diseases.map(d=>d.disease),'รวมทุกโรค ('+metricUnit(crossDiseaseTotal)+(context.rate?'ต่อแสน':'')+')'],values),'รายเก่าใช้ค่าสูงสุดในปี + รายใหม่รวมตามช่วงที่เลือก • '+metricNote(crossDiseaseTotal)+' • ข้อมูลขาดแสดง — และค่าศูนย์จริงแสดง 0 • คลิกชื่อหน่วยเพื่อกรองกราฟ');
}

const hdcGroups=[
 {id:'S_HT_SCREEN_RISK',label:'คัดกรองความดัน',tone:'pressure'},
 {id:'S_DM_SCREEN_RISK',label:'คัดกรองเบาหวาน',tone:'diabetes'},
 {id:'S_HT_SCREEN_FOLLOW',label:'ติดตามความดัน',tone:'pressure follow'},
 {id:'S_DM_SCREEN_FOLLOW',label:'ติดตามเบาหวาน',tone:'diabetes follow'},
];

export function ncdHdcComparison(results){
 const maximum=Math.max(100,Math.ceil(Math.max(...hdcGroups.map(group=>results.get(group.id)?.value??0))/25)*25);
 const rows=hdcGroups.map(({id,label,tone})=>{
  const result=results.get(id),value=result?.value;
  const available=Number.isFinite(value);
  const missing=id==='S_DM_SCREEN_FOLLOW'?'ไม่มีข้อมูลสำหรับช่วงหรือหน่วยที่เลือก':'ไม่มีข้อมูลที่แสดงได้';
  const coverage=result?.partial?' <small>ข้อมูล '+result.complete+'/'+result.expected+' หน่วย</small>':'';
  const stamp=result?.historyDate?' <small>ข้อมูลย้อนหลัง '+e(formatSourceDate(result.historyDate))+'</small>':'';
  return `<li class="ncd-hdc-row ${tone}">
   <span class="ncd-hdc-label">${e(label)}${coverage}</span>
   <span class="ncd-hdc-track" aria-hidden="true">${available?`<span class="ncd-hdc-fill" style="width:${Math.max(0,value)/maximum*100}%"></span>`:''}</span>
   <span class="ncd-hdc-value">${available?fmt(value,1)+'%'+stamp:'— <small>'+missing+'</small>'}</span>
  </li>`;
 }).join('');
 const ticks=[0,.25,.5,.75,1].map(f=>`<span>${fmt(maximum*f,1)}%</span>`).join('');
 return `<ul class="ncd-hdc-bars" aria-label="เปรียบเทียบผลคัดกรองและติดตามจาก HDC">${rows}</ul>
  <div class="ncd-hdc-axis" aria-hidden="true"><div>${ticks}</div></div>`;
}
