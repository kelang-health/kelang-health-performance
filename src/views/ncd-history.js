import {escapeHtml as e,formatSourceDate} from '../utils/core.js';
import {runChart} from '../charts/kpi-run.js';

export const ncdHistoryMetrics={
 dm_new_cases:'ผู้ป่วยเบาหวานรายใหม่',
 ht_new_cases:'ผู้ป่วยความดันโลหิตสูงรายใหม่',
 dm_existing_cases:'ผู้ป่วยเบาหวานในเขตรับผิดชอบ',
 ht_existing_cases:'ผู้ป่วยความดันโลหิตสูงในเขตรับผิดชอบ',
 dm_screen_35:'คัดกรองเบาหวาน อายุ 35 ปีขึ้นไป',
 ht_screen_35:'คัดกรองความดันโลหิตสูง อายุ 35 ปีขึ้นไป',
 dm_control_among_measured:'คุมเบาหวานได้ในผู้มีผลตรวจ',
 ht_control_among_measured:'คุมความดันได้ในผู้มีผลตรวจ',
 dm_control_among_registered:'คุมเบาหวานได้ในผู้ขึ้นทะเบียน',
 ht_control_among_registered:'คุมความดันได้ในผู้ขึ้นทะเบียน',
 dm_measurement_coverage:'ผู้ป่วยเบาหวานที่มีผลตรวจ',
 ht_measurement_coverage:'ผู้ป่วยความดันที่มีผลตรวจ',
 dm_without_eligible_result:'ผู้ป่วยเบาหวานที่ยังไม่มีผลตรวจตามเกณฑ์',
 ht_without_eligible_result:'ผู้ป่วยความดันที่ยังไม่มีผลตรวจตามเกณฑ์',
 dm_suspected_follow_up:'ติดตามยืนยันกลุ่มสงสัยเบาหวาน',
 ht_suspected_follow_up:'ติดตามยืนยันกลุ่มสงสัยความดัน',
 dm_control_combined_report:'คุมเบาหวานได้ตามรายงานรวม HDC',
 ht_control_combined_report:'คุมความดันได้ตามรายงานรวม HDC'
};

const kpiByMetric={
 dm_screen_35:'S_DM_SCREEN_RISK',ht_screen_35:'S_HT_SCREEN_RISK',
 dm_suspected_follow_up:'S_DM_SCREEN_FOLLOW',ht_suspected_follow_up:'S_HT_SCREEN_FOLLOW'
};

export function ncdHistoryKpi(metric){
 return kpiByMetric[metric]??(/control|measurement_coverage|without_eligible_result/.test(metric)
  ?(metric.startsWith('dm_')?'S_DM_CONTROL':'S_HT_CONTROL'):null);
}

const statusLabel={
 complete:'ข้อมูลครบ',partial:'ข้อมูลไม่ครบ',missing:'ไม่มีข้อมูล',hidden:'พักการแสดงผล',
 year_to_date:'ยอดระหว่างปี',zero_denominator:'ตัวหารเป็น 0',unverified_full_year:'ยังยืนยันยอดเต็มปีไม่ได้'
};

const isCount=metric=>/cases|without_eligible_result/.test(metric);
const format=(value,count)=>Number.isFinite(value)?value.toLocaleString('th-TH',{
 maximumFractionDigits:count?0:1
})+(count?' คน':'%'):'—';

export function ncdAnnualPoints(snapshot,metric,unit,visible=()=>true){
 return Object.entries(snapshot.annual[metric]?.[unit]??{}).map(([year,point])=>({
  year:Number(year),point:visible(metric,Number(year))?point:[null,'hidden']
 })).sort((a,b)=>a.year-b.year);
}

export function ncdSamePeriod(snapshot,unit,metric,year){
 const months=['10','11'].map(month=>snapshot.monthly[metric]?.[unit]?.[year+'|'+month]);
 if(months.some(point=>point?.[1]!=='complete'||!Number.isFinite(point[0])))return null;
 return months[0][0]+months[1][0];
}

export function ncdHistoryView({snapshot,metric,unit,name,table,visible}){
 const count=isCount(metric);
 const points=ncdAnnualPoints(snapshot,metric,unit,visible);
 const annual=points.filter(({year})=>!snapshot.partialFiscalYears.includes(year));
 const chart=runChart([{label:ncdHistoryMetrics[metric],values:annual.map(({point})=>point[0])}],
  annual.map(({year})=>String(year)),v=>format(v,count),'แนวโน้มรายปีงบประมาณ ดูตัวเลขในตาราง');
 const options=Object.entries(ncdHistoryMetrics).map(([id,label])=>
  `<option value="${id}"${id===metric?' selected':''}>${e(label)}</option>`).join('');
 const details=table(['ปีงบประมาณ','ผลงาน','ตัวหาร','ความครบ','ข้อมูลถึงวันที่'],points.map(({year,point})=>{
  const [value,status,date,units,expected,denominator]=point;
  const coverage=units!==undefined?` (${units}/${expected} หน่วย)`:'';
  return [String(year),e(format(value,count)),Number.isFinite(value)&&denominator!=null?e(format(denominator,true)):'—',
   e((statusLabel[status]??'ยังตรวจสอบไม่ได้')+coverage),date?e(formatSourceDate(date)):'—'];
 }));
 const compare=table(['ผู้ป่วยรายใหม่','ต.ค.–พ.ย. 2569','ต.ค.–พ.ย. 2570','ผลต่าง'],['dm_new_cases','ht_new_cases'].map(id=>{
  const old=ncdSamePeriod(snapshot,unit,id,2569);
  const current=ncdSamePeriod(snapshot,unit,id,2570);
  const difference=old===null||current===null?null:current-old;
  return [e(ncdHistoryMetrics[id]),e(format(old,true)),e(format(current,true)),
   difference===null?'ไม่มีข้อมูลเปรียบเทียบ':e((difference>0?'+':'')+format(difference,true))];
 }));
 return `<div class="ncd-history"><p class="subtle">${e(name)} • ชุดข้อมูลย้อนหลังจาก HDC • เลือกหน่วยจากตัวกรองด้านบน</p>
  <div class="controls"><label>ตัวชี้วัดย้อนหลัง<select id="ncd-history-metric">${options}</select></label></div>
  ${chart}<p class="subtle">กราฟแสดงเฉพาะยอดเต็มปีที่คำนวณได้ ยอดระหว่างปีและความครบแสดงในตาราง</p>
  <details><summary>ดูข้อมูลรายปีและความครบ</summary>${details}</details>
  <h3>เปรียบเทียบผู้ป่วยรายใหม่ช่วงเดียวกัน</h3>${compare}</div>`;
}
