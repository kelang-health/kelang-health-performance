import {escapeHtml as e, kpiStatus} from '../utils/core.js';
import {groupHdcReports} from '../utils/hdc-report-navigation.js';

const labels={pass:'ผ่านเกณฑ์',fail:'ไม่ผ่านเกณฑ์',unassessed:'ยังประเมินไม่ได้'};

export function areaKpiReason(kpi,result){
 if(result.zero_denominator)return 'ตัวหารเป็น 0';
 if(kpi.definition_verified===false&&!kpi.management)return 'รอยืนยันนิยาม HDC';
 if(kpi.direction==='INFORMATION')return 'ข้อมูลประกอบ';
 if(kpi.assessmentUnavailable)return 'ไม่ประเมิน · ยังไม่กำหนดเกณฑ์';
 if(kpi.target==null)return 'ยังไม่พบเกณฑ์ HDC';
 if(!Number.isFinite(result.value))return 'ยังไม่มีข้อมูลผลงาน';
 if(result.partial)return 'ข้อมูลผลงานไม่ครบ';
 return '';
}

export function areaKpiAssessment(kpi,result){
 if(areaKpiReason(kpi,result))return 'unassessed';
 return kpiStatus(result.value,kpi,result,{assessSmallSample:true}).key==='pass'?'pass':'fail';
}

function counts(items){
 return items.reduce((result,item)=>{
  result[item.status]++;
  return result;
 },{pass:0,fail:0,unassessed:0,total:items.length});
}

export function areaKpiFigure(kpi,result){
 if(!Number.isFinite(result.value))return '';
 const value=result.value.toLocaleString('th-TH',{maximumFractionDigits:1})+(kpi.unit==='%'?'%':kpi.unit?' '+kpi.unit:'');
 return value+(result.expected?' · มีข้อมูล '+result.complete+'/'+result.expected+' หน่วย':'');
}

export function summarizeAreaKpis(kpis,aggregate){
 const groups=groupHdcReports(kpis).map(({label,reports})=>{
  const items=reports.map(kpi=>{
   const result=aggregate(kpi);
   return {kpi,status:areaKpiAssessment(kpi,result),reason:areaKpiReason(kpi,result),figure:areaKpiFigure(kpi,result)};
  });
  return {label,items,...counts(items)};
 });
 return {groups,...counts(groups.flatMap(group=>group.items))};
}

const percentage=new Intl.NumberFormat('th-TH',{style:'percent',maximumFractionDigits:1});

function meter(result){
 const text=Object.entries(labels).map(([key,label])=>label+' '+result[key]+' ตัว').join(', ');
 const segments=Object.keys(labels).filter(key=>result[key]>0).map(key=>
  `<span class="kpi-meter-${key}" style="flex-grow:${result[key]}"></span>`
 ).join('');
 return `<div class="kpi-meter" role="img" aria-label="${e(text)}">${segments}</div>`;
}

export function summaryCounts(summary){
 const evaluated=summary.pass+summary.fail;
 const rate=evaluated?`${percentage.format(summary.pass/evaluated)} ผ่านเกณฑ์จาก ${evaluated} ตัวที่ประเมินได้`:'ยังไม่มีตัวชี้วัดที่พร้อมประเมินในช่วงนี้';
 const legend=Object.entries(labels).map(([key,label])=>`<div class="kpi-summary-count"><span class="kpi-summary-dot kpi-meter-${key}" aria-hidden="true"></span><span>${label}</span><strong>${summary[key]}</strong></div>`).join('');
 return `<p class="kpi-summary-rate">${e(rate)}</p><div class="kpi-summary-legend">${legend}</div>${meter(summary)}`;
}

export function renderAreaKpiSummary(summary,context,panel,table,criterion=()=> ''){
 const rows=summary.groups.map(group=>[
  `<details><summary>${e(group.label)}</summary><ul class="kpi-summary-items">${group.items.map(({kpi,status,reason,figure})=>`<li><button type="button" class="table-link" data-kpi="${e(kpi.kpi_id)}">${e(kpi.name)}</button> ${figure?`<strong>${e(figure)}</strong> `:''}<small>${e(criterion(kpi))}</small> <span class="badge ${status==='pass'?'pass':status==='fail'?'low':'info'}">${e(reason||labels[status])}</span></li>`).join('')}</ul></details>`,
  String(group.total),String(group.pass),String(group.fail),String(group.unassessed),meter(group)
 ]);
 return panel('ภาพรวมผลประเมินตัวชี้วัด',`<div class="area-kpi-summary">${summaryCounts(summary)}<p class="subtle">ตัวชี้วัดทั้งหมด ${summary.total} ตัว • นับสถานะใกล้เป้าเป็นไม่ผ่าน • ประเมินข้อมูลจำนวนน้อยตามเกณฑ์ • ต้องมีตัวหารมากกว่า 0 และข้อมูลครบตามหน่วยที่เลือก</p><h3>ผลประเมินแยกตามหมวดสาธารณสุข</h3>${rows.length?table(['หมวดตัวชี้วัด','ทั้งหมด','ผ่าน','ไม่ผ่าน','ยังประเมินไม่ได้','สัดส่วน'],rows):'<p>ไม่พบตัวชี้วัดตามตัวกรองที่เลือก</p>'}</div>`,context);
}
