import {escapeHtml as e,formatSourceDate,monthsForPeriod,normalizeCode,number,sum} from '../utils/core.js';
import {reportHash} from '../utils/hdc-report-navigation.js';

const stages=[
 {label:'ผู้ป่วยรายใหม่',reports:['s_dm_incidence','s_ht_incidence']},
 {label:'ผู้ป่วยในเขตรับผิดชอบ',reports:['s_dm_pop_age','s_ht_pop_age']},
 {label:'ผลการควบคุมโรค',reports:['s_dm_control','s_ht_control']}
];

export function ncdStageCount(rows,fields){
 const values=rows.flatMap(row=>fields.map(field=>number(row[field])));
 const valid=values.filter(value=>Number.isSafeInteger(value)&&value>=0);
 return {value:sum(valid),partial:valid.length!==values.length};
}

export function ncdControlSummary(rows,measuredField){
 const pairs=rows.map(row=>{
  const valid=value=>Number.isSafeInteger(value)&&value>=0;
  const measured=number(row[measuredField]);
  const controlled=number(row.result);
  const target=number(row.target);
  const evaluated=valid(measured)&&valid(controlled)&&measured>=controlled;
  return {measured:evaluated?measured:null,controlled:evaluated?controlled:null,
   unmeasured:valid(target)&&valid(measured)&&target>=measured?target-measured:null};
 });
 return totalControl(pairs);
}

function totalControl(rows){
 const measured=sum(rows.map(row=>row.measured));
 const controlled=sum(rows.map(row=>row.controlled));
 return {measured,controlled,uncontrolled:measured===null?null:measured-controlled,
  unmeasured:sum(rows.map(row=>row.unmeasured)),
  partial:rows.some(row=>row.partial||row.measured===null||row.unmeasured===null)};
}

