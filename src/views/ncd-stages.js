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

function ncdStageModel({datasets,control,facilities,year,period,facility}){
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
 return {units,columns};
}

const totalCount=counts=>({value:sum(counts.map(c=>c.value)),partial:counts.some(c=>c.partial||c.value===null)});
const rate=(part,base)=>base>0?part/base:null;
export function ncdStageExport(context){
 const {units,columns}=ncdStageModel(context);
 return units.flatMap((unit,index)=>columns.map(({table,data,stage,disease,counts})=>{
  const c=counts[index];
  const coverage=rate(c.measured,c.measured==null||c.unmeasured==null?null:c.measured+c.unmeasured);
  const pct=value=>value===null?null:Number((value*100).toFixed(1));
  return {facility_code:unit.facility_code,facility_name:unit.short_name,year:context.year,
   period:stage===0?context.period:'all',report:table,source_date:data?.source_date??null,stage:stages[stage].label,disease,
   count:c.value??null,measured:c.measured??null,controlled:c.controlled??null,uncontrolled:c.uncontrolled??null,
   no_eligible_result:c.unmeasured??null,coverage_pct:pct(coverage),controlled_pct:pct(rate(c.controlled,c.measured)),
   uncontrolled_pct:pct(rate(c.uncontrolled,c.measured)),
   status:stage===2?(c.measured===null&&c.unmeasured===null?'ไม่มีข้อมูล':c.partial?'ข้อมูลไม่ครบ':'มีข้อมูล'):(c.value===null?'ไม่มีข้อมูล':c.partial?'ข้อมูลไม่ครบ':'มีข้อมูล'),
   stale:Boolean(data?.stale)};
 }));
}

