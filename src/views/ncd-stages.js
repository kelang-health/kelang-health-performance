import {escapeHtml as e,formatSourceDate,monthsForPeriod,normalizeCode,number,sum} from '../utils/core.js';
import {reportHash} from '../utils/hdc-report-navigation.js';

const stages=[
 {label:'คัดกรอง',reports:['s_dm_screen_risk','s_ht_screen_risk']},
 {label:'ผู้ป่วยรายใหม่',reports:['s_dm_incidence','s_ht_incidence']},
 {label:'ผู้ป่วยในเขตรับผิดชอบ',reports:['s_dm_pop_age','s_ht_pop_age']}
];

export function ncdStageCount(rows,fields){
 const values=rows.flatMap(row=>fields.map(field=>number(row[field])));
 const valid=values.filter(value=>Number.isSafeInteger(value)&&value>=0);
 return {value:sum(valid),partial:valid.length!==values.length};
}

export function ncdStageTable({datasets,screening,facilities,year,period,facility}){
 const units=facilities.filter(unit=>unit.active&&unit.area_unit&&(facility==='all'||unit.facility_code===facility));
 const periodFields=period==='all'?['result']:monthsForPeriod(period).map(month=>'result'+String(month).padStart(2,'0'));
 const columns=stages.flatMap(({reports},stage)=>reports.map((table,index)=>{
  const data=stage===0?screening[table]:datasets?.[table+'|'+year];
  const fields=stage===2?[1,2,3,4,5].map(group=>'result_group'+group):periodFields;
  const rows=data?.rows??[];
  return {table,data,disease:index===0?'เบาหวาน':'ความดันโลหิตสูง',counts:units.map(unit=>ncdStageCount(rows.filter(row=>normalizeCode(row.hospcode)===unit.facility_code),fields))};
 }));
 const fmt=new Intl.NumberFormat('th-TH');
 const cell=({value,partial})=>value===null?'—':fmt.format(value)+(partial?' <small>ข้อมูลไม่ครบ</small>':'');
 const headers=columns.map(({table,data,disease})=>`<th scope="col"><a href="${e(reportHash({table,year,facility}))}">${disease}</a>${data?.source_date?`<br><small>${e(formatSourceDate(data.source_date))}${data.stale?' · ข้อมูลล่าสุดที่มี':''}</small>`:''}</th>`).join('');
 const stageHeaders=stages.map(({label})=>`<th scope="colgroup" colspan="2">${label}</th>`).join('');
 const body=units.map((unit,index)=>`<tr><th scope="row">${e(unit.short_name)}</th>${columns.map(col=>`<td>${cell(col.counts[index])}</td>`).join('')}</tr>`).join('');
 const totals=columns.map(({counts})=>`<td>${cell({value:sum(counts.map(c=>c.value)),partial:counts.some(c=>c.partial||c.value===null)})}</td>`).join('');
 if(!units.length)return '<p>หน่วยที่เลือกไม่มีพื้นที่รับผิดชอบสำหรับรายงานชุดนี้</p>';
 return `<div class="table-wrap"><table><thead><tr><th scope="col" rowspan="2">หน่วยบริการ</th>${stageHeaders}</tr><tr>${headers}</tr></thead><tbody>${body}<tr><th scope="row">รวมค่าที่มี</th>${totals}</tr></tbody></table></div><p class="subtle">จำนวนคน • คัดกรองและรายใหม่ใช้ช่วงเวลาที่เลือกเมื่อ HDC มีฟิลด์รองรับ • ผู้ป่วยในเขตรับผิดชอบใช้ยอดปีงบประมาณจากทั้ง 5 กลุ่มอายุ • แต่ละช่วงใช้คนละนิยาม จึงไม่ใช้คำนวณอัตราเปลี่ยนผ่าน • — หมายถึงไม่มีข้อมูล</p>`;
}