export function ncdStageTable({datasets,control,facilities,year,period,facility,stageIndex=2,diseaseIndex=0}){
 const units=facilities.filter(unit=>unit.active&&unit.area_unit&&(facility==='all'||unit.facility_code===facility));
 const periodFields=period==='all'?['result']:monthsForPeriod(period).map(month=>'result'+String(month).padStart(2,'0'));
 const columns=stages.flatMap(({reports},stage)=>reports.map((table,index)=>{
  const data=stage===2?control[table]:datasets?.[table+'|'+year];
  const fields=stage===1?[1,2,3,4,5].map(group=>'result_group'+group):periodFields;
  const rows=data?.rows??[];
  return {table,data,stage,disease:index===0?'เบาหวาน':'ความดันโลหิตสูง',counts:units.map(unit=>{
   const unitRows=rows.filter(row=>normalizeCode(row.hospcode)===unit.facility_code);
   return stage===2?ncdControlSummary(unitRows,index===0?'hba1c':'bp'):ncdStageCount(unitRows,fields);
  })};
 }));
 const fmt=new Intl.NumberFormat('th-TH');
 const tone=stage=>` data-stage="${stage}"`;
 const cell=({value,partial})=>value===null?'—':fmt.format(value)+(partial?' <small>ข้อมูลไม่ครบ</small>':'');
 const percentFormat=new Intl.NumberFormat('th-TH',{style:'percent',maximumFractionDigits:1});
 const controlCell=result=>{
  if([result.measured,result.unmeasured].every(value=>value===null))return '—';
  const ratio=value=>result.measured===null?'—':fmt.format(value)+' / '+fmt.format(result.measured)+(result.measured>0?' ('+percentFormat.format(value/result.measured)+')':'');
  return `<dl class="ncd-control-values"><div class="ncd-control-pass"><dt>คุมได้</dt><dd>${ratio(result.controlled)}</dd></div><div class="ncd-control-low"><dt>คุมไม่ได้</dt><dd>${ratio(result.uncontrolled)}</dd></div><div><dt>ยังไม่มีผลตรวจตามเกณฑ์</dt><dd>${result.unmeasured===null?'—':fmt.format(result.unmeasured)+' คน'}</dd></div></dl>${result.partial?'<small>ข้อมูลไม่ครบ</small>':''}`;
 };
 const column=columns[stageIndex*2+diseaseIndex]??columns[4];
 const selectedStage=column.stage;
 const values=column.counts;
 const aggregate=selectedStage===2?totalControl(values):{
  value:sum(values.map(row=>row.value)),partial:values.some(row=>row.value===null||row.partial)
 };
 const max=Math.max(1,...values.map(row=>row.value??0));
 const format=value=>value===null?'—':fmt.format(value);
 const graphRow=(unit,result)=>{
  if(selectedStage!==2){
   const track=result.value===null?'':`<span style="width:${result.value/max*100}%"></span>`;
   return `<li><strong>${e(unit)}</strong><div class="ncd-graph-track" aria-hidden="true">${track}</div><span>${cell(result)}</span></li>`;
  }
  const share=result.measured>0?result.controlled/result.measured:null;
  const track=share===null?'':`<span class="ncd-graph-pass" style="width:${share*100}%"></span><span class="ncd-graph-low" style="width:${(1-share)*100}%"></span>`;
  const rate=value=>share===null?'—':percentFormat.format(value/result.measured);
  return `<li><strong>${e(unit)}</strong><div class="ncd-graph-track" aria-hidden="true">${track}</div><span><span class="ncd-control-pass">คุมได้ ${rate(result.controlled)}</span> · <span class="ncd-control-low">คุมไม่ได้ ${rate(result.uncontrolled)}</span><small>มีผล ${format(result.measured)} · ยังไม่มีผลตามเกณฑ์ ${format(result.unmeasured)}${result.partial?' · ข้อมูลไม่ครบ':''}</small></span></li>`;
 };
 const options=(items,selected)=>items.map((label,index)=>`<option value="${index}"${index===selected?' selected':''}>${label}</option>`).join('');
 const graph=`<div class="controls ncd-graph-controls"><label>ชุดข้อมูล<select id="ncd-graph-stage">${options(stages.map(stage=>stage.label),selectedStage)}</select></label><label>โรค<select id="ncd-graph-disease">${options(['เบาหวาน','ความดันโลหิตสูง'],diseaseIndex)}</select></label></div><div class="ncd-unit-graph"${tone(selectedStage)}><ul aria-label="${e(stages[selectedStage].label+' '+column.disease)}">${units.map((unit,index)=>graphRow(unit.short_name,values[index])).join('')}${graphRow('รวมค่าที่มี',aggregate)}</ul></div><p class="subtle"><a href="${e(reportHash({table:column.table,year,facility}))}">เปิดรายงาน HDC</a>${column.data?.source_date?' · '+e(formatSourceDate(column.data.source_date))+(column.data.stale?' · ข้อมูลล่าสุดที่มี':''):''}${selectedStage===2?' · ร้อยละคิดจากผู้มีผลตามเกณฑ์':' · จำนวนคน'}</p>`;
 const headers=columns.map(({table,data,disease,stage})=>`<th scope="col"${tone(stage)}><a href="${e(reportHash({table,year,facility}))}">${disease}</a>${data?.source_date?`<br><small>${e(formatSourceDate(data.source_date))}${data.stale?' · ข้อมูลล่าสุดที่มี':''}</small>`:''}</th>`).join('');
 const stageHeaders=stages.map(({label},stage)=>`<th scope="colgroup" colspan="2"${tone(stage)}>${label}</th>`).join('');
 const body=units.map((unit,index)=>`<tr><th scope="row">${e(unit.short_name)}</th>${columns.map(col=>`<td${tone(col.stage)}>${col.stage===2?controlCell(col.counts[index]):cell(col.counts[index])}</td>`).join('')}</tr>`).join('');
 const totals=columns.map(({counts,stage})=>`<td${tone(stage)}>${stage===2?controlCell(totalControl(counts)):cell({value:sum(counts.map(c=>c.value)),partial:counts.some(c=>c.partial||c.value===null)})}</td>`).join('');
 if(!units.length)return '<p>หน่วยที่เลือกไม่มีพื้นที่รับผิดชอบสำหรับรายงานชุดนี้</p>';
 return `${graph}<details class="ncd-stage-details"><summary>ดูตารางตัวเลขรายหน่วย</summary><div class="table-wrap"><table class="ncd-stage-table"><thead><tr><th scope="col" rowspan="2">หน่วยบริการ</th>${stageHeaders}</tr><tr>${headers}</tr></thead><tbody>${body}<tr class="ncd-stage-total"><th scope="row">รวมค่าที่มี</th>${totals}</tr></tbody></table></div><p class="subtle">จำนวนคน • รายใหม่ใช้ช่วงเวลาที่เลือก • ผู้ป่วยในเขตรับผิดชอบและผลควบคุมโรคใช้ข้อมูลสะสมของปีที่เลือก • คุมได้และคุมไม่ได้คิดร้อยละจากผู้มีผลตรวจตามเกณฑ์เดียวกัน (เบาหวาน: ผล HbA1c, ความดัน: วัดอย่างน้อย 2 ครั้ง) • จำนวนที่ยังไม่มีผลตรวจตามเกณฑ์ใช้ยอดผู้ป่วยจากรายงานควบคุมโรคฉบับเดียวกันหักจำนวนผู้มีผลตรวจ • — หมายถึงไม่มีข้อมูล</p></details>`;
}
