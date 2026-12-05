import {escapeHtml as e,formatSourceDate,monthsForPeriod,normalizeCode,number,sum} from '../utils/core.js';
import {reportHash} from '../utils/hdc-report-navigation.js';

const stages=[
 {label:'ผู้ป่วยรายใหม่',reports:['s_dm_incidence','s_ht_incidence']},
 {label:'ผู้ป่วยในเขตรับผิดชอบ',reports:['s_dm_pop_age','s_ht_pop_age']},
 {label:'ผู้ป่วยควบคุมโรคไม่ได้',reports:['s_dm_control','s_ht_control']}
];

export function ncdStageCount(rows,fields){
 const values=rows.flatMap(row=>fields.map(field=>number(row[field])));
 const valid=values.filter(value=>Number.isSafeInteger(value)&&value>=0);
 return {value:sum(valid),partial:valid.length!==values.length};
}

export function ncdUncontrolledCount(rows,measuredField){
 const counts=rows.map(row=>{
  const measured=number(row[measuredField]);
  const controlled=number(row.result);
  return Number.isSafeInteger(measured)&&Number.isSafeInteger(controlled)&&controlled>=0&&measured>=controlled
   ?measured-controlled:null;
 });
 return {value:sum(counts),partial:counts.some(count=>count===null)};
}

export function ncdStageTable({datasets,control,facilities,year,period,facility}){
 const units=facilities.filter(unit=>unit.active&&unit.area_unit&&(facility==='all'||unit.facility_code===facility));
 const periodFields=period==='all'?['result']:monthsForPeriod(period).map(month=>'result'+String(month).padStart(2,'0'));
 const columns=stages.flatMap(({reports},stage)=>reports.map((table,index)=>{
  const data=stage===2?control[table]:datasets?.[table+'|'+year];
  const fields=stage===1?[1,2,3,4,5].map(group=>'result_group'+group):periodFields;
  const rows=data?.rows??[];
  return {table,data,stage,disease:index===0?'เบาหวาน':'ความดันโลหิตสูง',counts:units.map(unit=>{
   const unitRows=rows.filter(row=>normalizeCode(row.hospcode)===unit.facility_code);
   return stage===2?ncdUncontrolledCount(unitRows,index===0?'hba1c':'bp'):ncdStageCount(unitRows,fields);
  })};
 }));
 const fmt=new Intl.NumberFormat('th-TH');
 const tone=stage=>` data-stage="${stage}"`;
 const cell=({value,partial})=>value===null?'—':fmt.format(value)+(partial?' <small>ข้อมูลไม่ครบ</small>':'');
 const headers=columns.map(({table,data,disease,stage})=>`<th scope="col"${tone(stage)}><a href="${e(reportHash({table,year,facility}))}">${disease}</a>${data?.source_date?`<br><small>${e(formatSourceDate(data.source_date))}${data.stale?' · ข้อมูลล่าสุดที่มี':''}</small>`:''}</th>`).join('');
 const stageHeaders=stages.map(({label},stage)=>`<th scope="colgroup" colspan="2"${tone(stage)}>${label}</th>`).join('');
 const body=units.map((unit,index)=>`<tr><th scope="row">${e(unit.short_name)}</th>${columns.map(col=>`<td${tone(col.stage)}>${cell(col.counts[index])}</td>`).join('')}</tr>`).join('');
 const totals=columns.map(({counts,stage})=>`<td${tone(stage)}>${cell({value:sum(counts.map(c=>c.value)),partial:counts.some(c=>c.partial||c.value===null)})}</td>`).join('');
 if(!units.length)return '<p>หน่วยที่เลือกไม่มีพื้นที่รับผิดชอบสำหรับรายงานชุดนี้</p>';
 return `<div class="table-wrap"><table class="ncd-stage-table"><thead><tr><th scope="col" rowspan="2">หน่วยบริการ</th>${stageHeaders}</tr><tr>${headers}</tr></thead><tbody>${body}<tr class="ncd-stage-total"><th scope="row">รวมค่าที่มี</th>${totals}</tr></tbody></table></div><p class="subtle">จำนวนคน • รายใหม่ใช้ช่วงเวลาที่เลือก • ผู้ป่วยในเขตรับผิดชอบและผลควบคุมโรคใช้ข้อมูลสะสมของปีที่เลือก • ควบคุมไม่ได้ = ผู้มีผลตรวจตามเกณฑ์รายงาน ลบผู้ควบคุมได้ (เบาหวาน: hba1c − result, ความดัน: bp − result สำหรับผู้วัดอย่างน้อย 2 ครั้ง) • — หมายถึงไม่มีข้อมูล</p>`;
}