export function ncdStageTable(context){
 const {year,facility,stageIndex=2,diseaseIndex=0,sort='unmeasured'}=context;
 const {units,columns}=ncdStageModel(context);
 const fmt=new Intl.NumberFormat('th-TH');
 const tone=stage=>` data-stage="${stage}"`;
 const cell=({value,partial})=>value===null?'—':fmt.format(value)+(partial?' <small>ข้อมูลไม่ครบ</small>':'');
 const percentFormat=new Intl.NumberFormat('th-TH',{style:'percent',maximumFractionDigits:1});
 const controlCell=result=>{
  if([result.measured,result.unmeasured].every(value=>value===null))return '—';
  const ratio=value=>result.measured===null?'—':fmt.format(value)+' / '+fmt.format(result.measured)+(result.measured>0?' ('+percentFormat.format(value/result.measured)+')':'');
  return `<dl class="ncd-control-values"><div class="ncd-control-pass"><dt>คุมได้</dt><dd>${ratio(result.controlled)}</dd></div><div class="ncd-control-low"><dt>คุมไม่ได้</dt><dd>${ratio(result.uncontrolled)}</dd></div><div><dt>ยังไม่มีผลตรวจตามเกณฑ์</dt><dd>${result.unmeasured===null?'—':fmt.format(result.unmeasured)+' คน'}</dd></div></dl>${result.partial?'<small>ข้อมูลไม่ครบ</small>':''}`;
 };
 const overview=stages.map(({label},stage)=>`<section class="ncd-overview-card"${tone(stage)}><h3>${label}</h3>${columns.filter(col=>col.stage===stage).map(({disease,counts})=>{
  if(stage!==2)return `<p class="ncd-overview-count"><span>${disease}</span><strong>${cell(totalCount(counts))}</strong></p>`;
  const result=totalControl(counts);
  const coverage=rate(result.measured,result.measured==null||result.unmeasured==null?null:result.measured+result.unmeasured);
  const percent=value=>value===null?'—':percentFormat.format(value);
  const share=rate(result.controlled,result.measured);
  const track=(className,segments)=>`<div class="ncd-graph-track ${className}" aria-hidden="true">${segments}</div>`;
  return `<div class="ncd-overview-control"><strong>${disease}</strong><small>มีผลตามเกณฑ์ ${coverage===null?'—':fmt.format(result.measured)+' / '+fmt.format(result.measured+result.unmeasured)+' ('+percent(coverage)+')'}</small>${coverage===null?'':track('ncd-overview-coverage',`<span style="width:${coverage*100}%"></span>`)}${share===null?'':track('',`<span class="ncd-graph-pass" style="width:${share*100}%"></span><span class="ncd-graph-low" style="width:${(1-share)*100}%"></span>`)}<small class="ncd-control-pass">คุมได้ ${percent(rate(result.controlled,result.measured))}</small><small class="ncd-control-low">คุมไม่ได้ ${percent(rate(result.uncontrolled,result.measured))}</small><small>ยังไม่มีผลตามเกณฑ์ ${result.unmeasured===null?'—':fmt.format(result.unmeasured)} คน${result.partial?' · ข้อมูลไม่ครบ':''}</small></div>`;
 }).join('')}</section>`).join('');
 const column=columns[stageIndex*2+diseaseIndex]??columns[4];
 const selectedStage=column.stage;
 const values=column.counts;
 const aggregate=selectedStage===2?totalControl(values):{
  value:sum(values.map(row=>row.value)),partial:values.some(row=>row.value===null||row.partial)
 };
 const max=Math.max(1,...values.map(row=>row.value??0));
 const format=value=>value===null?'—':fmt.format(value);
 const graphRow=(unit,result,isTotal=false)=>{
  if(selectedStage!==2){
   const track=result.value===null?'':`<span style="width:${result.value/max*100}%"></span>`;
   return `<li><strong>${e(unit)}</strong><div class="ncd-graph-track" aria-hidden="true">${track}</div><span>${cell(result)}</span></li>`;
  }
  const share=result.measured>0?result.controlled/result.measured:null;
  const track=share===null?'':`<span class="ncd-graph-pass" style="width:${share*100}%"></span><span class="ncd-graph-low" style="width:${(1-share)*100}%"></span>`;
  const rate=value=>share===null?'—':percentFormat.format(value/result.measured);
  return `<li>${isTotal?`<strong>${e(unit)}</strong>`:`<details><summary>${e(unit)}</summary>${controlCell(result)}</details>`}<div class="ncd-graph-track" aria-hidden="true">${track}</div><span><span class="ncd-control-pass">คุมได้ ${rate(result.controlled)}</span> · <span class="ncd-control-low">คุมไม่ได้ ${rate(result.uncontrolled)}</span><small>มีผล ${format(result.measured)} · ยังไม่มีผลตามเกณฑ์ ${format(result.unmeasured)}${result.partial?' · ข้อมูลไม่ครบ':''}</small></span></li>`;
 };
 const options=(items,selected)=>items.map((label,index)=>`<option value="${index}"${index===selected?' selected':''}>${label}</option>`).join('');
 const ordered=units.map((unit,index)=>({unit,result:values[index]}));
 if(selectedStage===2)ordered.sort((a,b)=>(b.result[sort]??-1)-(a.result[sort]??-1));
 const sorts=selectedStage===2?`<label>เรียงหน่วย<select id="ncd-graph-sort"><option value="unmeasured" ${sort==='unmeasured'?'selected':''}>ยังไม่มีผลตามเกณฑ์มากที่สุด</option><option value="uncontrolled" ${sort==='uncontrolled'?'selected':''}>คุมไม่ได้มากที่สุด</option></select></label>`:'';
 const graph=`<div class="controls ncd-graph-controls"><label>ชุดข้อมูล<select id="ncd-graph-stage">${options(stages.map(stage=>stage.label),selectedStage)}</select></label><label>โรค<select id="ncd-graph-disease">${options(['เบาหวาน','ความดันโลหิตสูง'],diseaseIndex)}</select></label>${sorts}</div><div class="ncd-unit-graph"${tone(selectedStage)}><ul aria-label="${e(stages[selectedStage].label+' '+column.disease)}">${ordered.map(({unit,result})=>graphRow(unit.short_name,result)).join('')}${graphRow('รวมค่าที่มี',aggregate,true)}</ul></div><p class="subtle"><a href="${e(reportHash({table:column.table,year,facility}))}">เปิดรายงาน HDC</a>${column.data?.source_date?' · '+e(formatSourceDate(column.data.source_date))+(column.data.stale?' · ข้อมูลล่าสุดที่มี':''):''}${selectedStage===2?' · ร้อยละคิดจากผู้มีผลตามเกณฑ์':' · จำนวนคน'}</p>`;
 const headers=columns.map(({table,data,disease,stage})=>`<th scope="col"${tone(stage)}><a href="${e(reportHash({table,year,facility}))}">${disease}</a>${data?.source_date?`<br><small>${e(formatSourceDate(data.source_date))}${data.stale?' · ข้อมูลล่าสุดที่มี':''}</small>`:''}</th>`).join('');
 const stageHeaders=stages.map(({label},stage)=>`<th scope="colgroup" colspan="2"${tone(stage)}>${label}</th>`).join('');
 const body=units.map((unit,index)=>`<tr><th scope="row">${e(unit.short_name)}</th>${columns.map(col=>`<td${tone(col.stage)}>${col.stage===2?controlCell(col.counts[index]):cell(col.counts[index])}</td>`).join('')}</tr>`).join('');
 const totals=columns.map(({counts,stage})=>`<td${tone(stage)}>${stage===2?controlCell(totalControl(counts)):cell({value:sum(counts.map(c=>c.value)),partial:counts.some(c=>c.partial||c.value===null)})}</td>`).join('');
 if(!units.length)return '<p>หน่วยที่เลือกไม่มีพื้นที่รับผิดชอบสำหรับรายงานชุดนี้</p>';
 return `<div class="ncd-overview-grid">${overview}</div>${graph}<button type="button" id="ncd-stage-csv">ส่งออก CSV ตามตัวกรอง</button><details class="ncd-stage-details"><summary>ดูตารางตัวเลขรายหน่วย</summary><div class="table-wrap"><table class="ncd-stage-table"><thead><tr><th scope="col" rowspan="2">หน่วยบริการ</th>${stageHeaders}</tr><tr>${headers}</tr></thead><tbody>${body}<tr class="ncd-stage-total"><th scope="row">รวมค่าที่มี</th>${totals}</tr></tbody></table></div><p class="subtle">จำนวนคน • รายใหม่ใช้ช่วงเวลาที่เลือก • ผู้ป่วยในเขตรับผิดชอบและผลควบคุมโรคใช้ข้อมูลสะสมของปีที่เลือก • คุมได้และคุมไม่ได้คิดร้อยละจากผู้มีผลตรวจตามเกณฑ์เดียวกัน (เบาหวาน: ผล HbA1c, ความดัน: วัดอย่างน้อย 2 ครั้ง) • จำนวนที่ยังไม่มีผลตรวจตามเกณฑ์ใช้ยอดผู้ป่วยจากรายงานควบคุมโรคฉบับเดียวกันหักจำนวนผู้มีผลตรวจ • — หมายถึงไม่มีข้อมูล</p></details>`;
}
