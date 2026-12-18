import {managementKpi} from './confirmed-targets.js?v=1.148';
import {kpiStatus} from '../utils/core.js';

// kelang-health/j-report with administrator-confirmed DSPM targets for FY2570
// includes/kpi_official_targets.php + report mapping in kpi_target_cards.php
const comparisons=new Map([
 // J-Report kpi_child_hdc.php and kpi_official_targets.php, FY2570
 ['s_kpi_height05',[54,'HIGHER_BETTER','เด็ก 0–5 ปี สูงดีสมส่วน','67e41dbb1ce5d844d49f6b7b10e30d01']],
 ['s_nutrition_10',[10,'LOWER_BETTER','เด็ก 0–5 ปี มีภาวะเตี้ย','7190b07ced690add4560887aa2bff5ac']],
 ['s_thin05',[5,'LOWER_BETTER','เด็ก 0–5 ปี มีภาวะผอม','4067e70ea9a7b37cb6ecc32ec3bd686b']],
 ['s_obesity05',[10,'LOWER_BETTER','เด็ก 0–5 ปี มีภาวะเริ่มอ้วนและอ้วน','d448e02a391064fe1ae015c7f8d3b26c']],
 ['s_postnatal',[85,'HIGHER_BETTER','ดูแลหลังคลอดครบ 3 ครั้ง • เกณฑ์รอบ 12 เดือน']],
 ['s_child',[7,'LOWER_BETTER','ทารกแรกเกิดน้ำหนักต่ำกว่า 2,500 กรัม']],
 ['s_kpi_childdev1',[90,'HIGHER_BETTER','คัดกรองพัฒนาการเมื่ออายุ 9, 18, 30, 42 และ 60 เดือน']],
 ['s_kpi_childdev2',[30,'HIGHER_BETTER','เด็กสงสัยล่าช้าและส่งต่อทันที เทียบกับเด็กที่ได้รับการคัดกรองทั้งหมด']],
 ['s_kpi_childdev3',[100,'HIGHER_BETTER','ติดตามเด็กที่สงสัยพัฒนาการล่าช้าภายใน 30 วัน']],
 ['s_ferrous6_5',[80,'HIGHER_BETTER','เด็ก 6 เดือนถึง 5 ปีได้รับยาน้ำเสริมธาตุเหล็ก']],
 ['s_kpi_food',[60,'HIGHER_BETTER','กินนมแม่อย่างเดียวในช่วงอายุต่ำกว่า 6 เดือน สำรวจเมื่อครบ 6 เดือน']]
]);
export function heatmapKpi(raw,year,period='all'){
 const k=managementKpi(raw,year,period);
 if(+year!==2570||k.target!=null||!k.definition_verified)return k;
 const match=comparisons.get(k.table);
 if(!match)return k;
 const [target,direction,description,reportId]=match;
 if(reportId){
  if(!/^q[1-4]$/.test(period)||k.metric_kind!=='count_events')return k;
  const prefix=k.table==='s_nutrition_10'?'1_q':'q';
  if(k.report_id!==reportId||k.quarter_numerator_prefix!=='result'+prefix||k.quarter_denominator_prefix!=='target'+prefix)return k;
 }
 if(!reportId&&k.metric_kind!=='rate')return k;
 return {...k,metric_kind:'rate',unit:'%',hdcTarget:k.target,target,direction,jreport:description,strictMinimum:k.table==='s_kpi_childdev1',assessmentUnavailable:false};
}
export function heatmapStatus(k,r){
 const status=kpiStatus(r.value,k,r);

 if(!k.jreport||status.key!=='small')return status;
 // Retain the small-sample status and exclusion from rankings.
 const meets=k.direction==='LOWER_BETTER'?r.numerator*100<=k.target*r.denominator:k.strictMinimum?r.numerator*100>k.target*r.denominator:r.numerator*100>=k.target*r.denominator;
 return {...status,text:(meets?'ถึงเกณฑ์':'ยังไม่ถึงเกณฑ์')+' · ข้อมูลน้อย'};
}
