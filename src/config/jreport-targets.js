import {managementKpi} from './confirmed-targets.js';
import {kpiStatus} from '../utils/core.js';

// kelang-health/j-report with administrator-confirmed DSPM targets for FY2570
// includes/kpi_official_targets.php + report mapping in kpi_target_cards.php
const comparisons=new Map([
 ['s_postnatal',[85,'HIGHER_BETTER','ดูแลหลังคลอดครบ 3 ครั้ง • เกณฑ์รอบ 12 เดือน']],
 ['s_child',[7,'LOWER_BETTER','ทารกแรกเกิดน้ำหนักต่ำกว่า 2,500 กรัม']],
 ['s_kpi_childdev1',[90,'HIGHER_BETTER','คัดกรองพัฒนาการเมื่ออายุ 9, 18, 30, 42 และ 60 เดือน']],
 ['s_kpi_childdev2',[30,'HIGHER_BETTER','เด็กสงสัยล่าช้าและส่งต่อทันที เทียบกับเด็กที่ได้รับการคัดกรองทั้งหมด']],
 ['s_kpi_childdev3',[100,'HIGHER_BETTER','ติดตามเด็กที่สงสัยพัฒนาการล่าช้าภายใน 30 วัน']],
 ['s_ferrous6_5',[80,'HIGHER_BETTER','เด็ก 6 เดือนถึง 5 ปีได้รับยาน้ำเสริมธาตุเหล็ก']],
 ['s_kpi_food',[60,'HIGHER_BETTER','กินนมแม่อย่างเดียวในช่วงอายุต่ำกว่า 6 เดือน สำรวจเมื่อครบ 6 เดือน']]
]);
export function heatmapKpi(raw,year){
 const k=managementKpi(raw,year);
 if(+year!==2570||k.target!=null||k.metric_kind!=='rate'||!k.definition_verified)return k;
 const match=comparisons.get(k.table);
 if(!match)return k;
 const [target,direction,description]=match;
 return {...k,hdcTarget:k.target,target,direction,jreport:description,strictMinimum:k.table==='s_kpi_childdev1',assessmentUnavailable:false};
}
export function heatmapStatus(k,r){
 const status=kpiStatus(r.value,k,r);

 if(!k.jreport||status.key!=='small')return status;
 // Retain the small-sample status and exclusion from rankings.
 const meets=k.direction==='LOWER_BETTER'?r.numerator*100<=k.target*r.denominator:k.strictMinimum?r.numerator*100>k.target*r.denominator:r.numerator*100>=k.target*r.denominator;
 return {...status,text:(meets?'ถึงเกณฑ์':'ยังไม่ถึงเกณฑ์')+' · ข้อมูลน้อย'};
}
