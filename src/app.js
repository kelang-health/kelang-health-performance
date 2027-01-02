import {renderReview,reviewNav,filterReview} from './views/area-review.js?v=1.178';
import {ageRows,mmrResults} from './utils/mmr.js';
import {heatmapKpi} from './config/jreport-targets.js?v=1.180';
import {confirmedTarget} from './config/confirmed-targets.js?v=1.148';
import {mountTransfers} from './views/transfers.js?v=1.175';
import {canView as canViewTransfer} from './staff/spending/core.js';
import {budgetNotice} from './views/finance-notice.js';
import {fetchSummary,maxFetchHours} from './utils/snapshot-health.js';
import {ncdHistoryMetrics,ncdHistoryKpi,ncdHistoryView,ncdAnnualPoints} from './views/ncd-history.js';
import {metricNote} from './utils/kpi-metric-kind.js';
import {kpiForYear,comparableFormulas,legacyFiscalYear} from './utils/kpi-versions.js';
import {noComparison,pairedPeriods,pointRecords} from './utils/kpi-comparison.js';
import {runChart} from './charts/kpi-run.js';
import {guardNumberInputs} from './utils/number-input.js?v=1.184';
import {startedMonths,thaiToday,periodStarted} from './utils/fiscal-progress.js?v=1.183';
import {isRate,isSmallSample,wilson95,intervalCrossesTarget} from './utils/kpi-statistics.js';
import {min_denominator} from './config/kpi-policy.js';
import {kpiFunnel} from './charts/kpi-funnel.js';
import {districtName,districtResult,provinceResult} from './utils/province.js?v=1.198';
import {comparisonCharts,provinceTable} from './views/area-province.js?v=1.198';
import {bars as reportBars,chartBlock} from './charts/report-bars.js?v=1.193';
import {renderCancer} from './views/area-cancer.js?v=1.193';
import {renderPrevalence,renderHepatitis,renderLiver} from './views/cancer-page.js?v=1.193';
import {areaBars} from './charts/area-bars.js?v=1.176';
import {gapToTarget,prioritizeGaps} from './utils/kpi-gap.js';
import {cycleModel,cycleTables} from './utils/ncd-cycle.js?v=1.191';
import {diseaseReports,protectedReports,summarizeDisease,topicOf,topics} from './utils/disease.js?v=1.197';
import {fetchOriginal} from './api/hdc/original.js?v=1.197';
import {reportRows} from './utils/hdc-report-fields.js?v=1.194';
import {hasHidden,hidesNumbers,originalBar} from './views/original-numbers.js?v=1.197';
import {diseaseView as diseasePanels,topicIcons} from './views/disease.js?v=1.197';
import {cycleView} from './views/ncd-cycle.js?v=1.193';
import {ncdStageTable,ncdStageExport} from './views/ncd-stages.js?v=1.126';
import {manageMenu,sessionIdentity,renderSessionIdentity} from './views/manage-ui.js';
import {icon,statusIcon} from './utils/ui-icons.js?v=1.196';
import {countOverviewKpis,overviewProgress,overviewKpiGroups,headlineKpis,latestOverviewMetric} from './views/overview-ui.js?v=1.131';
import {renderOverviewKpis,spendingAsOf,yearIncomplete} from './views/overview-kpi.js?v=1.181';
import {populationComparison,populationReportTable} from './utils/population-comparison.js?v=1.113';
import {summarizeAreaKpis, renderAreaKpiSummary} from './views/area-kpi-summary.js?v=1.181';
import {groupHdcReports, mergeHdcReports, reportHash} from './utils/hdc-report-navigation.js?v=1.180';
import {renderHdcReports} from './views/hdc-reports.js?v=1.197';
import {createAnnualEntry} from './annual-entry/controller.js?v=1.181';
import {createSpendingHistory} from './spending-history/controller.js';
import {createSpendingController} from './staff/spending/controller.js?v=1.189';
import {cloudExchange} from './staff/exchange-cloud.js';
import {createLeaveController} from './staff/leave/controller.js';
import {assertReadyDocument,expectedDocumentRevision,documentListFields,checkNewAnnualDocument,staffDocumentSaveError} from './staff/document-workflow.js';
import {filterHash,keepsFilters,usesCategory,usesScope,categoryFor} from './utils/filter-state.js?v=1.192';
import {mainYearKey,primaryYear,initialYear} from './utils/main-year.js?v=1.180';
import {mountSessionTimeouts} from './session-timeouts.js';
import {cdView} from './charts/cd.js';
import {ncdView,ncdHdcComparison} from './charts/ncd.js';
import {unitsView,parseUnitHash} from './units/units.js';
import {personnelView,mountPersonnel,unitPersonnel} from './personnel/personnel.js';
import {closeSidebar} from './sidebar.js?v=1.116';
import {groupRoutes} from './config/navigation.js?v=1.192';
import {statusTone} from './utils/status-tone.js?v=1.182';
import {publicationKey,publicationSetting,dataStatus,shouldPublish} from './utils/kpi-publication.js';
import {release,credit} from './config/release.js?v=1.198';
import {runtime} from './config/runtime.js';
import {request} from './api/request.js';
import {loadProfile,rest,readAll,login,logout,currentSession,refreshSession,onSession} from './api/supabase/client.js';
import {fetchGroup,fetchHdc} from './api/hdc/client.js';
import {number,sum,monthsForPeriod,fiscalYear,fiscalMonths,monthNames,eligible,percent,kpiStatus,facilityResults,organization,normalizeCode,sourceDate,periodMatches,ncdSummary,formatSourceDate,escapeHtml as e} from './utils/core.js?v=1.180';
import {bars,columnChart} from './charts/charts.js';
import {renderStaffWorkspace,renderDocumentForm,documentPayload,printableDocument,printableCertificate,preparePrintableDocument,templateByCode} from './staff/documents.js';
const $=id=>document.getElementById(id);
const fmt=(v,d=0)=>v===null||v===undefined?'—':Number(v).toLocaleString('th-TH',{minimumFractionDigits:d,maximumFractionDigits:d});
$('developer-credit').textContent=credit;
const routes=[['overview','dashboard','ภาพรวมองค์กร'],['units','clinic','หน่วยบริการ'],['area','target','ผลงานพื้นที่ 7 หน่วย'],['service','case','ผลงานบริการ 8 หน่วย'],['personnel','users','บุคลากร'],['heatmap','grid','ตารางตัวชี้วัด (Heatmap)'],['hdc-reports','file','รายงาน HDC'],['trend','near','แนวโน้ม'],['compare','compare','เปรียบเทียบหน่วยบริการ'],['profile','file','ข้อมูลหน่วยบริการ'],['finance','wallet','งบประมาณและการเงิน'],['spending-history','wallet','ประวัติรายจ่ายและเปรียบเทียบ'],['ncd','heart','โรคเรื้อรัง (NCD)'],['ncd-cycle','community','ภาพรวม NCD ครบวงจร'],['cancer','target','สถานการณ์โรคมะเร็ง'],['disease','brain','วิเคราะห์รายโรค'],['cd','shield','โรคติดต่อ'],['quality','check','คุณภาพข้อมูล'],['guide','info','วิธีอ่านข้อมูล'],['staff','user','สำหรับเจ้าหน้าที่'],['spending','wallet','ติดตามแผนใช้เงิน'],['annual-entry','file','บันทึกและนำเข้าข้อมูลรายปี'],['manage','settings','จัดการข้อมูล'],['kpi-admin','target','จัดการ KPI (ADMIN)']];
const state={keepFacility:'all',keepCategory:'all',year:2570,period:'all',scope:'all',facility:'all',category:'all',route:'overview',kpi:null,facilities:[],kpis:[],inventory:[],profile:{tables:{},errors:[]},hdc:{},previous:{},permissions:[],selected:new Set(),rateMode:false,manageTable:'hp_finance_monthly',search:'',loading:true,generation:0,loginReturnRoute:null,staffDocuments:[],staffDocumentsLoading:false};
const tableLabels={hp_finance_monthly:'เบิกจ่ายรายเดือน',hp_budget_monthly:'แผนงบประมาณ',hp_ncd_monthly:'ข้อมูล NCD',hp_cd_monthly:'โรคติดต่อ',hp_service_stats:'สถิติบริการอื่น',hp_staff:'บุคลากรแยกวิชาชีพ',hp_settings:'ตัวเลือกและการตั้งค่า',hp_data_quality:'รายการตรวจสอบคุณภาพ'};
const spendingHistory=createSpendingHistory({rest,getContext:()=>({userId:!mustChangePassword()?currentSession()?.user?.id:null,permissions:state.permissions,facilities:state.facilities,admin:admin()}),render:()=>{if(['spending-history','spending'].includes(state.route))render();}});
const spendingController=createSpendingController({rest,historyEditor:spendingHistory,getContext:()=>({userId:!mustChangePassword()?currentSession()?.user?.id:null,permissions:state.permissions,facilities:state.facilities,admin:admin()}),render:()=>{if(state.route==='spending')render();}});
const annualEntry=createAnnualEntry({rest,getContext:()=>({userId:!mustChangePassword()?currentSession()?.user?.id:null,permissions:state.permissions,facilities:state.facilities}),render:()=>{if(state.route==='annual-entry')render();},openDialog,closeDialog:()=>$('dialog').close(),reloadProfile,showYear:(year,route='overview')=>{const select=$('year');select.value=String(year);select.dispatchEvent(new Event('change',{bubbles:true}));location.hash=route;}});
onSession(value=>{if(!value){resetOriginal();state.permissionsIdentity=null;state.permissionsError=null;state.permissions=[];state.personnelLinks=[];state.staffDocuments=[];state.staffPersonId='';state.staffDocumentsError='';state.profile.tables.hp_personnel=[];state.profile.tables.hp_data_quality=[];if($('dialog')?.open){$('dialog').dataset.requiredPassword='';$('dialog').close();$('dialog-body').replaceChildren();}if(state.facilities.length)render();}else if(state.facilities.length)renderSessionHeader();});
mountSessionTimeouts();
function data(table){
 const rows=state.profile.tables[table]??[];
 if(currentSession())return rows;
 if(['hp_personnel','hp_data_quality'].includes(table))return [];
 if(['hp_budget_monthly','hp_finance_monthly'].includes(table))return rows.filter(r=>r.review_status==='accepted');
 return rows;
}
// One bar per unit; needs two units with data to be worth comparing.
function countChart(symbol,title,unit,entries,note=''){
 const rows=entries.map(([name,raw])=>{const value=number(raw);return {name,value,text:value===null?'ไม่มีข้อมูล':fmt(value)+' '+unit};});
 return rows.filter(r=>r.value!==null).length>1?chartBlock(symbol,title,note,reportBars(rows,title)):'';
}
function publicStaffCounts(code){
 const units=state.facilities.filter(f=>!code||code===f.facility_code);
 const chart=countChart('users','เทียบจำนวนบุคลากร','คน',units.map(f=>[f.short_name??f.facility_name,data('hp_personnel_totals').find(r=>r.facility_code===f.facility_code)?.staff_count??null]));
 return panel('จำนวนบุคลากรที่ปฏิบัติงาน',chart+table(['หน่วยบริการ','จำนวน (คน)'],units.map(f=>
  [e(f.facility_name),fmt(data('hp_personnel_totals').find(r=>r.facility_code===f.facility_code)?.staff_count??null)])),
  'แสดงเฉพาะยอดรวมที่เผยแพร่ • — หมายถึงยังไม่มีข้อมูล');
}

function facilities(){return state.facilities.filter(f=>f.active&&(state.scope!=='AREA'||f.area_unit)&&(state.facility==='all'||f.facility_code===state.facility));}
function published(k){if(state.profile.errors.some(r=>r.table==='hp_settings'))return false;return shouldPublish(publicationSetting(data('hp_settings'),k.kpi_id,state.year),dataStatus(state.hdc[k.kpi_id],recordSet(k)));}
function yearKpis(){
 return state.kpis.map(raw=>{
  const k=kpiForYear(raw,state.year);
  return k.scope==='AREA'?heatmapKpi(k,state.year,state.period):k;
 });
}
function kpis(){return yearKpis().filter(k=>(state.scope==='all'||k.scope===state.scope)&&(state.category==='all'||k.category===state.category)&&published(k));}
function recordSet(k,previous=false){
 const master=state.kpis.find(item=>item.kpi_id===k.kpi_id)??k;
 const current=kpiForYear(master,state.year);
 const selected=(k.jreport||k.management)&&k.quarter_numerator_prefix&&master.metric_kind==='count_events'
  ?{...kpiForYear(master,state.year-(previous?1:0)),metric_kind:'rate',unit:'%'}
  :kpiForYear(master,state.year-(previous?1:0));
 if(previous&&(!comparableFormulas(current,selected) ||
  publicationSetting(data('hp_settings'),k.kpi_id,state.year-1).mode==='hide'))return [];
 const response=(previous?state.previous:state.hdc)[k.kpi_id];
 return facilityResults(response?.rows??[],selected,state.facilities,state.period)
  .filter(r=>state.facility==='all'||r.facility.facility_code===state.facility);
}

function aggregate(k,previous=false){return organization(recordSet(k,previous),k);}
function valueLabel(v,k){return fmt(v,k.unit==='%'?1:0)+(v!==null&&v!==undefined?` ${k.unit}`:'');}
function badge(status){return `<span class="badge ${e(status.key)}">${statusIcon(status.icon||status.key)}<span>${e(status.text)}</span></span>`;}
function profileRows(table){
 const finance=table==='hp_budget_monthly'||table==='hp_finance_monthly';
 const units=finance?new Set(facilities().map(f=>f.facility_code)):null;
 return data(table).filter(r=>(units?units.has(r.facility_code):state.facility==='all'||r.facility_code===state.facility)&&periodMatches(r,state.year,state.period));
}
function stat(label,value,note='',feature=false,content='',symbol='',tone=''){return `<div class="stat ${feature?'feature':''} ${tone}"><div class="stat-label">${icon(symbol)}<span>${e(label)}</span></div><div class="stat-value ${String(value).length>11?'value-small':''}">${e(value)}</div><small>${e(note)}</small>${content}</div>`;}
function panel(title,content,description='',action=''){return `<section class="panel"><div class="panel-heading"><div><h2>${e(title)}</h2>${description?`<p class="subtle">${e(description)}</p>`:''}</div>${action}</div>${content}</section>`;}
// stack: on a phone each row becomes a card, so every cell carries its heading.
function table(headers,rows,{stack=false}={}){return `<div class="table-wrap"><table${stack?' class="stack-table"':''}><thead><tr>${headers.map(h=>`<th scope="col">${e(h)}</th>`).join('')}</tr></thead><tbody>${rows.length?rows.map(c=>`<tr>${c.map((v,i)=>`<td${stack?` data-label="${e(headers[i])}"`:''}>${stack?`<div>${v}</div>`:v}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${headers.length}" class="empty">ไม่พบข้อมูลในช่วงเวลาที่เลือก</td></tr>`}</tbody></table></div>`;}
function mustChangePassword(){const meta=currentSession()?.user?.app_metadata;return meta?.hp_only===true&&(meta.hp_must_change_password===true||!meta.hp_password_changed_at);}
function canEdit(code){return !!currentSession()&&!mustChangePassword()&&state.permissions.some(p=>p.role==='ADMIN'||(p.role==='STAFF'&&p.facility_code===code));}
function admin(){return !!currentSession()&&!mustChangePassword()&&state.permissions.some(p=>p.role==='ADMIN');}
function currentKpi(){const available=kpis();return available.find(k=>k.kpi_id===state.kpi)??available[0]??yearKpis()[0];}
function kpiSelect(){const k=currentKpi();return `<label>ตัวชี้วัด<select id="kpi-selector">${kpis().map(v=>`<option value="${e(v.kpi_id)}" ${k?.kpi_id===v.kpi_id?'selected':''}>${e(v.name)}</option>`).join('')}</select></label><button data-live-hdc="${e(k.kpi_id)}" ${state.loading?'disabled':''}>ดึง API สด KPI นี้</button>`;}
function gapLabel(gap){
 const labels={information:'ไม่ประเมิน', 'no-target':'ยังไม่กำหนด', 'zero-denominator':'ตัวหารเป็น 0',missing:'ยังไม่มีข้อมูล',partial:'ข้อมูลไม่ครบ'};
 if(gap.amount===null)return labels[gap.reason]??'ไม่ประเมิน';
 return gap.amount===0?'0 คน':(gap.reason==='excess'?'เกิน ':'ขาด ')+fmt(gap.amount)+' คน';
}
function priorityPanel(list,limit=5){
 const items=prioritizeGaps(list,aggregate,(result,kpi)=>!isSmallSample(result,kpi));
 const rows=items.map(({kpi,result,gap})=>[
  `<button class="table-link" data-kpi="${e(kpi.kpi_id)}">${e(kpi.name)}</button>`,e(valueLabel(result.value,kpi)),e(gapLabel(gap))
 ]);
 const heads=['ตัวชี้วัด','ผลงาน','ช่องว่างถึงเป้า'];
 const rest=rows.slice(limit);
 return panel('ลำดับความสำคัญ',rows.length?table(heads,rows.slice(0,limit))+(rest.length?`<details class="priority-rest"><summary>ดูอีก ${rest.length} รายการ</summary>${table(heads,rest)}</details>`:''):'<p>ยังไม่มีรายการที่มีช่องว่างและข้อมูลครบ</p>','เรียงจากจำนวนคนที่ขาดหรือเกินเป้ามากที่สุด');
}
function kpiCards(list=kpis()){
 if(!list.length)return '<div class="empty">ยังไม่มี KPI ที่พร้อมแสดงสำหรับปีและช่วงเวลาที่เลือก</div>';
 return `<div class="grid kpi-grid">${list.map(k=>{
  const a=aggregate(k);
  const status=a.partial&&a.value!==null
   ?{key:'info',text:'ข้อมูลไม่ครบ'}:kpiStatus(a.value,k,a);
  const gap=a.partial?{amount:null,reason:'partial'}:gapToTarget(a,k);
  const details=isRate(k)
   ?`<br>เป้าหมาย ${e(criterion(k))}<br>Wilson 95% ${e(intervalLabel(a,k))}<br>ช่องว่าง ${e(gapLabel(gap))}`
   :`<br>${e(metricNote(k))}`;
  return `<button class="panel kpi-card" data-kpi="${e(k.kpi_id)}">
   <h3>${e(k.name)}</h3><div class="kpi-value ${statusTone(a,status)}">${e(valueLabel(a.value,k))}</div>${badge(status)}
   <div class="kpi-meta">${k.scope==='AREA'?'พื้นที่ 7 หน่วย':'บริการ 8 หน่วย'} • มีข้อมูล ${a.complete}/${a.expected}${details}</div>
  </button>`;
 }).join('')}</div>`;
}
function financeNotice(totals){
 const pending=profileRows('hp_budget_monthly').filter(r=>r.review_status==='pending'&&canEdit(r.facility_code)).length;
 const failed=state.profile.errors.some(r=>r.table==='hp_budget_monthly');
 return budgetNotice({year:state.year,budget:totals.budget,failed,loading:state.loading,pending});
}
function summaryTotals(){const allowed=facilities();const codes=new Set(allowed.filter(f=>f.area_unit).map(f=>f.facility_code));const population=profileRows('hp_population').filter(r=>codes.has(r.facility_code));const vhv=profileRows('hp_volunteers');const budget=profileRows('hp_budget_monthly').filter(r=>r.review_status==='accepted');const finance=profileRows('hp_finance_monthly').filter(r=>r.review_status==='accepted');return {households:sum(population.map(r=>r.households)),communities:sum(population.map(r=>r.communities)),volunteers:sum(vhv.map(r=>r.volunteer_count)),budget:sum(budget.map(r=>r.amount)),finance:sum(finance.map(r=>r.amount))};}
let populationRequest;
async function loadPopulationSnapshot(force=false){
 if(populationRequest||(!force&&state.populationSnapshot))return;
 state.populationError=null;
 populationRequest=request(new URL('../data/hdc-population.json?v=1.113',import.meta.url),{cache:force?'no-store':'default'});
 try{state.populationSnapshot=await populationRequest;}
 catch(error){state.populationError=error.message;}
 finally{populationRequest=null;if(state.route==='overview')render();}
}
function populationPanel(population,source){
 const facilitiesCount=population.rows.length;
 const headings=['ข้อมูลกรอกในระบบ','HDC ประชากรเป้าหมาย (Type 1+3)','HDC ประชากรทะเบียน (Type 1+2)'];
 const keys=['entered','target','registered'];
 const body=population.rows.map(row=>[e(row.facility.short_name),...keys.map(key=>fmt(row[key]))]);
 if(facilitiesCount)body.push(['<strong>รวม</strong>',...keys.map(key=>{
  const total=population.totals[key];
  return `<strong>${fmt(total.value)}</strong><br><small>มีข้อมูล ${total.count}/${facilitiesCount} หน่วย</small>`;
 })]);
 const link=reportHash({table:populationReportTable,year:state.year,facility:state.facility});
 const hdcMessage=state.populationError?'เปิดชุดข้อมูล HDC ไม่สำเร็จ':source?.error?(source.stale?'ใช้ข้อมูล HDC ล่าสุดที่ดึงสำเร็จ':'ชุดข้อมูล HDC ของปีนี้ดึงไม่สำเร็จ'):source?'':'ยังไม่มีชุดข้อมูล HDC สำหรับปีที่เลือก';
 const status=populationRequest?'<p class="subtle" role="status">กำลังอ่านข้อมูล HDC…</p>':hdcMessage?`<p class="subtle" role="status">${e(hdcMessage)}</p>`:'';
 const chart=countChart('community','ประชากรเป้าหมายจาก HDC รายหน่วย','คน',population.rows.map(row=>[row.facility.short_name,row.target]),'คนที่อาศัยอยู่จริงในเขต (Type 1+3)');
 return panel('ประชากรในพื้นที่รับผิดชอบ',chart+table(['หน่วยบริการ',...headings],body)+`<p class="subtle">ข้อมูลกรอกใช้ปีงบประมาณที่เลือก • HDC ใช้ฟิลด์ที่ปรับความซ้ำซ้อนแล้ว • เป้าหมาย = type1c + type3c • ทะเบียน = type1c + type2c</p><p class="subtle">ข้อมูล HDC ถึงวันที่ ${e(formatSourceDate(source?.source_date))} · <a href="${e(link)}">เปิดรายงาน HDC จำแนกตาม TYPEAREA</a></p>${status}`,'จำนวนคน • ปีงบประมาณ '+state.year);
}
function overviewStat(label,value,note='',symbol=''){
 return value==null
  ? `<div class="stat stat-unavailable"><div class="stat-label">${icon(symbol)}<span>${e(label)}</span></div><p>${state.loading?'กำลังอ่านข้อมูล':'ยังไม่มีข้อมูลปี '+state.year}</p>${note?`<small>${e(note)}</small>`:''}</div>`
  : stat(label,fmt(value),note,false,'',symbol);
}
function overviewPopulationCard(population){
 const measures=[['entered','ข้อมูลกรอกในระบบ'],['target','ประชากรเป้าหมาย HDC'],['registered','ประชากรทะเบียน HDC']];
 const rows=measures.map(([key,label])=>{
  const measure=population.totals[key];
  const pending=key==='entered'?state.loading:populationRequest;
  const empty=pending?'กำลังอ่านข้อมูล':key==='entered'?'ยังไม่มีข้อมูลปี '+state.year:'ยังไม่มีข้อมูล';
  const value=measure.value===null?`<span class="subtle">${e(empty)}</span>`:`<strong>${fmt(measure.value)} คน</strong>`;
  const partial=measure.value!==null&&measure.count<population.rows.length?`<small>มีข้อมูล ${measure.count}/${population.rows.length} หน่วย</small>`:'';
  return `<div><dt>${label}</dt><dd>${value}${partial}</dd></div>`;
 }).join('');
 return `<div class="stat overview-population-card"><div class="stat-label">${icon('users')}<span>ประชากรพื้นที่</span></div><dl class="overview-population-values">${rows}</dl><small>ปีงบประมาณ ${state.year}</small></div>`;
}
function overview(){
 const totals=summaryTotals();
 const list=headlineKpis(kpis());
 const values=list.map(k=>({k,a:aggregate(k)}));
 const counts=countOverviewKpis(values);
 const evaluable=counts.pass+counts.fail;
 const statuses=`<dl class="overview-kpi-status"><div class="overview-status-pass"><dt>${statusIcon('pass')} ผ่านเกณฑ์</dt><dd>${counts.pass}</dd></div><div class="overview-status-low"><dt>${statusIcon('low')} ต้องเร่ง</dt><dd>${counts.fail}</dd></div><div class="overview-status-muted"><dt>${statusIcon('info')} ข้อมูลประกอบ / รอประเมิน</dt><dd>${counts.unassessed}</dd></div></dl>`;
 const kpiProgress=overviewProgress('สัดส่วน KPI ผ่านเกณฑ์จากตัวที่ประเมินได้',counts.pass,evaluable);
 const source=state.populationSnapshot?.[state.year];
 const selectedUnits=facilities();
 const population=populationComparison(selectedUnits,data('hp_population'),source?.rows??[],state.year);
 const codes=new Set(selectedUnits.map(f=>f.facility_code));
 const personnel=sum(data('hp_personnel_totals').filter(r=>codes.has(r.facility_code)||
  (!r.facility_code&&state.facility==='all'&&state.scope==='all')).map(r=>r.staff_count));
 const kpiCard=stat('KPI ผ่านเกณฑ์',`${counts.pass} / ${evaluable}`,`ประเมินได้ ${evaluable} จาก ${list.length} ตัวชี้วัดที่แสดง`,true,kpiProgress+statuses,'target');
 const cards=`<div class="stat overview-unit-card"><div class="stat-label">${icon('clinic')}<span>หน่วยบริการในระบบ</span></div><dl class="overview-unit-values"><div><dt>หน่วยบริการทั้งหมด<small>หน่วยที่รวมผลงานบริการ</small></dt><dd>8 <span>แห่ง</span></dd></div><div><dt>มีพื้นที่รับผิดชอบ<small>ใช้รวมข้อมูลประชากร • ไม่รวม 45030</small></dt><dd>7 <span>แห่ง</span></dd></div></dl></div>`+overviewPopulationCard(population);
 const latestCard=(label,table,field,units,symbol)=>{const result=latestOverviewMetric(data(table),units,field,state.year);const failed=state.profile.errors.some(error=>error.table===table);if(failed)return stat(label,'อ่านข้อมูลไม่สำเร็จ','กรุณาลองรีเฟรชข้อมูล',false,'',symbol,'stat-unavailable');const note=result.year?`ข้อมูลปี ${result.year}${result.count<result.total?` • มีข้อมูล ${result.count}/${result.total} หน่วย`:''} • เมื่อมีข้อมูลใหม่จะแสดงปีล่าสุดอัตโนมัติ`:'';return overviewStat(label,result.value,note,symbol);};
 const metrics=latestCard('หลังคาเรือน','hp_population','households',selectedUnits.filter(f=>f.area_unit),'home')+latestCard('ชุมชน','hp_population','communities',selectedUnits.filter(f=>f.area_unit),'community')+(personnel===null?stat('บุคลากร',state.loading?'กำลังอ่านทะเบียน':'ยังไม่มียอดรวม','ทะเบียนบุคลากร',false,'','users','stat-unavailable'):stat('บุคลากร',fmt(personnel)+' คน','ทะเบียนปัจจุบัน • ยอดรวมผู้ปฏิบัติงานที่เผยแพร่',false,'','users'))+latestCard('อสม.','hp_volunteers','volunteer_count',selectedUnits,'user');
 const finance=stat('แผนเงินที่ยืนยันแล้ว',fmt(totals.budget,2),'บาท • ปี '+state.year,false,'','wallet')+stat('เบิกจ่ายสะสม',fmt(totals.finance,2),'บาท • ตามช่วงเวลาที่เลือก',false,overviewProgress('เบิกจ่ายสะสมเทียบกับแผนเงินที่ยืนยันแล้ว',totals.finance,totals.budget),'wallet');
 return `<nav class="overview-links" aria-label="ทางลัด"><a href="#heatmap">ตารางตัวชี้วัด</a><a href="#units">ดูรายหน่วย</a><a href="#quality">ตรวจข้อมูลขาด</a><a href="#guide">วิธีอ่านข้อมูล</a></nav>${list.length?`<div class="grid stats overview-primary-stats">${kpiCard+stat('KPI ต้องเร่ง',counts.fail,'รวมตัวที่ยังไม่ถึงเป้า',false,'','alert','stat-attention')}</div>`:''}${overviewKpis()}<section class="overview-service-panel" aria-labelledby="overview-service-title"><div class="overview-service-heading"><div><span class="eyebrow">SERVICE OVERVIEW</span><h2 id="overview-service-title">ภาพรวมหน่วยบริการ</h2><p>ข้อมูลหน่วยบริการ ประชากร และทรัพยากรในพื้นที่</p></div><span class="overview-year">ปีงบประมาณ ${state.year}</span></div><div class="grid stats overview-primary-stats">${cards}</div><div class="grid stats overview-secondary-stats">${metrics}</div></section><div class="grid two-columns">${populationPanel(population,source)}${panel('งบประมาณและการเบิกจ่าย',`<div class="grid half-columns money-stats">${finance}</div><p class="subtle">${e(financeNotice(totals))}</p><a href="#finance">ดูการเงินรายเดือน →</a>`)}</div>${list.length?priorityPanel(list)+overviewKpiGroups(list,kpiCards,state.category):''}<p class="link-row"><a href="#area">ผลงานพื้นที่</a><a href="#service">ผลงานบริการ</a><a href="#heatmap">ตัวชี้วัดทุกหมวด</a></p>`;
}
// J-Report pcHdcSpecs marks these exact reports as annual, not quarterly.
const annualReports=new Map([['s_dm_screen_risk','323a75335033c5976566d99f5ad53b33'],['s_ht_screen_risk','6833128a5d76a6afcae3e4a6af0e718c'],['s_dm_control','137a726340e4dfde7bbbc5d8aeee3ac3'],['s_ht_control','2e3813337b6b5377c2f68affe247d5f9'],['s_ht_screen_follow','b57439ff27302ade8c38d1dd189644a4'],['s_aged9','aa86b13e8cb60cae6c3216b7e3e5f151']]);
function provincePanels(settings){
 const shown=yearKpis().filter(k=>k.scope==='AREA'&&publicationSetting(settings,k.kpi_id,state.year).mode!=='hide');
 const units=state.facilities.filter(f=>f.active&&f.area_unit&&(state.facility==='all'||f.facility_code===state.facility));
 const ownLabel=state.facility==='all'?'รวม '+units.length+' หน่วย':units[0]?.short_name??'';
 if(!units.length)return '';
 const item=(kpi,dataset,period,note='')=>{
  const results=kpi.dose?mmrResults(dataset,kpi,units,state.year,period):facilityResults(dataset?.rows??[],kpi,units,period);
  return {kpi,note,units:results,own:organization(results,kpi),district:districtResult(dataset,kpi,period,state.year),province:provinceResult(dataset,kpi,period,state.year)};
 };
 const raw=id=>state.kpis.find(k=>k.kpi_id===id);
 const options={ownLabel,criterion:k=>k.pendingDefinition?'รอตรวจนิยาม ยังไม่ประเมิน':criterion(k),badge};
 const count=(items,level)=>Math.max(0,...items.map(i=>i[level]?.units??0));
 const scopeNote=items=>[['district','อำเภอ','ในอำเภอเมืองลำปาง'],['province','จังหวัด','ในลำปาง']].map(([level,name,place])=>{const n=count(items,level);return n?`${name}รวมทุกหน่วยบริการ${place}ที่มีข้อมูล ${n} แห่ง รวมหน่วยของเทศบาลด้วย • `:`ยังไม่มียอด${name}ในชุดข้อมูลที่เผยแพร่ จะแสดงหลังรอบดึง HDC ถัดไป • `;}).join('');
 const reference='ใช้อ้างอิงเท่านั้น การผ่านหรือไม่ผ่านยึดเกณฑ์ใต้ชื่อตัวชี้วัด';
 const inCategory=k=>state.category==='all'||k.category===state.category;
 const section=(id,content)=>`<div id="${id}" class="area-section" tabindex="-1">${content}</div>`;
 let html='';
 const general=groupHdcReports(shown.filter(k=>inCategory(k)&&!/^s_epi/.test(k.table)&&k.unit==='%')).map(({label,reports})=>({label,items:reports.map(k=>{
  const yearly=state.period!=='all'&&annualReports.get(k.table)===k.report_id;
  return item(k,state.hdc[k.kpi_id],yearly?'all':state.period,yearly?'ผลรายปี'+(state.hdc[k.kpi_id]?.error?' (ข้อมูลเดิม API ขัดข้อง)':''):'');
 }).filter(i=>Number.isFinite(i.own.value)||Number.isFinite(i.province?.value))})).filter(g=>g.items.length);
 const generalItems=general.flatMap(g=>g.items);
 if(generalItems.length)html+=section('area-province',panel('เทียบผลงานกับอำเภอเมืองและจังหวัด',comparisonCharts(general)+provinceTable(general,options),scopeNote(generalItems)+reference+(state.period==='all'?'':' • ตัวชี้วัดที่ระบุ "ผลรายปี" ใช้ผลทั้งปี ไม่ใช่ผลไตรมาสที่เลือก')));
 if(['all','แม่และเด็ก','วัคซีนเด็ก'].includes(state.category)){
  const byTable=new Map(shown.map(k=>[k.table,k]));
  const complete=byTable.get('s_epi_complete');
  const ageItem=age=>{
   if(!complete)return [];
   if(age===1)return [item(complete,state.hdc[complete.kpi_id],state.period)];
   const source=raw(complete.kpi_id),report=source.age_reports?.find(r=>r.age===age);
   if(!report)return [];
   const base={...source,kpi_id:source.kpi_id+'_'+age,name:`วัคซีนครบตามเกณฑ์ เด็กอายุ ${age} ปี`,report_id:report.report_id,target:null,assessmentUnavailable:true};
   const k=report.definition_pending?{...base,pendingDefinition:true}:heatmapKpi(base,state.year,state.period);
   return [item(k,state.hdc[complete.kpi_id]?.ages?.[age],state.period)];
  };
  const single=table=>{const k=byTable.get(table);return k?[item(k,state.hdc[k.kpi_id],state.period)]:[];};
  const dose=table=>{const k=byTable.get(table);return k?ageRows([raw(k.kpi_id)],state.year).filter(r=>r.dose).map(r=>item(r,doseData(r),state.period)):[];};
  const groups=[
   {label:'เด็กอายุครบ 1 ปี',items:[...ageItem(1),...dose('s_epi_complete')]},
   {label:'เด็กอายุครบ 2 ปี',items:[...ageItem(2),...single('s_epi2'),...dose('s_epi2')]},
   {label:'เด็กอายุครบ 3 ปี',items:[...ageItem(3),...single('s_epi3')]},
   {label:'เด็กอายุครบ 5 ปี',items:[...ageItem(5),...single('s_epi5')]}
  ].filter(g=>g.items.length);
  if(groups.length)html+=section('area-vaccine',panel('ความครอบคลุมวัคซีนตามกลุ่มอายุ',comparisonCharts(groups)+provinceTable(groups,options),scopeNote(groups.flatMap(g=>g.items))+reference+' • รายการเพิ่มในตารางนี้ไม่นับรวมในสรุปผ่านเกณฑ์ด้านบน'));
 }
 if(state.cancer&&['all','NCD'].includes(state.category)){
  html+=section('area-cancer',panel('คัดกรองและเฝ้าระวังมะเร็ง',cancerScreening(shown,units,ownLabel),'เต้านม ลำไส้ และปากมดลูก • ข้อมูลลำไส้และปากมดลูกแสดงเพื่อเฝ้าระวัง ไม่นับรวมในสรุปผ่านเกณฑ์ด้านบน','<a href="#cancer">ดูสถานการณ์โรคมะเร็ง</a>'));
 }
 return html;
}
function cancerScreening(shown,units,ownLabel){
 const k=shown.find(k=>k.table==='s_breast_screen'),dataset=k&&state.hdc[k.kpi_id];
 const results=k&&facilityResults(dataset?.rows??[],k,units,'all');
 return renderCancer({fit:state.cancer?.['fit|'+state.year],cervix:state.cancer?.['cervix|'+state.year],
  breast:k?{criterion:criterion(k),units:results,own:organization(results,k),district:districtResult(dataset,k,'all',state.year),province:provinceResult(dataset,k,'all',state.year)}:null,units,period:state.period,ownLabel});
}
function cancerPage(){
 const units=state.facilities.filter(f=>f.active&&f.area_unit&&(state.facility==='all'||f.facility_code===state.facility));
 if(!units.length)return panel('สถานการณ์โรคมะเร็ง','<p>หน่วยบริการนี้ไม่มีพื้นที่รับผิดชอบ กรุณาเลือกหน่วยพื้นที่หรือทุกหน่วย</p>');
 if(!state.cancer)return panel('สถานการณ์โรคมะเร็ง',state.loading||state.cancer===undefined?'<p role="status">กำลังโหลดข้อมูลมะเร็ง…</p>':'<p>โหลดข้อมูลมะเร็งไม่สำเร็จ กรุณากดรีเฟรชข้อมูล</p>');
 const settings=data('hp_settings');
 const settingsFailed=state.profile.errors.some(r=>r.table==='hp_settings');
 const shown=settingsFailed?[]:yearKpis().filter(k=>k.scope==='AREA'&&publicationSetting(settings,k.kpi_id,state.year).mode!=='hide');
 const ownLabel=state.facility==='all'?'รวม '+units.length+' หน่วย':units[0].short_name??units[0].facility_name;
 const options={data:state.cancer,units,year:state.year,ownLabel};
 return panel('ผลงานคัดกรองมะเร็ง',cancerScreening(shown,units,ownLabel),'เทียบผลงานหน่วยบริการกับจังหวัดลำปาง')
  +panel('คัดกรองไวรัสตับอักเสบ บี และ ซี',renderHepatitis(options),'ปัจจัยเสี่ยงของมะเร็งตับ')
  +panel('อัตราป่วยโรคมะเร็งต่อประชากรแสนคน',renderPrevalence(options),'ปีงบประมาณ '+state.year)
  +panel('มะเร็งตับในผู้ป่วยไวรัสตับอักเสบเรื้อรัง',renderLiver(options),'ระดับจังหวัด');
}
function visibleAreaKpis(){
 return yearKpis().filter(k=>k.scope==='AREA'&&(state.category==='all'||k.category===state.category)&&publicationSetting(data('hp_settings'),k.kpi_id,state.year).mode!=='hide');
}
function overviewKpis(){
 const unit=state.facilities.find(f=>f.facility_code===state.facility);
 if(state.scope==='SERVICE'||(unit&&!unit.area_unit))return '';
 if(state.profile.errors.some(r=>r.table==='hp_settings'))return panel('ผลประเมินตัวชี้วัดพื้นที่','<p>ยังอ่านการตั้งค่าการเผยแพร่ KPI ไม่สำเร็จ</p>');
 if(!Object.keys(state.hdc).length)return panel('ผลประเมินตัวชี้วัดพื้นที่',state.loading?'<p role="status">กำลังโหลดข้อมูลประเมินตัวชี้วัด…</p>':'<p>ยังไม่มีข้อมูล HDC ของปีที่เลือก</p>');
 const visible=visibleAreaKpis();
 if(!visible.length)return '';
 const latest=Object.values(state.hdc).map(r=>String(r?.source_date??'')).filter(Boolean).sort().at(-1);
 return renderOverviewKpis({partialYear:state.period==='all'&&yearIncomplete(latest,state.year)?formatSourceDate(latest):'',summary:summarizeAreaKpis(visible,aggregate),gaps:prioritizeGaps(visible,aggregate,(result,kpi)=>!isSmallSample(result,kpi)),
  context:`ปีงบประมาณ ${state.year} • ${$('period').selectedOptions[0]?.text??''} • ${unit?.facility_name??'รวม 7 หน่วยพื้นที่'}`,criterion,valueLabel,gapLabel});
}
function areaPerformance(){
 const unit=state.facilities.find(f=>f.facility_code===state.facility)?.facility_name??'รวมหน่วยพื้นที่ที่เข้าเกณฑ์';
 const context=`ปีงบประมาณ ${state.year} • ${$('period').selectedOptions[0]?.text??''} • ${unit}`;
 const settings=data('hp_settings');
 const visible=visibleAreaKpis();
 const review=new URLSearchParams(location.hash.split('?')[1]).get('view')==='review';
 const nav=reviewNav(state,review);
 let summary;
 if(state.profile.errors.some(r=>r.table==='hp_settings')){
  summary=panel('ภาพรวมผลประเมินตัวชี้วัด','<p>ยังอ่านการตั้งค่าการเผยแพร่ KPI ไม่สำเร็จ</p>',context);
 }else if(state.loading&&!Object.keys(state.hdc).length){
  summary=panel('ภาพรวมผลประเมินตัวชี้วัด','<p role="status">กำลังโหลดข้อมูลประเมินตัวชี้วัด…</p>',context);
 }else{
  if(review)return nav+renderReview(visible,state,context);
  summary=renderAreaKpiSummary(summarizeAreaKpis(visible,aggregate),context,panel,table,criterion);
 }
 if(review)return nav+summary;
 const quarterly=visible.map(raw=>heatmapKpi(raw,state.year,'q1')).filter(k=>(k.jreport||k.management)&&k.summary_numerator_fields&&k.quarter_numerator_prefix&&k.metric_kind==='rate'&&state.kpis.find(m=>m.kpi_id===k.kpi_id)?.metric_kind==='count_events');
 if(state.period==='all'&&quarterly.length&&!state.profile.errors.some(r=>r.table==='hp_settings')){
  const rows=quarterly.map(k=>[e(k.name),e(criterion(k)),...[1,2,3,4].map(q=>{
   const units=facilityResults(state.hdc[k.kpi_id]?.rows??[],k,state.facilities,'q'+q).filter(r=>state.facility==='all'||r.facility.facility_code===state.facility);
   const a=organization(units,k);
   if(!Number.isFinite(a.value))return !periodStarted('q'+q,thaiToday(),state.year)?'ยังไม่ถึง':a.zero_denominator?'ตัวหารเป็น 0':'ยังไม่มีผล';
   return e(valueLabel(a.value,k))+'<br><small>'+fmt(a.numerator)+' / '+fmt(a.denominator)+'</small><br>'+badge(a.partial?{key:'info',text:'ข้อมูลไม่ครบ'}:kpiStatus(a.value,k,a));
  })]);
  summary+=panel('โภชนาการเด็ก 0–5 ปี รายไตรมาส',table(['ตัวชี้วัด','เกณฑ์','ไตรมาส 1','ไตรมาส 2','ไตรมาส 3','ไตรมาส 4'],rows),'เลือกไตรมาสเพื่อประเมินรายหน่วย • ยอดสะสมทั้งปีนับครั้ง เด็กคนเดิมอาจได้รับการประเมินหลายครั้ง');
 }
 const settingsFailed=state.profile.errors.some(r=>r.table==='hp_settings');
 const provinces=settingsFailed||!Object.keys(state.hdc).length?'':provincePanels(settings);
 const section=(id,html)=>html?`<div id="${id}" class="area-section" tabindex="-1">${html}</div>`:'';
 const ready=kpis().length>0;
 const body=section('area-priority',ready?priorityPanel(kpis()):'')+provinces+section('area-kpi',ready?performance():'');
 const jumps=[['area-priority','ลำดับความสำคัญ'],['area-province','เทียบอำเภอและจังหวัด'],['area-vaccine','วัคซีน'],['area-cancer','คัดกรองมะเร็ง'],['area-kpi','เจาะรายตัวชี้วัด']].filter(([id])=>body.includes(`id="${id}"`));
 return nav+(jumps.length>1?`<div class="area-jumps" role="group" aria-label="ไปยังหัวข้อในหน้านี้">${jumps.map(([id,label])=>`<button type="button" data-jump="${id}">${label}</button>`).join('')}</div>`:'')+summary+body;
}
function intervalLabel(record,kpi){
 const interval=isRate(kpi)?wilson95(record.numerator,record.denominator):null;
 if(!interval)return '—';
 const rate=kpi.rate??100;
 return interval.map(value=>fmt(value*rate,1)+'%').join(' – ')+(intervalCrossesTarget(interval,kpi)?' · คร่อมเป้า':'');
}
function serviceCountPanel(results,k){
 const chart=countChart('case','เทียบรายหน่วยบริการ',k.unit||'ครั้ง',results.filter(r=>r.eligible).map(r=>[r.facility.short_name,r.value]),'หน่วยที่ยังไม่มีข้อมูลไม่ได้แปลว่าเป็น 0');
 return chart?panel(k.name,chart):'';
}
function performance(){
 const k=currentKpi();
 const rows=recordSet(k);
 const a=aggregate(k);
 const allUnits=facilityResults(state.hdc[k.kpi_id]?.rows??[],k,state.facilities,state.period);
 const benchmark=organization(allUnits,k);
 const status=kpiStatus(a.value,k,a);
 const chart=state.route==='area'?areaBars(allUnits,k,k.unit==='%'?[{facility:{short_name:'รวม '+benchmark.expected+' หน่วย'},value:benchmark.value,kind:'total'},{facility:{short_name:districtName},value:districtResult(state.hdc[k.kpi_id],k,state.period,state.year)?.value??null,kind:'province'},{facility:{short_name:'จังหวัดลำปาง'},value:provinceResult(state.hdc[k.kpi_id],k,state.period,state.year)?.value??null,kind:'province'}]:[]):kpiFunnel(allUnits,benchmark,k);
 return panel('เลือกตัวชี้วัด',`<div class="controls">${kpiSelect()}</div>`)+
  `<div class="grid stats">${stat('ผลงานรวม',valueLabel(a.value,k),a.partial?'ข้อมูลไม่ครบทุกหน่วย':k.target!=null&&isRate(k)?status.text:'',false,'','',statusTone(a,status))}${stat('ตัวตั้ง',fmt(a.numerator))}${stat('ตัวหาร',fmt(a.denominator))}${stat('เป้าหมาย',targetLabel(k),criterion(k))}</div>`+
  (chart?(state.route==='area'?panel('ผลงานรายหน่วยบริการ',chart,`${criterion(k)} • เปรียบเทียบหน่วยพื้นที่ที่เข้าเกณฑ์ทั้งหมด`):panel('ความไม่แน่นอนของผลงานรายหน่วย',chart,`ขอบเขต ${k.scope} • ตัวหารต่ำกว่า ${min_denominator} แสดงข้อมูลน้อย • ค่าองค์กรรวมหน่วยที่มีข้อมูลในขอบเขต`)):'')+
  panel('รายละเอียดทุกหน่วยบริการ',statusLegend(k)+metricTable(rows,k),'',`<button data-export-hdc="${k.kpi_id}">ส่งออก CSV</button> <button data-kpi="${k.kpi_id}">นิยามและรายละเอียด</button>`)+
  (state.route==='service'&&!chart?serviceCountPanel(allUnits,k):'')+
  (state.route==='service'?priorityPanel(kpis())+kpiCards()+serviceStatsPanel():'');
}
function criterion(k){
 if(!isRate(k)||k.direction==='INFORMATION')return 'ข้อมูลประกอบ';
 if(k.jreport)return 'J-Report '+state.year+' '+(k.direction==='LOWER_BETTER'?'≤ ':k.strictMinimum?'> ':'≥ ')+targetLabel(k)+(k.table==='s_kpi_childdev3'?' ภายใน 30 วัน':k.table==='s_kpi_childdev2'?' ของเด็กที่คัดกรองแล้ว':k.table==='s_postnatal'?' · เกณฑ์รอบ 12 เดือน':'');
 if(k.management)return 'เกณฑ์บริหาร '+state.year+' '+(k.strictMinimum?'> ':'≥ ')+targetLabel(k)+(k.table.includes('anc')?' · ลำปางและประเทศ':'')+(k.definition_verified===false?' · นิยาม HDC รอยืนยัน':'');
 if(k.definition_verified===false)return 'รอยืนยันนิยาม HDC';
 if(k.assessmentUnavailable)return 'ยังไม่มีเกณฑ์ยืนยันปี '+state.year;
 if(k.target==null)return 'HDC ไม่ระบุเกณฑ์';
 return 'เกณฑ์ '+state.year+' '+({HIGHER_BETTER:'≥ ',LOWER_BETTER:'≤ '}[k.direction]??'')+targetLabel(k);
}
function ironDetails(rows,k){
 const r=rows.length===1?rows[0]:null;
 if(!r?.eligible||!r.rounds)return '';
 return '<h3>ผลรายรอบ HDC</h3>'+table(['รอบ','ผลงาน / ตัวหาร','ร้อยละ','สถานะ'],r.rounds.map((p,i)=>[
  ['ต.ค.–มี.ค.','เม.ย.–ก.ย.'][i],fmt(p.numerator)+' / '+fmt(p.denominator),e(valueLabel(p.value,k)),badge(kpiStatus(p.value,k,p))
 ]))+'<p class="subtle">รอบครึ่งปีแยกจากตัวกรองไตรมาส ผลสะสมใช้ผลรวมตัวตั้งหารผลรวมตัวหารทั้งสองรอบ</p>';
}
function statusLegend(kpi){
 if(kpi.metric_kind && kpi.metric_kind!=='rate')return `<p class="subtle">${e(metricNote(kpi))} • แสดงเป็นข้อมูลประกอบ</p>`;
 if(kpi.target==null)return '<p class="subtle">'+e(criterion(kpi))+' • ไม่ประเมินผ่าน ไม่ผ่าน หรือใกล้เป้า</p>';
 const margin=kpi.near_margin??{mode:'relative',value:.1};
 const distance=margin.mode==='points'?fmt(margin.value,1)+' จุดร้อยละ':fmt(margin.value*100,1)+'% ของขอบเป้า';
 return `<p class="subtle">${e(criterion(kpi))} • ใกล้เป้าเมื่ออยู่นอกเกณฑ์ไม่เกิน ${e(distance)} • ข้อมูลน้อยเมื่อตัวหารต่ำกว่า ${min_denominator}</p>`;
}
function targetLabel(kpi){
 if(kpi.metric_kind && kpi.metric_kind!=='rate')return 'ไม่ประเมิน';
 if(kpi.target==null)return 'ยังไม่กำหนด';
 return (Array.isArray(kpi.target)?kpi.target.map(v=>fmt(v,1)).join('–'):fmt(kpi.target,1))+'%';
}
function serviceStatsPanel(){const rows=profileRows('hp_service_stats');const types=[...new Set(rows.map(r=>r.service_name))];return panel('สถิติบริการอื่นของ Hospital Profile',table(['หน่วยบริการ',...types],facilities().map(f=>[e(f.short_name),...types.map(name=>fmt(sum(rows.filter(r=>r.facility_code===f.facility_code&&r.service_name===name).map(r=>r.visit_count))))])),'ข้อมูลจาก Hospital Profile แยกจาก HDC; ยังไม่มีรายการแพทย์แผนไทย/กายภาพในข้อมูลเดิมที่นำเข้า');}
function metricTable(rows,k){
 const prev=state.period==='all'?[]:recordSet(k,true);
 const rate=isRate(k);
 const fields=['หน่วยบริการ','ตัวตั้ง','ตัวหาร','ผลงาน','สถานะ',
  ...(rate?['Wilson 95%','ช่องว่างถึงเป้า']:[]),
  'ช่วงเดียวกันปีก่อน','ผลต่างจากปีก่อน','ข้อมูลถึงวันที่'];
 return table(fields,rows.map(r=>{
  const old=prev.find(p=>p.facility.facility_code===r.facility.facility_code)?.value??null;
  const delta=r.value!==null&&old!==null?r.value-old:null;
  return [
   `<button class="table-link" data-profile="${e(r.facility.facility_code)}">${e(r.facility.facility_name)}</button>`,
   r.eligible?fmt(r.numerator):'N/A',r.eligible?fmt(r.denominator):'N/A',
   r.eligible?e(valueLabel(r.value,k)):'N/A',
   r.eligible?badge(kpiStatus(r.value,k,r)):badge({key:'na',text:'N/A – ไม่อยู่ในกลุ่มประเมิน'}),
   ...(rate?[r.eligible?e(intervalLabel(r,k)):'N/A',r.eligible?e(gapLabel(gapToTarget(r,k))):'N/A']:[]),
   r.eligible?e(old===null?noComparison:valueLabel(old,k)):'N/A',
   delta===null?'—':`${delta>=0?'+':''}${fmt(delta,rate?1:0)} ${e(rate?'จุดร้อยละ':k.unit)}`,
   e(formatSourceDate(r.source_date))
  ];
 }));
}
function readingGuide(){
 return panel('อ่านผลงานอย่างไร',`<p>พื้นที่ 7 หน่วยใช้เฉพาะศูนย์ที่มีพื้นที่รับผิดชอบ ส่วนบริการ 8 หน่วยรวม ศบส.เขลางค์นคร</p>
 <p>ร้อยละองค์กรใช้ผลรวมตัวตั้ง หารด้วยผลรวมตัวหารของหน่วยที่มีข้อมูลครบ แล้วคูณ 100 ตรวจจำนวนหน่วยที่มีข้อมูลก่อนเปรียบเทียบ</p>
 <p>ค่า 0 เป็นผลงานจริงเมื่อมีตัวตั้งเป็นศูนย์และตัวหารมากกว่าศูนย์ ส่วน — ให้ดูเหตุผลที่แสดงกำกับ</p>
 <p>เกณฑ์อาจกำหนดค่าขั้นต่ำ ค่าสูงสุด หรือช่วงที่ยอมรับได้ ใกล้เป้าคือยังไม่ผ่านแต่ห่างจากขอบเกณฑ์ไม่เกินระยะที่กำหนด กดช่องในตารางเพื่อดูเกณฑ์ของแต่ละรายการ</p>
 <p>ระบบจัดกลุ่มตัวหารต่ำกว่า ${min_denominator} เป็นข้อมูลน้อย ยังบอกว่าผ่านหรือไม่ผ่านเกณฑ์ แต่ต่อท้ายว่าข้อมูลน้อยและไม่นำไปจัดอันดับ เกณฑ์นี้เป็นนโยบายการแสดงผลของระบบ</p>
 <p>วันที่ต้นทางมาจาก date_com หรือวันที่ปรับปรุงที่มีอยู่ ส่วนเวลาอัปเดตระบบคือเวลาดึงข้อมูล แคชคือข้อมูลที่ดึงสำเร็จก่อนหน้า</p>
 <a href="#heatmap">เปิดตารางตัวชี้วัด</a> · <a href="#quality">ตรวจสอบความครบถ้วน</a>`);
}
function doseData(k){
 return state.hdc[k.kpi_id==='mmr1'?'mmr1':k.parent];
}
function doseDetail(id,code){
 const k=ageRows(yearKpis(),state.year).find(k=>k.dose&&k.kpi_id===id);
 if(!k)return;
 const data=doseData(k);
 const r=mmrResults(data,k,state.facilities,state.year,state.period).find(r=>r.facility.facility_code===code);
 if(!r)return;
 const result=kpiStatus(r.value,k,r);
 openDialog(k.name,`<p>${e(r.facility.facility_name)} · ปี ${state.year} · ${e($('period').selectedOptions[0].text)}</p>
 <p>${e(criterion(k))} · ${badge(result)}</p>
 <p>ผลงาน ${fmt(r.numerator)} / ตัวหาร ${fmt(r.denominator)} คน · ${e(valueLabel(r.value,k))}</p>
 <p>รวมจำนวนเด็กที่ได้รับวัคซีนเข็มนี้ หารด้วยจำนวนเด็กที่ครบอายุในช่วงเดียวกัน × 100</p>
 <p>HDC ${e(k.table)} · ข้อมูลถึง ${e(formatSourceDate(r.source_date))}</p>
 <p>ดึงล่าสุด ${e(data?.fetched_at?new Date(data.fetched_at).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'}):'ไม่ทราบเวลา')}</p>
 <a href="https://api-center-hdc.moph.go.th/v1/report-public/detail?reportCode=${e(k.report_id)}&amp;byear=${state.year}" target="_blank" rel="noopener">นิยาม HDC</a>`);
}
function heatmap(){
 const units=state.facilities.filter(f=>state.facility==='all'||f.facility_code===state.facility);
 const context={year:state.year,facility:state.facility,period:state.period};
 const browsing=panel('รายงาน HDC',`<a href="${e(reportHash(context))}">ดูรายงานทั้งหมดตามหมวดสาธารณสุข →</a>`);
 // Keep eligible units visible even if this filter returns only missing or zero denominators.
 const visible=state.profile.errors.some(r=>r.table==='hp_settings')?[]:yearKpis().filter(k=>
  (state.scope==='all'||k.scope===state.scope)&&(state.category==='all'||k.category===state.category||(state.category==='วัคซีนเด็ก'&&k.mmr))&&
  publicationSetting(data('hp_settings'),k.kpi_id,state.year).mode!=='hide');
 const sections=groupHdcReports(visible).map(({label,reports})=>panel(label,table(['ตัวชี้วัด',...units.map(f=>f.short_name)],ageRows(reports,state.year).map(item=>{
  if(item.dose){
   const data=doseData(item);
   const alert=data?.error?'อ่านข้อมูลไม่ได้':data?.stale||Date.now()-Date.parse(data?.fetched_at)>48*3600000?'ข้อมูลค้าง':'';
   const label=`<strong>↳ ${e(item.name)}</strong><br><small>${e(criterion(item))} ${alert}</small>`;
   return [label,...mmrResults(data,item,units,state.year,state.period).map(r=>{
    const status=kpiStatus(r.value,item,r);
    const text=r.eligible?valueLabel(r.value,item)+' · '+fmt(r.numerator)+' / '+fmt(r.denominator):'N/A';
    return `<button class="heat-cell ${status.key}" data-unit="${e(r.facility.short_name)}" data-dose="${item.kpi_id}" data-detail-facility="${r.facility.facility_code}" aria-label="${e([item.name,r.facility.short_name,text,status.text].join(' '))}">${e(text)}<br><small>${statusIcon(status.key)} ${e(status.text)}</small></button>`;
   })];
  }
  const k=item;
  const rows=recordSet(k);
  const link=`<a href="${e(reportHash({...context,table:k.table}))}">${e(k.name)}</a><br><small>${e(criterion(k))}${k.table==='s_ferrous6_12'?' · กดช่องเพื่อดู 2 รอบ':''}</small>`;
  return [link,...units.map(f=>{
   const r=rows.find(item=>item.facility.facility_code===f.facility_code);
   const status=r?.eligible?kpiStatus(r.value,k,r):{key:'na',text:'N/A – ไม่อยู่ในกลุ่มประเมิน'};
   return `<button data-unit="${e(f.short_name)}" class="heat-cell ${status.key}" data-kpi="${k.kpi_id}" data-detail-facility="${f.facility_code}" aria-label="${e(k.name+' '+f.short_name+' '+(r?.eligible?valueLabel(r.value,k)+' '+(isRate(k)?fmt(r.numerator)+' / '+fmt(r.denominator)+' ':''):'')+criterion(k)+' '+status.text)}">${r?.eligible?e(valueLabel(r.value,k)):'N/A'}${r?.eligible&&isRate(k)&&!r.pairIssue?`<br><small>${fmt(r.numerator)} / ${fmt(r.denominator)}</small>`: ''}<br><small>${statusIcon(status.key)} ${e(status.text)}</small></button>`;
  })];
 }))));
 const policy=confirmedTarget('mmr1',state.year)===null?'':'<p class="notice">ตารางปี 2570 ใช้เกณฑ์บริหารและเกณฑ์อ้างอิง J-Report ตามป้ายใต้ชื่อรายการ ใช้ชุดเดียวกันทุกหน้า • วัคซีน ≥ 90% ยกเว้น MMR เข็ม 1 และ 2 ≥ 95%</p>';
 return browsing+policy+'<p class="heat-help">แต่ละช่องแสดงร้อยละ และผลงาน / ตัวหาร เกณฑ์ผ่านอยู่ใต้ชื่อตัวชี้วัด ตัวหารไม่ใช่เกณฑ์ผ่าน<br>✓ ผ่านเป้า · ใกล้เป้า (ยังไม่ผ่าน) · ไม่ผ่าน · ข้อมูลน้อย · ไม่ประเมินเมื่อไม่มีเกณฑ์ยืนยันในปีที่เลือก · ข้อมูลประกอบ · — ข้อมูลขาดหรือตัวหารเป็น 0 ตามข้อความกำกับ · N/A นอกกลุ่มประเมิน <a href="#guide">วิธีอ่านข้อมูล</a></p>'+(sections.length?'<p class="subtle">เลือกชื่อตัวชี้วัดเพื่อเปิดรายงาน HDC หรือเลือกช่องสถานะเพื่อดูผลและลิงก์รายงานของหน่วยนั้น</p>'+sections.join(''):panel('ยังไม่มี KPI ที่พร้อมแสดง','<p>เลือกปีหรือช่วงเวลาอื่นเพื่อดูผลประเมิน หรือเปิดทะเบียนรายงาน HDC ด้านบน</p>'));
}
function trend(){
 const k=currentKpi();
 const rows=recordSet(k);
 const prior=recordSet(k,true);
 const sourceDay=state.hdc[k.kpi_id]?.source_date||thaiToday();
 const started=startedMonths(sourceDay,state.year);
 const hasMonths=rows.some(r=>r.series?.slice(0,started).some(p=>Number.isFinite(p.value)));
 const hasQuarters=rows.some(r=>r.quarters?.slice(0,Math.ceil(started/3)).some(p=>Number.isFinite(p.value)));
 const controls=`<div class="controls">${kpiSelect()}</div>`;
 if(!hasMonths&&!hasQuarters)return panel('แนวโน้มผลงาน',controls+`<p>ไม่พบค่ารายเดือนหรือรายไตรมาสสำหรับตัวกรองนี้ ลองเปลี่ยนปีหรือหน่วยบริการ</p><a href="#heatmap">ดูตารางสถานะตัวชี้วัด →</a>`);
 const key=hasMonths?'series':'quarters';
 const labels=hasMonths?monthNames.slice(0,started):['ไตรมาส 1','ไตรมาส 2','ไตรมาส 3','ไตรมาส 4'].slice(0,Math.ceil(started/3));
 const periods=labels.map((_,i)=>{
  const current=pointRecords(rows,key,i);
  const paired=pairedPeriods(current,pointRecords(prior,key,i),k);
  return {...paired,observed:organization(current,k).value};
 });
 const datasets=[
  {label:`FY${state.year}`,values:periods.map(p=>p.current??p.observed)},
  {label:`FY${state.year-1}`,values:periods.map(p=>p.previous)}
 ];
 const chart=hasMonths?runChart(datasets,labels,v=>valueLabel(v,k)):columnChart(datasets,labels);
 const comparison=table([hasMonths?'เดือน':'ไตรมาส','ผลงานปีนี้','ช่วงเดียวกันปีก่อน','หน่วยที่เทียบได้','ผลต่าง'],periods.map((p,i)=>[
  labels[i],e(valueLabel(p.current??p.observed,k)),e(p.units?valueLabel(p.previous,k):noComparison),
  p.units?fmt(p.units):'—',p.units?e(fmt(p.current-p.previous,1)+' '+(k.unit==='%'?'จุดร้อยละ':k.unit)):'—'
 ]));
 return panel(hasMonths?'แนวโน้มผลงานรายเดือน':'แนวโน้มผลงานรายไตรมาส',controls+chart+comparison,
  'เมื่อมีข้อมูลทั้งสองปี ใช้เฉพาะหน่วยที่มีข้อมูลในช่วงเดียวกันทั้งสองปี • '+(started<12?`ข้อมูลถึง ${formatSourceDate(sourceDay)} ไม่แสดงช่วงที่ยังไม่ถึง ช่วงล่าสุดอาจยังไม่ครบ`:'แสดงเฉพาะช่วงที่มีฟิลด์จริง'));
}
function compare(){const units=state.facilities.filter(f=>state.selected.has(f.facility_code));const selectors=`<div class="facility-list">${state.facilities.map(f=>`<label><input type="checkbox" data-compare="${f.facility_code}" ${state.selected.has(f.facility_code)?'checked':''}>${e(f.short_name)}</label>`).join('')}</div>`;if(units.length<2)return selectors+'<div class="notice">เลือกอย่างน้อย 2 หน่วยบริการเพื่อเปรียบเทียบ</div>';const k=currentKpi();const rows=recordSet(k).filter(r=>state.selected.has(r.facility.facility_code));const started=startedMonths(state.hdc[k.kpi_id]?.source_date||thaiToday(),state.year);const resource=units.map(f=>{const code=f.facility_code;const pop=data('hp_population').find(r=>r.facility_code===code&&+r.fiscal_year===state.year);const staff=data('hp_staff').filter(r=>r.facility_code===code&&+r.fiscal_year===state.year);const vhv=data('hp_volunteers').find(r=>r.facility_code===code&&+r.fiscal_year===state.year);const budget=sum(profileRows('hp_budget_monthly').filter(r=>r.facility_code===code&&r.review_status==='accepted').map(r=>r.amount));const finance=sum(profileRows('hp_finance_monthly').filter(r=>r.facility_code===code&&r.review_status==='accepted').map(r=>r.amount));const ncd=sum(ncdSummary(profileRows('hp_ncd_monthly').filter(r=>r.facility_code===code)).map(r=>r.total));const cd=sum(profileRows('hp_cd_monthly').filter(r=>r.facility_code===code).map(r=>r.case_count));return [e(f.short_name),f.area_unit?fmt(pop?.population):'N/A',fmt(sum(staff.map(r=>r.staff_count))),fmt(vhv?.volunteer_count),fmt(budget,2),fmt(finance,2),fmt(ncd),fmt(cd)];});return selectors+panel('เปรียบเทียบผลงาน HDC',`<div class="controls">${kpiSelect()}</div>${bars(rows.map(r=>({label:r.facility.short_name,value:r.value})),Number.isFinite(k.target)?k.target:null,v=>valueLabel(v,k))}${metricTable(rows,k)}${columnChart(rows.filter(r=>r.eligible).map(r=>({label:r.facility.short_name,values:r.series.slice(0,started).map(p=>p.value)})),monthNames.slice(0,started),Number.isFinite(k.target)?k.target:null)}`)+panel('ทรัพยากรและ Hospital Profile',table(['หน่วยบริการ','ประชากรพื้นที่','บุคลากร','อสม.','งบประมาณ','เบิกจ่าย','NCD','โรคติดต่อ'],resource),'ค่าโรครวมใช้เปรียบเทียบภาระข้อมูล ไม่ใช่จำนวนบุคคลไม่ซ้ำ');}
function spendingMeter({budget,finance}){
 const used=percent(finance,budget);
 return used===null?'':chartBlock('wallet','เบิกจ่ายแล้ว','แถบเต็มเท่ากับแผนที่ยืนยันแล้วทั้งปี',reportBars([{name:'เบิกจ่าย',value:used,text:fmt(used,2)+'%'}],'ร้อยละการเบิกจ่าย',null,{max:Math.max(100,used)}));
}
function profile(){let f=state.facilities.find(f=>f.facility_code===state.facility)??state.facilities[0];const code=f.facility_code;const pop=data('hp_population').find(r=>r.facility_code===code&&+r.fiscal_year===state.year);const staff=data('hp_staff').filter(r=>r.facility_code===code&&+r.fiscal_year===state.year);const vhv=data('hp_volunteers').find(r=>r.facility_code===code&&+r.fiscal_year===state.year);const detail=data('hp_facility_profiles').find(r=>r.facility_code===code);const count=sum(staff.map(r=>r.staff_count));const support=sum(staff.map(r=>r.support_count));const totals={budget:sum(data('hp_budget_monthly').filter(r=>r.facility_code===code&&+r.fiscal_year===state.year&&r.review_status==='accepted').map(r=>r.amount)),finance:sum(data('hp_finance_monthly').filter(r=>r.facility_code===code&&periodMatches(r,state.year,state.period)&&r.review_status==='accepted').map(r=>r.amount))};const ratio=(a,b)=>number(a)!==null&&number(b)>0?'1 : '+fmt(a/b):'—';return panel(f.facility_name,`<div class="link-row"><span class="inline-code">รหัส ${code}</span><span>${f.area_unit?'หน่วยพื้นที่รับผิดชอบ':'หน่วยบริการ ไม่มีประชากรพื้นที่รับผิดชอบ'}</span><span>${e(detail?.address??'ที่อยู่: — ไม่มีข้อมูลต้นทาง')}</span></div>`, '',canEdit(code)?`<button class="primary" data-edit-profile="${code}">แก้ไขข้อมูลพื้นฐาน</button>`:'')+`<div class="grid stats">${stat('ประชากร',f.area_unit?fmt(pop?.population):'N/A','พื้นที่รับผิดชอบ',true)}${stat('หลังคาเรือน',f.area_unit?fmt(pop?.households):'N/A')}${stat('ชุมชน',f.area_unit?fmt(pop?.communities):'N/A')}${stat('เจ้าหน้าที่',fmt(count))}${stat('บุคลากรสนับสนุน',fmt(support))}${stat('อสม.',fmt(vhv?.volunteer_count))}${stat('ประชากรชาย',f.area_unit?fmt(pop?.male):'N/A')}${stat('ประชากรหญิง',f.area_unit?fmt(pop?.female):'N/A')}</div>`+`<div class="grid half-columns">${panel('กำลังคนและสัดส่วนรับผิดชอบ',table(['รายการ','จำนวน'],[['ประชากรต่อเจ้าหน้าที่',f.area_unit?ratio(pop?.population,count):'N/A'],['หลังคาเรือนต่อ อสม.',f.area_unit?ratio(pop?.households,vhv?.volunteer_count):'N/A'],...staff.map(r=>[e(r.profession),fmt(r.staff_count)])]))}${panel('งบประมาณ',spendingMeter(totals)+table(['รายการ','บาท'],[['แผนที่ยืนยันแล้ว',fmt(totals.budget,2)],['เบิกจ่าย',fmt(totals.finance,2)],['คงเหลือ',totals.budget!==null&&totals.finance!==null?fmt(totals.budget-totals.finance,2):'—'],['ร้อยละเบิกจ่าย',fmt(percent(totals.finance,totals.budget),2)+'%']]))}</div>`+panel('HDC Performance',table(['ตัวชี้วัด','ตัวตั้ง','ตัวหาร','ผลงาน','สถานะ'],yearKpis().filter(published).map(k=>{const r=recordSet(k).find(r=>r.facility.facility_code===code);return [`<button class="table-link" data-kpi="${k.kpi_id}" data-detail-facility="${code}">${e(k.name)}</button>`,r?.eligible?fmt(r.numerator):'N/A',r?.eligible?fmt(r.denominator):'N/A',r?.eligible?e(valueLabel(r.value,k)):'N/A',r?.eligible?badge(kpiStatus(r.value,k,r)):badge({key:'na',text:'N/A – ไม่อยู่ในกลุ่มประเมิน'})];})))+panel('โรคเรื้อรังและโรคติดต่อ',table(['กลุ่ม','โรค','จำนวน'],[...ncdSummary(data('hp_ncd_monthly').filter(r=>r.facility_code===code&&periodMatches(r,state.year,state.period))).map(r=>['NCD',e(r.disease),fmt(r.total)]),...data('hp_cd_monthly').filter(r=>r.facility_code===code&&periodMatches(r,state.year,state.period)).map(r=>['โรคติดต่อ',e(r.disease),fmt(r.case_count)])]),'จำนวนรวมรายโรคอาจนับคนเดียวในหลายโรคได้')+panel('ข้อมูลเพิ่มเติม',e(detail?.notes??'— ยังไม่มีข้อมูลเพิ่มเติม'),'วันที่ข้อมูลพื้นฐานต้นทาง: '+formatSourceDate(pop?.source_updated_at));}
let financeTab='overview', financeAdjustUnit='';
function finance(){
 const adjusting=financeTab==='adjust';
 const tabButton=(key,label)=>`<button type="button" data-finance-tab="${key}" aria-pressed="${financeTab===key}" aria-controls="finance-${key}">${label}</button>`;
 return `<div class="finance-page-tabs" role="group" aria-label="งบประมาณและการเงิน">
  ${tabButton('overview','ภาพรวมงบประมาณ')}${tabButton('adjust','ปรับแผนปี 2570')}
 </div>
 <div id="finance-overview"${adjusting?' hidden':''}>${financeOverview()}</div>
 <section id="finance-adjust" class="panel" aria-label="ปรับแผนปี 2570"${adjusting?'':' hidden'}>${financeAdjustment()}</section>`;
}
function financeAdjustment(){
 const heading='<h2>ปรับแผนปี 2570</h2><p class="subtle">ตรวจแผนอนุมัติเดิมและบันทึกร่างโอนลด–โอนเพิ่มตามสิทธิ์ของหน่วยบริการ โดยคงวงเงินรวมเดิม</p>';
 if(!currentSession())return heading+'<p>เข้าสู่ระบบด้วยบัญชีเจ้าหน้าที่เพื่อเปิดแผนของหน่วยบริการ</p><button type="button" class="primary" id="finance-login">เข้าสู่ระบบเพื่อปรับแผน</button>';
 if(mustChangePassword())return heading+'<p role="status">กรุณาเปลี่ยนรหัสผ่านชั่วคราวก่อนเปิดแผน</p>';
 const units=state.facilities.filter(f=>canViewTransfer(state.permissions,f.facility_code));
 if(!units.length)return heading+'<p role="status">ยังไม่มีสิทธิ์เข้าถึงแผนของหน่วยบริการ หากเพิ่งเข้าสู่ระบบ กรุณารอให้ข้อมูลบัญชีโหลด หรือแจ้งผู้ดูแลระบบ</p>';
 const includes=code=>units.some(f=>f.facility_code===code);
 const code=includes(financeAdjustUnit)?financeAdjustUnit:includes(state.facility)?state.facility:units.length===1?units[0].facility_code:'';
 return heading+`<div class="controls"><label>หน่วยบริการ<select id="finance-adjust-unit"><option value="">เลือกหน่วยบริการ</option>${units.map(f=>`<option value="${e(f.facility_code)}" ${code===f.facility_code?'selected':''}>${e(f.short_name||f.facility_name)}</option>`).join('')}</select></label></div>
  <div id="transfers" style="min-width:0;max-width:100%"${code?'':' hidden'}></div>`;
}
function mountFinanceAdjustment(){
 const root=$('transfers'), code=$('finance-adjust-unit')?.value;
 if(!root||!code||financeTab!=='adjust'||root.dataset.unit===code)return;
 root.dataset.unit=code;
 void mountTransfers(root,rest,state.permissions,currentSession()?.user?.id,e,code,state.facilities.find(f=>f.facility_code===code)?.short_name??'');
}
function showFinanceTab(tab){
 financeTab=tab;
 for(const key of ['overview','adjust']){
  const selected=key===tab;
  $('finance-'+key).hidden=!selected;
  document.querySelector('[data-finance-tab="'+key+'"]').setAttribute('aria-pressed',String(selected));
 }
 mountFinanceAdjustment();
}
function financeOverview(){const units=facilities();const rows=units.map(f=>{const budget=sum(profileRows('hp_budget_monthly').filter(r=>r.facility_code===f.facility_code&&r.review_status==='accepted').map(r=>r.amount));const spent=sum(profileRows('hp_finance_monthly').filter(r=>r.facility_code===f.facility_code&&r.review_status==='accepted').map(r=>r.amount));return {f,budget,spent,remaining:budget!==null&&spent!==null?budget-spent:null,rate:percent(spent,budget)};});const totals=summaryTotals();const monthly=fiscalMonths.map(m=>sum(profileRows('hp_finance_monthly').filter(r=>+r.period.slice(5,7)===m&&r.review_status==='accepted').map(r=>r.amount)));const asOf=spendingAsOf(profileRows('hp_finance_monthly').filter(r=>r.review_status==='accepted').map(r=>({month:+r.period.slice(5,7),facility_code:r.facility_code})),fiscalMonths);const asOfText=asOf?'ข้อมูลที่ยืนยันแล้วถึง '+monthNames[asOf.index]+(asOf.units<units.length?' (มี '+asOf.units+'/'+units.length+' หน่วย)':''):'ยังไม่มียอดเบิกจ่ายที่ยืนยันแล้ว';const content=`<div class="grid stats money-stats">${stat(state.year>=2570?'วงเงินอนุมัติทั้งปี':'แผนเงินที่ยืนยันแล้ว',fmt(totals.budget,2),'บาท',true)}${stat('เบิกจ่าย',fmt(totals.finance,2),'บาท • '+asOfText)}${stat('คงเหลือ',totals.budget!==null&&totals.finance!==null?fmt(totals.budget-totals.finance,2):'—','บาท')}${stat('ร้อยละเบิกจ่าย',fmt(percent(totals.finance,totals.budget),2)+'%','เทียบแผนเงินทั้งปี')}</div>`;return `<div class="notice">${e(financeNotice(totals))}${state.year>=2570&&currentSession()?' <a href="#spending">เปิดติดตามแผนใช้เงิน →</a>':''}</div>`+content+panel('งบประมาณรายหน่วยบริการ',table(['หน่วยบริการ','แผนทั้งปี','เบิกจ่าย','คงเหลือ','ร้อยละ'],rows.map(r=>[`<button class="table-link" data-finance="${r.f.facility_code}">${e(r.f.short_name)}</button>`,fmt(r.budget,2),fmt(r.spent,2),fmt(r.remaining,2),fmt(r.rate,2)+'%'])),'คลิกชื่อหน่วยเพื่อดูยอดจ่ายรายเดือน',`<button data-export="finance">ส่งออก CSV</button>`)+panel('ร้อยละการเบิกจ่ายสะสม เปรียบเทียบรายหน่วยบริการ',columnChart([{label:'เบิกจ่าย (%)',values:rows.map(r=>r.rate)}],rows.map(r=>r.f.short_name),80),asOfText+' • ร้อยละเทียบแผนเงินทั้งปี • เส้นประ: เป้าหมายบริหาร 80% ตามที่ผู้ดูแลกำหนด')+panel('แนวโน้มการเบิกจ่าย',columnChart([{label:'ยอดจ่าย (บาท)',values:monthly}],monthNames),asOfText)+panel('ยอดเบิกจ่ายรายเดือน',table(['เดือน',...units.map(f=>f.short_name),'รวม'],fiscalMonths.map((m,i)=>[monthNames[i],...units.map(f=>fmt(sum(profileRows('hp_finance_monthly').filter(r=>r.facility_code===f.facility_code&&+r.period.slice(5,7)===m&&r.review_status==='accepted').map(r=>r.amount)),2)),fmt(monthly[i],2)])),'ช่องว่างหมายถึงไม่มีรายการเดือนนั้น ไม่ถือเป็นศูนย์');}
function ncdHistoryContext(snapshot){
 const currentUnits=state.facilities.filter(f=>f.active&&f.area_unit).map(f=>f.facility_code).sort();
 const unit=state.facility==='all'?'ALL_AREA':state.facility;
 if(unit==='ALL_AREA'&&currentUnits.join(',')!==snapshot.areaUnits.join(','))
  return {message:'ขอบเขตหน่วยพื้นที่ต่างจากชุดข้อมูลย้อนหลัง เลือกหน่วยบริการรายแห่งเพื่อดูข้อมูล'};
 const selectedUnit=state.facilities.find(f=>f.facility_code===unit&&f.active&&f.area_unit);
 if(unit!=='ALL_AREA'&&(!selectedUnit||!snapshot.areaUnits.includes(unit)))
  return {message:'หน่วยที่เลือกไม่มีข้อมูลในขอบเขตพื้นที่สำหรับชุดย้อนหลัง'};
 const visible=(metric,year)=>{
  const id=ncdHistoryKpi(metric);
  return !id||publicationSetting(data('hp_settings'),id,year).mode!=='hide';
 };
 return {unit,name:unit==='ALL_AREA'?'รวม 7 หน่วยพื้นที่':selectedUnit.short_name,visible};
}
function ncdHistoryPanel(){
 const title='แนวโน้มเบาหวานและความดันย้อนหลัง';
 if(state.ncdHistoryError)return panel(title,'<p>อ่านชุดข้อมูลย้อนหลังไม่สำเร็จ <button id="retry-ncd-history">ลองใหม่</button></p>');
 if(!state.ncdHistory||state.loading&&!Object.hasOwn(state.profile.tables,'hp_settings'))
  return panel(title,'<p role="status">กำลังอ่านข้อมูลย้อนหลัง…</p>');
 if(state.profile.errors.some(error=>error.table==='hp_settings'))
  return panel(title,'<p>ยังอ่านการตั้งค่าการเผยแพร่ไม่สำเร็จ</p>');
 const snapshot=state.ncdHistory;
 const {unit,name,message,visible}=ncdHistoryContext(snapshot);
 if(message)return panel(title,`<p>${e(message)}</p>`);
 const metric=state.ncdHistoryMetric??'dm_new_cases';
 return panel(title,ncdHistoryView({snapshot,metric,unit,name,table,visible}));
}
const thisFiscalYear=()=>{const now=new Date(Date.now()+7*36e5);return fiscalYear(now.getUTCFullYear(),now.getUTCMonth()+1);};
function diseasePage(){
 const title='วิเคราะห์รายโรค',topic=topicOf(state.diseaseTopic);
 const tabs=`<nav class="disease-tabs" aria-label="เลือกโรค">${Object.entries(topics).map(([key,{label}])=>`<a href="${e(filterHash({...state,diseaseTopic:key}))}"${key===topic?' aria-current="page"':''}>${icon(topicIcons[key])}${e(label)}</a>`).join('')}</nav><p class="subtle">โรคที่มีหน้าของตัวเอง: <a href="#ncd-cycle">เบาหวานและความดัน</a> • <a href="#cancer">มะเร็ง</a> • <a href="#cd">โรคติดต่อ</a></p>`;
 const allUnits=state.facilities.filter(f=>f.active&&f.area_unit),units=allUnits.filter(f=>state.facility==='all'||f.facility_code===state.facility);
 if(!units.length)return panel(title,tabs+'<p>หน่วยบริการนี้ไม่มีพื้นที่รับผิดชอบ กรุณาเลือกหน่วยพื้นที่หรือทุกหน่วย</p>');
 if(state.diseaseError)return panel(title,tabs+'<p>โหลดข้อมูลไม่สำเร็จ <button id="retry-disease">ลองใหม่</button></p>');
 if(!state.diseaseData||state.loading&&!Object.hasOwn(state.profile.tables,'hp_settings'))return panel(title,tabs+'<p role="status">กำลังโหลดข้อมูลรายโรค…</p>');
 if(state.profile.errors.some(error=>error.table==='hp_settings'))return panel(title,tabs+'<p>ยังอ่านการตั้งค่าการเผยแพร่ไม่สำเร็จ</p>');
 const bar=originalNeeds().length?originalBar(originalState()):'';
 return panel(title,tabs+bar)+diseasePanels({data:showOriginal()?{...state.diseaseData,...original.disease}:state.diseaseData,topic,units,allUnits,year:state.year,inProgress:state.year===thisFiscalYear(),
  ownLabel:state.facility==='all'?'รวม '+units.length+' หน่วย':units[0].short_name??units[0].facility_name,
  shown:table=>!state.kpis.some(k=>k.table===table&&publicationSetting(data('hp_settings'),k.kpi_id,state.year).mode==='hide')}).map(([heading,body,note])=>panel(heading,body,note)).join('');
}
function ncdCyclePage(){
 const title='ภาพรวม NCD ครบวงจร';
 const units=state.facilities.filter(f=>f.active&&f.area_unit&&(state.facility==='all'||f.facility_code===state.facility));
 if(!units.length)return panel(title,'<p>หน่วยบริการนี้ไม่มีพื้นที่รับผิดชอบ กรุณาเลือกหน่วยพื้นที่หรือทุกหน่วย</p>');
 if(state.cycleError||state.reportError||state.ncdHistoryError)return panel(title,'<p>โหลดข้อมูลไม่สำเร็จ <button id="retry-ncd-cycle">ลองใหม่</button></p>');
 if(!state.cycle||!state.reportDatasets||!state.ncdHistory||state.loading&&!Object.hasOwn(state.profile.tables,'hp_settings'))return panel(title,'<p role="status">กำลังโหลดข้อมูล NCD…</p>');
 if(state.profile.errors.some(error=>error.table==='hp_settings'))return panel(title,'<p>ยังอ่านการตั้งค่าการเผยแพร่ไม่สำเร็จ</p>');
 const view=cycleView({units,year:state.year,tables:cycleTables,inProgress:state.ncdHistory.partialFiscalYears.includes(state.year),
  ownLabel:state.facility==='all'?'รวม '+units.length+' หน่วยพื้นที่':units[0].short_name??units[0].facility_name,
  published:table=>!state.kpis.some(k=>k.table===table&&publicationSetting(data('hp_settings'),k.kpi_id,state.year).mode==='hide'),
  model:cycleModel({cycle:state.cycle,datasets:state.reportDatasets,history:state.ncdHistory,codes:units.map(u=>u.facility_code),year:state.year})});
 return panel(title,view.steps,'ข้อมูล HDC ตั้งแต่ประชากร คัดกรอง ติดตาม รักษา จนถึงการตรวจประจำปี')+panel('ตัวชี้วัด NCD และจำนวนที่ต้องทำเพิ่ม',view.table);
}
function ncdDashboard(){
 const indicators=kpis().filter(k=>k.category==='NCD'&&k.source==='HDC');
 const content=state.loading&&!indicators.length
  ?'<div class="empty" role="status">กำลังโหลดข้อมูล HDC…</div>'
  :kpiCards(indicators);
 const comparisons=new Map(indicators.map(k=>[k.kpi_id,aggregate(k)]));
 if(state.ncdHistory&&state.period==='all'&&state.scope!=='SERVICE'&&
    Object.hasOwn(state.profile.tables,'hp_settings')&&!state.profile.errors.some(r=>r.table==='hp_settings')){
  const {unit,visible}=ncdHistoryContext(state.ncdHistory);
  const entry=unit?ncdAnnualPoints(state.ncdHistory,'dm_suspected_follow_up',unit,visible)
   .find(({year})=>year===state.year):null;
  if(Number.isFinite(entry?.point[0]))comparisons.set('S_DM_SCREEN_FOLLOW',{value:entry.point[0],historyDate:entry.point[2]});
 }
 const comparison=ncdHdcComparison(comparisons);
 const control=Object.fromEntries(state.kpis.filter(k=>['s_dm_control','s_ht_control'].includes(k.table)&&published(k)).map(k=>[k.table,state.hdc[k.kpi_id]]));
 const context={datasets:state.reportDatasets,control,facilities:state.facilities,year:state.year,period:state.period,facility:state.facility,stageIndex:state.ncdGraphStage,diseaseIndex:state.ncdGraphDisease,sort:state.ncdGraphSort};
 state.ncdStageContext=context;
 const stages=ncdStageTable(context);
 const reportStatus=!state.reportDatasets?(state.reportError?'<p>โหลดข้อมูลผู้ป่วย HDC ไม่สำเร็จ <button id="retry-hdc-reports">ลองใหม่</button></p>':'<p role="status">กำลังโหลดข้อมูลผู้ป่วย HDC…</p>'):'';
 return ncdHistoryPanel()+panel('เบาหวานและความดันโลหิตสูงรายหน่วย',reportStatus+stages,'ปีงบประมาณ '+state.year+' • ผู้ป่วยรายใหม่ → ผู้ป่วยในเขตรับผิดชอบ → ผลการควบคุมโรค')
  +panel('คัดกรองและติดตามเบาหวาน–ความดันโลหิตสูง',comparison,'ร้อยละจาก HDC ตามตัวกรองด้านบน • การติดตามคิดจากกลุ่มสงสัยป่วย')
  +panel('ตัวชี้วัดโรคไม่ติดต่อจาก HDC',content,'ผลตามตัวกรองด้านบน • เลือกการ์ดเพื่อดูผลรายหน่วยและรายงานต้นทาง')
  +diseaseView('ncd');
}
function diseaseView(kind){return (kind==='ncd'?ncdView:cdView)({rows:data(kind==='ncd'?'hp_ncd_monthly':'hp_cd_monthly'),population:data('hp_population'),units:facilities(),year:state.year,period:state.period,rate:state.rateMode,selectedDisease:state.disease,panel,table});}
function quality(){const failures=state.kpis.filter(k=>state.hdc[k.kpi_id]?.error);const missing=state.kpis.flatMap(k=>recordSet(k).filter(r=>r.eligible&&r.value===null&&!r.zero_denominator).map(r=>({k,r})));const unresolved=data('hp_data_quality').filter(r=>!r.resolved);const rows=state.kpis.map(k=>{const response=state.hdc[k.kpi_id];const records=recordSet(k);const eligibleRows=records.filter(r=>r.eligible);const noDen=eligibleRows.filter(r=>r.missing_denominator&&r.row_count>0);const age=response?.source_date?Date.now()-Date.parse(String(response.source_date).replace(/^(\d{4})(\d{2})(\d{2}).*$/,'$1-$2-$3T00:00:00+07:00')):null;return [e(k.name),badge(response?.error?{key:response.stale?'near':'low',text:response.stale?'ข้อมูลแคช • API ขัดข้อง':'API ขัดข้อง'}:{key:'pass',text:'API ตอบสำเร็จ'}),`${eligibleRows.filter(r=>r.value!==null).length}/${eligibleRows.length}`,fmt(eligibleRows.filter(r=>r.value===null&&!r.zero_denominator&&!noDen.includes(r)).length),fmt(noDen.length),fmt(eligibleRows.filter(r=>r.zero_denominator).length),e(formatSourceDate(response?.source_date)),response?.fetched_at?e(formatSourceDate(response.fetched_at)):'—',age!==null&&age>runtime.staleDays*86400000?'ข้อมูลเกิน '+runtime.staleDays+' วัน':'—',e(response?.error??'')];});return `<div class="grid stats">${stat('API มีปัญหา',fmt(failures.length))}${stat('KPI / หน่วยขาดข้อมูล',fmt(missing.length))}${currentSession()?stat('รายการรอตรวจสอบ',fmt(unresolved.length)):''}${stat('Hospital Profile',state.profile.errors.length?'เชื่อมต่อบางส่วน':'เชื่อมต่อแล้ว')}</div>`+panel('สถานะ HDC และความครบถ้วน',table(['ตัวชี้วัด','สถานะ','มีข้อมูล','ข้อมูลขาด','ขาดตัวหาร','ตัวหารเป็น 0','วันที่ข้อมูล','ดึงสำเร็จล่าสุด','ความเก่า','รายละเอียด'],rows))+(currentSession()?panel('ข้อมูล Hospital Profile ที่ต้องตรวจสอบ',table(['หน่วยบริการ','ประเภท','รายละเอียด','สถานะ'],data('hp_data_quality').map(r=>[e(r.facility_code),e(r.issue_type),e(r.detail),r.resolved?badge({key:'pass',text:'ตรวจสอบแล้ว'}):badge({key:'low',text:'รอตรวจสอบ'})])),'วันที่ต้นทางของชุดเดิมไม่ระบุ; เวลาย้ายข้อมูลไม่ใช่วันที่ข้อมูลอัปเดต'):'')+panel('ตรวจ master หน่วยบริการ',table(['รหัส','หน่วยบริการ','พื้นที่','บริการ'],state.facilities.map(f=>[e(f.facility_code),e(f.facility_name),f.area_unit?badge({key:'pass',text:'มีพื้นที่'}):'N/A',f.service_unit?badge({key:'pass',text:'บริการ'}):'—'])))+panel('ทะเบียนรายงาน HDC เดิม',`<details><summary>ตรวจรายการรายงาน ${state.inventory.length} รายการ</summary>${table(['ตาราง','รายงาน','สถานะ'],state.inventory.map(r=>[e(r.table),r.source_url?`<a href="${e(r.source_url)}" target="_blank" rel="noopener">${e(r.title)}</a>`:e(r.title),r.integrated?'เชื่อมในระบบใหม่':'นิยามเดิม • ยังไม่รวมการคำนวณใหม่']))}</details>`,'รายการที่ยังไม่ยืนยัน scope/สูตรจะไม่ถูกนำมาประเมิน KPI อัตโนมัติ');}
function mainYearPanel(){const year=primaryYear(data('hp_settings'));return panel('ปีงบประมาณหลักที่แสดงหน้าเว็บ','<p>สถานะ: <strong>'+(year?'ปีงบประมาณ '+year:'ยังไม่กำหนด — ใช้ปี 2569 เป็นค่าเริ่มต้น')+'</strong></p><form id="main-year-form" class="controls"><label>กำหนดปีหลัก<select name="year"><option value="" '+(!year?'selected':'')+'>ยังไม่กำหนด</option>'+[2568,2569,2570].map(y=>'<option value="'+y+'" '+(year===y?'selected':'')+'>'+y+'</option>').join('')+'</select></label><button type="submit" class="primary">บันทึกปีหลัก</button><div id="main-year-notice" role="status">'+e(state.mainYearNotice??'')+'</div></form><p class="subtle">การบันทึกกำหนดปีเริ่มต้นสำหรับผู้เปิดเว็บครั้งใหม่ ผู้ชมยังเลือกดูปีอื่นเองได้ และไม่มีการเปลี่ยนปีอัตโนมัติตามวันที่</p>');}
function manage(){
 const {selected,nav,cards}=manageMenu(state.manageSection,admin());
 let body='';
 if(selected==='home')body=panel('เลือกหมวดที่ต้องการจัดการ',cards);
 if(selected==='data')body=panel('เตรียมข้อมูลปีงบประมาณ 2570','<p>กรอกพร้อมตัวเลขอ้างอิงปี 2569 ตรวจ CSV ก่อนบันทึก และดูผลต่างสองปีในหน้าเดียว</p><a class="unit-link" href="#annual-entry">เปิดหน้ากรอก / นำเข้า / เปรียบเทียบ →</a>')+manageData();
 if(selected==='units')body=panel('ข้อมูลหน่วยบริการ','<p>เลือกหน่วยเพื่อจัดการบริการและข้อมูลติดต่อ เจ้าหน้าที่บันทึกร่าง ADMIN ตรวจเผยแพร่</p><div class="manage-cards">'+state.facilities.filter(f=>canEdit(f.facility_code)).map(f=>'<a class="manage-card" href="#unit/'+f.facility_code+'/manage"><h3>'+e(f.short_name)+'</h3><p>รหัส '+e(f.facility_code)+'</p><span>จัดการข้อมูลหน่วย →</span></a>').join('')+'</div><a href="#units">ดูข้อมูลหน่วยบริการทั้งหมด →</a>');
 if(selected==='personnel')body=panel('บุคลากรและรูปภาพ','<p>จัดการรายชื่อ บทบาทหัวหน้าหน่วย เชื่อมบัญชี และเปลี่ยนภาพตามสิทธิ์</p><a class="unit-link" href="#personnel">เปิดหน้าจัดการบุคลากร →</a>');
 if(selected==='kpi')body=panel('การแสดงผล KPI','<p>ตรวจข้อมูล HDC และกำหนดรายการที่แสดงต่อผู้บริหารตามปีงบประมาณ</p><a class="unit-link" href="#kpi-admin">เปิดหน้าจัดการ KPI →</a>');
 if(selected==='year')body=mainYearPanel();
 if(selected==='accounts')body=accountPanel();
 if(selected==='permissions')body=permissionsPanel();
 if(selected==='release')body=panel('เวอร์ชันและประวัติการปรับปรุง','<p class="release-credit">'+e(credit)+'</p>'+table(['เวอร์ชัน','วันที่','รายละเอียด'],release.history.map(r=>[e(r.version),e(r.date),e(r.description)])));
 return nav+'<div class="manage-section">'+body+'</div>';
}

function manageDataFilters(inputs=[['year','ปีงบประมาณ'],['period','ช่วงเวลา'],['facility','หน่วยบริการ']]){
 return '<div class="controls manage-data-filters">'+inputs.map(([id,label])=>
  '<label>'+label+'<select data-manage-filter="'+id+'">'+[...$(id).options].map(option=>
   '<option value="'+e(option.value)+'"'+(String(state[id])===option.value?' selected':'')+'>'+e(option.text)+'</option>'
  ).join('')+'</select></label>'
 ).join('')+'</div>';
}
function manageData(){if(!currentSession())return panel('เข้าสู่ระบบเพื่อจัดการข้อมูล','<p>เข้าสู่ระบบด้วยบัญชีเจ้าหน้าที่เทศบาลเพื่อจัดการข้อมูลตามสิทธิ์ของหน่วยบริการ</p><button id="manage-login" class="primary">เข้าสู่ระบบ</button><p class="subtle">บัญชี Hospital Profile เดิมยังใช้กับระบบเดิมได้ รหัสผ่านเดิมไม่ได้ย้ายเข้า Supabase</p>');if(!state.permissions.length)return panel('บัญชีนี้ยังไม่ได้รับมอบหมายหน่วยบริการ',`<p>แจ้งรหัสผู้ใช้ต่อผู้ดูแลระบบเพื่อกำหนดสิทธิ์</p><p class="inline-code">${e(currentSession().user.id)}</p>`);const labels=Object.entries(tableLabels).filter(([name])=>admin()||!['hp_settings','hp_data_quality'].includes(name));const list=data(state.manageTable).filter(r=>state.manageTable!=='hp_settings'||!['kpi_publication','display'].includes(r.category)).filter(r=>(!r.facility_code||canEdit(r.facility_code))&&(!r.fiscal_year||periodMatches(r,state.year,state.period))&&(state.facility==='all'||!r.facility_code||r.facility_code===state.facility)).filter(r=>!state.search||JSON.stringify(r).toLowerCase().includes(state.search.toLowerCase()));const keys=['facility_code','period','fiscal_year','disease','case_type','profession','staff_count','support_count','amount','case_count','visit_count','service_name','review_status','detail','resolved','category','setting_key'].filter(k=>list.some(r=>k in r));const heading=['หน่วยบริการ','เดือน','ปีงบประมาณ','โรค','ประเภทราย','วิชาชีพ','บุคลากร','สนับสนุน','ยอดเงิน','จำนวนราย','จำนวนครั้ง','บริการ','สถานะตรวจสอบ','รายละเอียด','แก้ไขแล้ว','หมวด','รหัสตั้งค่า'];const headings=keys.map(k=>heading[['facility_code','period','fiscal_year','disease','case_type','profession','staff_count','support_count','amount','case_count','visit_count','service_name','review_status','detail','resolved','category','setting_key'].indexOf(k)]);return panel('เพิ่มและแก้ไขข้อมูล',manageDataFilters()+`<div class="controls"><label>ประเภทข้อมูล<select id="manage-table">${labels.map(([name,label])=>`<option value="${name}" ${state.manageTable===name?'selected':''}>${e(label)}</option>`).join('')}</select></label><label>ค้นหารายการ<input id="manage-search" value="${e(state.search)}" placeholder="รหัสหน่วย / ชื่อโรค / เดือน"></label><button id="add-record" class="primary" ${state.year>=2570&&['hp_budget_monthly','hp_finance_monthly'].includes(state.manageTable)?'disabled title="คำนวณจากหน้าติดตามแผนใช้เงิน"':''}>+ เพิ่มรายการ</button><button data-export="manage">ส่งออก CSV</button></div>${table([...headings,'จัดการ'],list.slice(0,300).map(r=>[...keys.map(k=>e(r[k])),r.fiscal_year>=2570&&['hp_budget_monthly','hp_finance_monthly'].includes(state.manageTable)?'<a href="#spending">คำนวณจากติดตามแผนใช้เงิน</a>':`<button data-edit-record="${e(r.id??r.setting_key)}">แก้ไข</button> <button class="danger" data-delete-record="${e(r.id??r.setting_key)}">ลบ</button>`]))}<p class="subtle">${list.length} รายการ • ประวัติการเปลี่ยนแปลงบันทึกใน Audit Log</p>`, 'สิทธิ์ตรวจสอบโดย RLS ในฐานข้อมูลทุกครั้ง');}
function permissionsPanel(){return admin()?panel('สิทธิ์ผู้ใช้งาน',`<p class="subtle">ใช้รหัส UUID ของบัญชี Supabase ที่มีอยู่ การกำหนด ADMIN จะให้สิทธิ์ครบทุกหน่วย</p><form id="permissions-form" class="form-grid"><label>รหัสผู้ใช้ (UUID)<input name="user_id" required pattern="[0-9a-fA-F-]{36}"></label><label>หน่วยบริการ<select name="facility_code"><option value="">ทุกหน่วย (MONITOR ดูอย่างเดียว)</option>${state.facilities.map(f=>`<option value="${f.facility_code}">${e(f.short_name)}</option>`).join('')}</select></label><label>สิทธิ์<select name="role"><option>STAFF</option><option>MONITOR</option><option>ADMIN</option></select></label><button type="submit" class="primary">บันทึกสิทธิ์</button><div class="form-error" id="permissions-error"></div></form>${table(['ผู้ใช้','หน่วย','สิทธิ์','จัดการ'],state.permissions.map(p=>[e(p.user_id),e(p.facility_code??'ทุกหน่วย · ดูอย่างเดียว'),e(p.role),`<button class="danger" data-revoke-user="${p.user_id}" data-revoke-code="${p.facility_code}">ถอนสิทธิ์</button>`]))}<button id="audit-view">ดูประวัติการเปลี่ยนแปลง</button>`):'';}function updateFilters(){const allowed=state.facilities.filter(f=>state.scope!=='AREA'||f.area_unit);if(state.facility!=='all'&&!allowed.some(f=>f.facility_code===state.facility))state.facility='all';$('facility').innerHTML='<option value="all">ทุกหน่วยบริการ</option>'+allowed.map(f=>`<option value="${f.facility_code}" ${state.facility===f.facility_code?'selected':''}>${e(f.short_name)}</option>`).join('');$('scope').value=state.scope;}


async function accountApi(body){if(!currentSession())throw new Error('กรุณาเข้าสู่ระบบ');if(body.action!=='change_initial_password'&&!admin())throw new Error('เฉพาะ ADMIN เท่านั้น');await refreshSession();if(!currentSession())throw new Error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');return request(runtime.supabaseUrl+'/functions/v1/hp-accounts',{method:'POST',headers:{apikey:runtime.supabaseKey,Authorization:'Bearer '+currentSession().access_token,'Content-Type':'application/json'},body:JSON.stringify(body)});}
function accountPanel(){
 const accounts=state.hpAccounts??[],links=state.personnelLinks??[],people=data('hp_personnel').filter(p=>p.active).sort((a,b)=>(a.facility_code??'').localeCompare(b.facility_code??'')||a.display_order-b.display_order||a.full_name.localeCompare(b.full_name,'th'));
 const linkedByPerson=new Map(links.map(l=>[l.personnel_id,l.user_id])),accountById=new Map(accounts.map(a=>[a.id,a]));const unit=code=>state.facilities.find(f=>f.facility_code===code)?.short_name??(code||'ระดับกอง / ฝ่าย');
 const options=people.map(p=>{const userId=linkedByPerson.get(p.id),account=accountById.get(userId);return '<option value="'+p.id+'" data-name="'+e(p.full_name)+'" data-facility="'+e(p.facility_code??'')+'" '+(userId?'disabled':'')+'>'+e(p.full_name)+' — '+e(p.position_name||'ไม่ระบุตำแหน่ง')+' — '+e(unit(p.facility_code))+(userId?' • ผูกบัญชีแล้ว'+(account?.email?' ('+e(account.email)+')':''):'')+'</option>';}).join('');
 const linkedPerson=a=>a.personnel??people.find(p=>links.some(l=>l.user_id===a.id&&l.personnel_id===p.id));const roster=people.map(p=>{
  const userId=linkedByPerson.get(p.id),account=accountById.get(userId);
  const status=userId?'<span class="badge pass">ผูกแล้ว</span>'+(account?.email?'<div class="subtle">'+e(account.email)+'</div>':''):'<span class="badge near">ยังไม่ผูก</span>';
  let action='บัญชีร่วม';
  if(!userId)action='<button type="button" data-issue-first-password="'+e(p.id)+'">ออกรหัสผ่านครั้งแรก</button>';
  else if(account||!state.hpAccounts)action='<button type="button" data-roster-reset="'+e(userId)+'">รีเซ็ตรหัสผ่าน</button>';
  return [e(p.full_name),e(p.position_name||'—'),e(unit(p.facility_code)),status,action];
 });
 return panel('สร้างบัญชีเฉพาะ Hospital Profile','<p>เลือกเจ้าหน้าที่จากทะเบียนเพื่อสร้างบัญชีและผูกตัวบุคคลในขั้นตอนเดียว ระบบป้องกันเจ้าหน้าที่หนึ่งคนผูกหลายบัญชีและบัญชีหนึ่งบัญชีผูกหลายคน</p><form id="create-account-form"><div class="form-grid"><label>เลือกเจ้าหน้าที่ที่จะผูกบัญชี<select id="account-personnel" name="personnel_id"><option value="">— ยังไม่ผูกเจ้าหน้าที่ตอนนี้ —</option>'+options+'</select></label><label>ชื่อผู้ใช้/ชื่อเจ้าหน้าที่<input id="account-name" name="name" required maxlength="100" autocomplete="off"></label><label>อีเมลสำหรับเข้าสู่ระบบ<input name="email" type="email" required autocomplete="off"></label><label>รหัสผ่านชั่วคราว (อย่างน้อย 12 ตัวอักษร)<input name="password" type="password" minlength="12" maxlength="128" required autocomplete="new-password"></label><label><span><input id="show-account-password" type="checkbox"> แสดงรหัสผ่านชั่วคราว</span></label><label>สิทธิ์<select id="account-role" name="role"><option>STAFF</option><option>MONITOR</option><option>ADMIN</option><option>USER</option></select></label></div><p class="subtle">เมื่อเลือกเจ้าหน้าที่ ระบบเติมชื่อและหน่วยงานของบุคคลนั้นให้ STAFF อัตโนมัติ • สามารถเพิ่มหน่วยที่รับผิดชอบได้ • MONITOR ดูการเงินครบ 8 หน่วย เลือกเฉพาะหน่วยที่ให้บันทึกได้ หรือไม่เลือกเพื่อดูอย่างเดียว • USER ไม่ได้รับสิทธิ์แก้ข้อมูลหน่วย • ADMIN ได้สิทธิ์ครบทุกหน่วย</p><div class="facility-list">'+state.facilities.map(f=>'<label><input type="checkbox" name="account_facility" value="'+f.facility_code+'">'+e(f.short_name)+'</label>').join('')+'</div><div id="account-error" class="form-error" role="status">'+e(state.accountNotice??'')+'</div><button type="submit" class="primary">สร้างบัญชีและผูกเจ้าหน้าที่</button></form><div class="controls"><button id="load-hp-accounts">โหลด/รีเฟรชรายชื่อบัญชีเว็บนี้</button></div>'+table(['ชื่อบัญชี','อีเมล','เจ้าหน้าที่ที่ผูก','รหัสบัญชี (UUID)','หน่วย/สิทธิ์','สถานะรหัสผ่าน','รหัสผ่าน'],accounts.map(a=>{const p=linkedPerson(a);return [e(a.name),e(a.email),p?e(p.full_name)+'<div class="subtle">'+e(p.position_name||'—')+' • '+e(unit(p.facility_code))+'</div>':'<span class="badge near">ยังไม่ผูกเจ้าหน้าที่</span>','<span class="inline-code">'+e(a.id)+'</span>',e(a.permissions.map(p=>(p.facility_code??'ทุกหน่วย · ดูอย่างเดียว')+' '+p.role).join(', ')||a.role||'USER'),a.must_change_password?'<span class="badge near">ต้องเปลี่ยนเมื่อเข้าสู่ระบบ</span>':'<span class="badge pass">ใช้งานรหัสส่วนตัวแล้ว</span>','<button data-reset-account="'+a.id+'">ตั้งรหัสผ่านชั่วคราวใหม่</button>'];}))+'<h3 style="margin-top:24px">ทะเบียนเจ้าหน้าที่สำหรับผูกบัญชี</h3><p class="subtle">รายชื่อที่ปฏิบัติงานจาก hp_personnel • รายการที่ผูกแล้วจะไม่สามารถเลือกสร้างบัญชีซ้ำได้</p>'+table(['ชื่อ–นามสกุล','ตำแหน่ง','หน่วยบริการ','สถานะบัญชี','จัดการรหัสผ่าน'],roster),'บัญชีร่วมเดิมของระบบอื่นไม่แสดงในตารางบัญชี Hospital Profile แต่สถานะการผูกบุคลากรยังป้องกันการผูกซ้ำ');}

function kpiAdmin(){
 if(!currentSession())return panel('จัดการ KPI สำหรับ ADMIN','<p>เข้าสู่ระบบด้วยบัญชี ADMIN เพื่อกำหนดการแสดงผล KPI</p><button id="manage-login" class="primary">เข้าสู่ระบบ</button>');
 if(!admin())return panel('จัดการ KPI สำหรับ ADMIN','<p>บัญชีนี้ไม่มีสิทธิ์จัดการการแสดงผล KPI</p>');
 const rows=state.kpis.filter(k=>state.category==='all'||k.category===state.category).map(k=>{const setting=publicationSetting(data('hp_settings'),k.kpi_id,state.year);const status=dataStatus(state.hdc[k.kpi_id],recordSet(k));const check=setting.last_check;return [e(k.name)+'<div class="subtle">'+e(k.scope)+' • '+e(k.table)+'</div>',badge({key:status.key==='error'?'low':status.available&&status.available===status.expected?'pass':'near',icon:status.available===status.expected?'':'info',text:status.text}),status.available+'/'+status.expected,e(formatSourceDate(state.hdc[k.kpi_id]?.source_date)),check?e(formatSourceDate(check.checked_at))+'<div class="subtle">'+e(check.error??'API ตอบสำเร็จ')+'</div>':'ยังไม่ได้ตรวจ API สด',published(k)?badge({key:'pass',text:'แสดงในช่วงนี้'}):'พักการแสดงผล', '<label class="kpi-toggle"><input type="checkbox" data-publish-kpi="'+k.kpi_id+'" '+(setting.mode!=='hide'?'checked':'')+' '+(state.kpiBusy?'disabled':'')+'>อนุญาตให้แสดง</label><div class="subtle">'+(setting.mode==='auto'?'อัตโนมัติ':setting.mode==='hide'?'แอดมินซ่อนไว้':'แอดมินเปิดไว้')+'</div><button data-auto-kpi="'+k.kpi_id+'" '+(state.kpiBusy?'disabled':'')+'>อัตโนมัติ</button>', '<button data-check-kpi="'+k.kpi_id+'" '+(state.kpiBusy||state.loading?'disabled':'')+'>ตรวจ API สด</button>'];});
 return panel('กำหนด KPI ที่แสดงต่อผู้บริหาร', '<p>ตั้งค่าสำหรับปี '+state.year+' • เลือกปี/ช่วงเวลาจากตัวกรองด้านบน การซ่อนจะมีผลกับทุกคนในปีนี้</p><p>เปิดไว้จะแสดงเมื่อมีค่าที่ใช้ได้ในช่วงเวลาที่เลือก ค่า 0 จริงยังแสดง และข้อมูลแคชที่ใช้ได้ยังแสดงเมื่อ API ขัดข้อง รายการที่ไม่มีค่าจะพักไว้ชั่วคราวและกลับมาแสดงเมื่อมีข้อมูล</p><div class="controls"><button id="check-all-kpi" '+(state.kpiBusy||state.loading?'disabled':'')+'>ตรวจ API สดทุก KPI ทีละรายการ</button><button id="stop-kpi-check" '+(!state.kpiBusy?'disabled':'')+'>หยุดตรวจ</button></div><div role="status" class="notice">'+e(state.kpiAdminNotice??'การตั้งค่าบันทึกลงระบบกลาง และเก็บประวัติการเปลี่ยนแปลง')+'</div>'+table(['KPI','สถานะข้อมูลช่วงที่เลือก','หน่วยมีค่า','วันที่ข้อมูล','ตรวจ API สดล่าสุด','ผลการแสดง','เปิด / ซ่อน','ตรวจสอบ'],rows,{stack:true}));
}
async function savePublication(id,changes,year=state.year){
 if(!admin())throw new Error('เฉพาะ ADMIN เท่านั้น');
 const key=publicationKey(id,year);const existing=await rest('hp_settings','setting_key=eq.'+encodeURIComponent(key));
 const value={...(existing[0]?.value??{mode:'auto'}),...changes};
 if(existing.length)await rest('hp_settings','setting_key=eq.'+encodeURIComponent(key),'PATCH',{value});
 else try{await rest('hp_settings','','POST',{setting_key:key,category:'kpi_publication',value});}catch(error){if(error.status!==409)throw error;await rest('hp_settings','setting_key=eq.'+encodeURIComponent(key),'PATCH',{value});}
 const rows=data('hp_settings');const i=rows.findIndex(r=>r.setting_key===key);const row={setting_key:key,category:'kpi_publication',value};if(i>=0)rows[i]=row;else rows.push(row);
}
async function checkPublication(ids){
 if(!admin())throw new Error('เฉพาะ ADMIN เท่านั้น');if(state.kpiBusy)return;
 const year=state.year;const generation=state.generation;state.kpiBusy=true;state.stopKpi=false;
 try{for(let i=0;i<ids.length;i++){if(state.stopKpi||generation!==state.generation)break;const k=state.kpis.find(k=>k.kpi_id===ids[i]);state.kpiAdminNotice='กำลังตรวจ '+(i+1)+'/'+ids.length+' • '+k.name;render();const response=await fetchHdc(k,year,state.facilities,true,true);const records=facilityResults(response.rows??[],k,state.facilities);const status=dataStatus(response,records);await savePublication(k.kpi_id,{last_check:{checked_at:new Date().toISOString(),error:response.error??null,source_date:response.source_date??null,rows:response.rows?.length??0,available_units:status.available,expected_units:status.expected}},year);if(generation===state.generation)state.hdc[k.kpi_id]=response;state.kpiAdminNotice='ตรวจ '+(i+1)+'/'+ids.length+' • '+k.name+': '+status.text;render();if(i+1<ids.length&&!state.stopKpi)await new Promise(resolve=>setTimeout(resolve,3000));}state.kpiAdminNotice=state.stopKpi?'หยุดตรวจแล้ว รายการที่ตรวจเสร็จถูกบันทึกไว้':'ตรวจเสร็จแล้ว • เลือกเปิดหรือซ่อน KPI ได้';}
 finally{state.kpiBusy=false;render();}
}

function canManageStaff(code){return !!currentSession()&&!mustChangePassword()&&state.permissions.some(p=>p.role==='ADMIN'||(p.role==='STAFF'&&p.facility_code===code));}
function currentStaffIdentity(){
 const userId=currentSession()?.user?.id;const link=(state.personnelLinks??[]).find(l=>l.user_id===userId);const selected=data('hp_personnel').find(p=>p.id===state.staffPersonId&&canManageStaff(p.facility_code));const person=selected||(link?data('hp_personnel').find(p=>p.id===link.personnel_id):null);const facility=person?state.facilities.find(f=>f.facility_code===person.facility_code):null;return {userId,person,facility};
}
const leaveController=createLeaveController({rest,getContext:()=>({...currentStaffIdentity(),year:state.year,admin:admin(),manager:canManageStaff(currentStaffIdentity().person?.facility_code)}),render:()=>{if(state.route==='staff')render();},openDialog,closeDialog:()=>$('dialog').close()});
cloudExchange({getContext:()=>({...currentStaffIdentity(),year:state.year,manager:canManageStaff(currentStaffIdentity().person?.facility_code)}),openDialog,onImported:async()=>{await reloadProfile();await loadStaffDocuments();}});
async function loadStaffDocuments(){
 void leaveController.load();
 if(!currentSession()||mustChangePassword()){state.staffDocuments=[];return;}
 const uid=currentSession().user.id,{person}=currentStaffIdentity(),year=state.year;
 state.staffDocumentsError='';if(!person){state.staffDocuments=[];state.staffDocumentsLoading=false;return;}
 state.staffDocumentsLoading=true;
 try{const rows=await rest('hp_staff_documents','select='+documentListFields+'&personnel_id=eq.'+encodeURIComponent(person.id)+'&fiscal_year=eq.'+year+'&order=updated_at.desc&limit=100');if(currentSession()?.user?.id===uid&&currentStaffIdentity().person?.id===person.id&&state.year===year)state.staffDocuments=rows;}
 catch(error){if(currentSession()?.user?.id===uid&&currentStaffIdentity().person?.id===person.id&&state.year===year){state.staffDocuments=[];state.staffDocumentsError='โหลดเอกสารไม่สำเร็จ: '+error.message;}}
 finally{state.staffDocumentsLoading=false;if(state.route==='staff')render();}
}
function staffPortal(){
 if(!currentSession())return panel('สำหรับเจ้าหน้าที่','<p>พื้นที่บริการภายในสำหรับเจ้าหน้าที่เทศบาลเมืองเขลางค์นคร</p><p class="subtle">ยังไม่แสดงรายชื่อบุคลากร เอกสาร หรือข้อมูลส่วนตัวก่อนเข้าสู่ระบบ</p><button id="staff-login" class="primary">เข้าสู่ระบบ</button>','ต้องเข้าสู่ระบบก่อนเข้าถึงบริการและข้อมูลภายใน');
 if(mustChangePassword())return panel('สำหรับเจ้าหน้าที่','<p>กรุณาเปลี่ยนรหัสผ่านส่วนตัวก่อนใช้งานบริการภายใน</p>');
 if(state.staffDocumentsError)return '<div class="notice error" role="alert">'+e(state.staffDocumentsError)+' <button id="staff-retry">ลองโหลดอีกครั้ง</button></div>';
 if(state.staffDocumentsLoading)return '<div class="notice">กำลังโหลดเอกสารของฉัน…</div>';
 const {person,facility}=currentStaffIdentity();
 const choices=data('hp_personnel').filter(p=>p.active&&canManageStaff(p.facility_code));const picker=choices.length?'<div class="controls"><label>จัดทำเอกสารให้บุคลากร<select id="staff-person-select"><option value="">บุคลากรที่เชื่อมบัญชีของฉัน</option>'+choices.map(p=>'<option value="'+e(p.id)+'" '+(person?.id===p.id?'selected':'')+'>'+e(p.full_name)+' · '+e(p.facility_code)+'</option>').join('')+'</select></label></div>':'';
 return '<section class="panel"><h2>ติดตามแผนใช้เงินรายเดือน</h2><p>กรอกยอดรวมแต่ละรายการตามแผน ปี 2570 เดือนละครั้งต่อหน่วยบริการ</p><a class="button primary" href="#spending">เปิดหน้าติดตามแผนใช้เงิน →</a></section>'+manageDataFilters([['year','ปีงบประมาณเอกสาร']])+picker+renderStaffWorkspace({documents:state.staffDocuments.filter(d=>d.personnel_id===person?.id),person,facility,fiscalYear:state.year})+leaveController.html();
}
function openStaffDocumentForm(code,id=''){
 const template=templateByCode(code);if(!template?.available)throw new Error('แบบพิมพ์นี้ยังไม่เปิดใช้งาน');
 const {person,facility}=currentStaffIdentity();if(!person)throw new Error('บัญชีนี้ยังไม่ได้ผูกกับทะเบียนบุคลากร');
 let record=id?state.staffDocuments.find(d=>d.id===id):null;
 if(!record&&code==='chor11_annual')record=state.staffDocuments.find(d=>d.personnel_id===person.id&&d.form_code==='chor11_annual'&&+d.fiscal_year===+state.year)??null;
 openDialog(template.title,renderDocumentForm(code,{record,person,facility,fiscalYear:record?.fiscal_year??state.year,facilities:state.facilities,people:data('hp_personnel').filter(p=>p.active),documents:state.staffDocuments.filter(d=>d.personnel_id===person.id),canConfirm:canManageStaff(person.facility_code)}));
}
async function loadIssuedHistory(id){
 const row=state.staffDocuments.find(d=>d.id===id);if(!row)throw new Error('ไม่พบเอกสาร');
 const result=await rest('hp_staff_documents','select=issue_history&id=eq.'+encodeURIComponent(id));
 if(!result[0])throw new Error('ไม่พบฉบับย้อนหลังหรือไม่มีสิทธิ์');row.issue_history=result[0].issue_history||[];return row.issue_history;
}
async function printStaffDocument(id,certificate=false,issueIndex=null){
 const record=state.staffDocuments.find(d=>d.id===id);if(!record)throw new Error('ไม่พบเอกสาร');
 let printable=record;
 if(issueIndex!==null){const history=await loadIssuedHistory(id);if(!Number.isInteger(issueIndex)||!history[issueIndex])throw new Error('ไม่พบฉบับย้อนหลัง');printable={...record,...history[issueIndex],status:'ready'};}
 let renderer={printableDocument,printableCertificate,preparePrintableDocument};
 if(printable.status==='ready'){
  if(printable.render_version!=='1.74')throw new Error('ไม่พบแบบพิมพ์ที่ตรึงไว้สำหรับฉบับยืนยันนี้ กรุณาแจ้งผู้ดูแล');
  const module=await import('./staff/renderers/1.74/print.js');const prepared=await import('./staff/renderers/1.74/monthly-official.js');renderer={...module,...prepared};
 }
 const html=(certificate?renderer.printableCertificate:renderer.printableDocument)(printable,{person:data('hp_personnel').find(p=>p.id===record.personnel_id),facility:state.facilities.find(f=>f.facility_code===record.facility_code)});
 const popup=window.open('','_blank');if(!popup)throw new Error('เบราว์เซอร์ปิดกั้นหน้าต่างพิมพ์ กรุณาอนุญาต pop-up สำหรับเว็บไซต์นี้');
 popup.opener=null;popup.document.open();popup.document.write(html);popup.document.close();await renderer.preparePrintableDocument(popup.document);popup.document.getElementById('print-button')?.addEventListener('click',async()=>{await renderer.preparePrintableDocument(popup.document);popup.print();});
 const previewAt=new Date().toISOString();await rest('hp_staff_documents','id=eq.'+encodeURIComponent(id),'PATCH',{preview_opened_at:previewAt});
 record.preview_opened_at=previewAt;render();
}
let historyRequest;
async function loadNcdHistory(){
 if(historyRequest||state.ncdHistory)return;
 state.ncdHistoryError=null;
 historyRequest=request(new URL('../data/hdc-ncd-history.json?v=1.129',import.meta.url));
 try{state.ncdHistory=await historyRequest;}
 catch(error){state.ncdHistoryError=error.message;}
 finally{historyRequest=null;if(['ncd','ncd-cycle'].includes(state.route))render();}
}
let cycleRequest;
async function loadNcdCycle(){
 if(cycleRequest||state.cycle)return;
 state.cycleError=null;
 cycleRequest=request(new URL('../data/ncd-cycle.json',import.meta.url),{cache:'no-store'});
 try{state.cycle=await cycleRequest;}
 catch(error){state.cycleError=error.message;}
 finally{cycleRequest=null;if(state.route==='ncd-cycle')render();}
}
let diseaseRequest;
async function loadDisease(){
 if(diseaseRequest||state.diseaseData)return;
 state.diseaseError=null;
 diseaseRequest=request(new URL('../data/disease.json',import.meta.url),{cache:'no-store'});
 try{state.diseaseData=await diseaseRequest;}
 catch(error){state.diseaseError=error.message;}
 finally{diseaseRequest=null;if(state.route==='disease')render();}
}
let reportRequest;
async function loadHdcReports(){
 if(['ncd','ncd-cycle'].includes(state.route))void loadNcdHistory();
 if(state.route==='ncd-cycle')void loadNcdCycle();
 if(reportRequest||state.reportDatasets)return;
 reportRequest=Promise.all(['./config/hdc-reports.json','../data/hdc-reports.json','../data/hdc-snapshot.json'].map(path=>request(new URL(path,import.meta.url),{cache:'no-store'})));
 try{
  const [reports,supplement,primary]=await reportRequest;
  state.reportCatalog=mergeHdcReports(reports,state.kpis);
  state.reportDatasets={...supplement.datasets,...primary.datasets};
  state.reportError=null;
 }catch(error){state.reportError=error.message;}
 finally{reportRequest=null;if(['hdc-reports','ncd','ncd-cycle'].includes(state.route))render();}
}
// Real numbers behind "<5": signed-in staff only, kept in memory and dropped when the session ends.
let original;
function resetOriginal(){original={on:false,loading:false,errors:{},reports:{},disease:{}};}
resetOriginal();
function originalAllowed(){return !!currentSession()&&!mustChangePassword();}
function showOriginal(){return original.on&&originalAllowed();}
// What the page on screen still needs: [report name or table, HDC table, where it is kept].
function originalNeeds(){
 if(state.route==='disease')return protectedReports[topicOf(state.diseaseTopic)].filter(name=>hasHidden(Object.values(state.diseaseData?.[name+'|'+state.year]?.units??{}))).map(name=>[name,diseaseReports[name].table,'disease']);
 const table=$('hdc-report-selector')?.value;
 return state.route==='hdc-reports'&&hidesNumbers(table,state.reportDatasets?.[table+'|'+state.year])?[[table,table,'reports']]:[];
}
function originalState(){return {allowed:originalAllowed(),on:original.on,loading:original.loading,error:originalNeeds().map(([name])=>original.errors[name+'|'+state.year]).find(Boolean)??null};}
async function loadOriginal(){
 if(!showOriginal()||original.loading)return;
 const mine=original,year=state.year,waiting=originalNeeds().filter(([name,,kind])=>!mine[kind][name+'|'+year]&&!mine.errors[name+'|'+year]);
 if(!waiting.length)return;
 mine.loading=true;render();
 const codes=state.facilities.filter(f=>f.active&&f.area_unit).map(f=>f.facility_code);
 for(const [name,table,kind] of waiting){
  const key=name+'|'+year;
  try{
   const rows=await fetchOriginal(table,year);
   if(mine!==original||!originalAllowed())return;
   const own=rows.filter(row=>codes.includes(normalizeCode(row.hospcode)));
   // An empty answer is a fault at HDC here: the published file has rows for this report.
   if(kind==='reports'&&!own.length)throw new Error('HDC ไม่ส่งข้อมูลของหน่วยเรา');
   const fresh={fetched_at:new Date().toISOString(),error:null,stale:false};
   mine[kind][key]=kind==='disease'?{...summarizeDisease(rows,name,year,codes,true),...fresh}
    :{...state.reportDatasets[key],...fresh,rows:reportRows(own,table),source_date:sourceDate(own),masked:false,original:true};
  }catch(error){
   mine.errors[key]=error.message;
   // HDC limits the number of calls: stop here and let the person try again.
   if(error.status===429){for(const [other] of waiting)if(!mine[kind][other+'|'+year])mine.errors[other+'|'+year]=error.message;break;}
  }
 }
 mine.loading=false;
 if(mine===original)render();
}
document.addEventListener('click',event=>{
 if(event.target.id==='original-login')openLogin(location.hash.slice(1));
 if(event.target.id==='original-show'){original.on=true;original.errors={};render();}
 if(event.target.id==='original-hide'){resetOriginal();render();}
});
function hdcReports(){
 return renderHdcReports({reports:state.reportCatalog?.filter(report=>!state.kpis.some(k=>k.table===report.table&&publicationSetting(data('hp_settings'),k.kpi_id,state.year).mode==='hide')),datasets:state.reportDatasets&&showOriginal()?{...state.reportDatasets,...original.reports}:state.reportDatasets,original:originalState(),year:state.year,facility:state.facility,facilities:state.facilities,selected:state.selectedReport,period:state.period,panel,table,error:state.reportError});
}
document.addEventListener('change',event=>{
 if(event.target.id==='ncd-history-metric'&&Object.hasOwn(ncdHistoryMetrics,event.target.value)){
  state.ncdHistoryMetric=event.target.value;render();$('ncd-history-metric')?.focus();
 }
 if(event.target.id==='hdc-report-selector'){state.selectedReport=event.target.value;updateHealthHash();render();$('hdc-report-selector').focus();}
});
document.addEventListener('click',event=>{
 if(event.target.id==='retry-ncd-history'){void loadNcdHistory();render();}
 if(event.target.id==='retry-disease'){void loadDisease();render();}
 if(event.target.id==='retry-ncd-cycle'){void loadHdcReports();render();}
 if(event.target.id==='retry-hdc-reports')void loadHdcReports();
});
function renderSessionHeader(){
 const user=currentSession()?.user;
 const identity=sessionIdentity(user,state.permissions,state.facilities,{
  pending:state.permissionsIdentity!==user?.id,failed:state.permissionsError===user?.id,restricted:mustChangePassword()
 });
 const badge=$('account-identity');
 badge.hidden=!identity;
 badge.innerHTML=renderSessionIdentity(identity);
 const button=$('auth-button');
 const label=user?'ออกจากระบบ':'เข้าสู่ระบบ';
 button.setAttribute('aria-label',label);
 button.title=label;
 button.innerHTML=icon(user?'logOut':'logIn')+'<span>'+label+'</span>';
}
function updatePeriodOptions(){
 const today=thaiToday();
 for(const option of $('period').options){
  option.dataset.label??=option.text;
  const started=option.value==='all'||periodStarted(option.value,today,state.year);
  option.disabled=!started;
  option.text=option.dataset.label+(started?'':' – ยังไม่ถึง');
 }
 const future=!hideFutureNotice()&&!periodStarted(state.period,today,state.year);
 $('period-notice').hidden=!future;
 $('period-notice').textContent=future?'ช่วงเวลาที่เลือกยังไม่ถึง ตัวเลขที่แสดงยังใช้ประเมินผลงานไม่ได้ กรุณาเลือกช่วงเวลาอื่น':'';
}
function hideFutureNotice(){return $('dashboard-filters').hidden||$('period').closest('label').hidden||state.period==='all';}
function updateFilterSummary(){
 const chosen=['year','period','scope','facility','category'].filter(id=>!$(id).closest('label').hidden&&(id==='year'||id==='period'||$(id).value!=='all')).map(id=>$(id).selectedOptions[0]?.text.replace(/\s*\(.*\)$/,'')).filter(Boolean);
 $('filters-toggle-text').textContent='ตัวกรอง: '+chosen.join(' • ');
}
function render(){document.body.dataset.route=state.route;const personnelPage=['guide','personnel','spending','spending-history','annual-entry','staff','manage'].includes(state.route);const hideFilters=personnelPage||(state.route==='units'&&!['resources','performance'].includes(state.unitTab));document.querySelector('.filters').hidden=hideFilters;$('reset-filters').hidden=hideFilters||state.route==='units';$('period').closest('label').hidden=state.route==='hdc-reports';$('scope').closest('label').hidden=!usesScope(state);$('category').closest('label').hidden=!usesCategory(state);$('main-year-status').hidden=hideFilters;$('freshness').hidden=hideFilters;$('message').hidden=personnelPage&&!state.profile.errors.some(r=>['hp_personnel','hp_facilities'].includes(r.table));const primary=primaryYear(data('hp_settings'));const status=$('main-year-status');if(status)status.textContent=primary?'ปีงบประมาณหลักที่ผู้ดูแลกำหนด: '+primary+' • คุณสามารถเลือกดูปีอื่นจากตัวกรองด้านบนได้':'ยังไม่กำหนดปีงบประมาณหลัก • ใช้ปี 2570 เป็นปีเริ่มต้น • เลือกปีอื่นได้จากตัวกรองด้านบน';
 const route=routes.find(r=>r[0]===state.route)??routes[0];$('page-title').textContent=route[2];$('page-description').textContent=state.route==='area'?'เปรียบเทียบเฉพาะหน่วยที่มีประชากรพื้นที่รับผิดชอบ 7 แห่ง':state.route==='service'?'ผลงานบริการครบ 8 หน่วย รวม ศบส.เขลางค์นคร':state.route==='staff'?'บริการและเอกสารภายในสำหรับเจ้าหน้าที่เทศบาลเมืองเขลางค์นคร':'ระบบติดตามและเปรียบเทียบผลงานสุขภาพ หน่วยบริการสังกัดเทศบาลเมืองเขลางค์นคร';document.title=route[2]+' | Kelang Health Performance';document.querySelectorAll('#navigation a').forEach(a=>{a.classList.toggle('active',a.hash==='#'+state.route);if(a.hash==='#'+state.route)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 updateFilters();updatePeriodOptions();updateFilterSummary();const responses=Object.values(state.hdc);const latest=responses.map(r=>r.source_date).filter(Boolean).sort().at(-1);const fetched=responses.map(r=>r.fetched_at).filter(Boolean).sort().at(-1);const stale=responses.filter(r=>r.stale).length;const health=fetchSummary(responses);const earliest=responses.map(r=>r.source_date).filter(Boolean).sort()[0];$('freshness').innerHTML=`<span>วันที่ต้นทาง HDC ในชุดรายงาน: ${earliest&&earliest!==latest?e(formatSourceDate(earliest))+' ถึง ':''}${e(formatSourceDate(latest))}</span><span>อัปเดตระบบล่าสุด: ${e(formatSourceDate(fetched))}</span><span>Hospital Profile ต้นทาง: ไม่ระบุวันที่</span>${health.overdue?'<span class="badge near">ดึงข้อมูลเกิน '+maxFetchHours+' ชั่วโมงแล้ว '+health.overdue+' รายการ</span>':''}${health.unknown?'<span class="badge near">ยืนยันเวลาดึงไม่ได้ '+health.unknown+' รายการ</span>':''}${stale?'<span class="badge near">ใช้แคช '+stale+' รายการ • API ขัดข้อง</span>':''}`;
 $('connection').textContent=state.loading?'กำลังอ่าน HDC':responses.some(r=>r.error)?'HDC เชื่อมต่อบางส่วน':state.profile.errors.length?'เชื่อมต่อบางส่วน':'เชื่อมต่อข้อมูลจริง';renderSessionHeader();$('refresh').disabled=state.loading;
 const privateRoutes=['staff','spending','annual-entry','manage'];
 for(const link of document.querySelectorAll('#navigation a')){
  const id=link.hash.slice(1);
  link.hidden=(privateRoutes.includes(id)&&!currentSession())||(id==='kpi-admin'&&!admin());
 }
 for(const group of document.querySelectorAll('#navigation .nav-group'))group.hidden=![...group.querySelectorAll('a')].some(a=>!a.hidden);
 const viewFns={guide:readingGuide,overview,units:unitPortal,personnel:()=>!currentSession()?publicStaffCounts():personnelView({rows:()=>data('hp_personnel'),links:()=>state.personnelLinks??[],permissions:()=>state.permissions,facilities:()=>state.facilities,facility:()=>'all',render,dialog:openDialog,closeDialog:()=>$('dialog').close(),reload:reloadProfile}),area:areaPerformance,service:performance,heatmap,'hdc-reports':hdcReports,trend,compare,profile,finance,ncd:ncdDashboard,'ncd-cycle':ncdCyclePage,disease:diseasePage,cancer:cancerPage,cd:()=>diseaseView('cd'),quality,staff:staffPortal,spending:()=>spendingController.html(),'spending-history':()=>spendingHistory.html(),manage,'annual-entry':()=>annualEntry.html(),'kpi-admin':kpiAdmin};$('view').innerHTML=['service','trend','compare'].includes(state.route)&&!kpis().length?panel(state.loading?'กำลังโหลดข้อมูล KPI':'ยังไม่มี KPI ที่พร้อมแสดง',state.loading?'<p role="status">กำลังอ่านข้อมูลปีและช่วงเวลาที่เลือก</p>':'<p>ปีหรือช่วงเวลาที่เลือกยังไม่มีข้อมูลที่คำนวณได้ หรือผู้ดูแลพักการแสดงผลไว้ กรุณาเลือกปีหรือช่วงเวลาอื่น</p>'):(viewFns[state.route]??overview)();$('view').setAttribute('aria-busy',String(state.loading));if(state.route==='personnel'||state.route==='units')void mountPersonnel();
 if(showOriginal())void loadOriginal();
 if(state.route==='finance')mountFinanceAdjustment();
 const errors=state.profile.errors;const quotaRestricted=errors.some(r=>/exceed_egress_quota/.test(String(r.error)));if(quotaRestricted)$('message').hidden=false;$('message').innerHTML=quotaRestricted?"<div class=\"notice error\" style=\"max-width:42rem;line-height:1.7;overflow-wrap:anywhere;background:linear-gradient(135deg,#fff9d9,#e8fff1);border:3px solid #edb62f;border-left:8px solid #16a36b;border-radius:20px;padding:22px 20px;color:#174c3b;box-shadow:0 6px 18px #174c3b18\"><strong style=\"display:block;font-size:1.2rem\">🛠️ ระบบปิดให้บริการชั่วคราว</strong><p>(โควตารับส่งข้อมูลคลาวด์แบบใช้ฟรีเต็ม)</p><p>ปัจจุบันระบบยังไม่มีงบประมาณสนับสนุนค่าบริการคลาวด์ จึงจำเป็นต้องรอโควตารอบใหม่</p><p>📅 คาดว่าจะเปิดให้บริการอีกครั้ง<br><strong style=\"font-size:1.5rem;color:#875000;background:#ffe38c;border-radius:10px;padding:4px 12px;display:inline-block;margin-top:8px\">5 ธันวาคม 2569</strong></p><p>ขออภัยในความไม่สะดวก</p></div>":errors.length?`<div class="notice error">Hospital Profile เชื่อมต่อไม่ครบ: ${errors.map(r=>e(r.table+' '+r.error)).join(' • ')} ข้อมูลบางส่วนอาจไม่ปรากฏ</div>`:state.loading?'<div class="notice">กำลังอ่านข้อมูล HDC ของปีที่เลือกและช่วงเดียวกันปีก่อน… ข้อมูลหน่วยบริการพร้อมใช้งานแล้ว</div>':state.hdcNotice?'<div class="notice" role="status">'+e(state.hdcNotice)+'</div>':responses.some(r=>r.error)?'<div class="notice">HDC บางรายการอ่าน API ล่าสุดไม่สำเร็จ แสดงชุดข้อมูลจริงล่าสุดที่มี • ดูรายละเอียดที่เมนูคุณภาพข้อมูล หรือเลือก KPI แล้วกดดึง API สด</div>':'';
}
async function load(force=false){const generation=++state.generation;state.loading=true;state.hdcNotice='';render();try{const profile=await loadProfile();if(generation!==state.generation)return;state.profile=profile;if(!state.primaryYearApplied&&!state.yearChosen){state.year=initialYear(data('hp_settings'));$('year').value=String(state.year);state.primaryYearApplied=true;if(location.hash.includes('?'))updateHealthHash();}if(data('hp_facilities').length)state.facilities=data('hp_facilities').sort((a,b)=>a.display_order-b.display_order);await loadPermissions();render();const hdc=await fetchGroup(state.kpis,state.year,state.facilities,force);if(generation!==state.generation)return;state.hdc=hdc;render();void loadCancer();
 if([2569,2570].includes(state.year)){
  const doses=await request(new URL('../data/mmr1.json',import.meta.url),{cache:'no-store'}).catch(()=>null);
  if(generation!==state.generation)return;
  state.hdc.mmr1=doses?.[state.year]??{rows:[],error:'อ่านข้อมูล MMR ไม่สำเร็จ'};
  render();
 }const previous=await fetchGroup(state.kpis,state.year-1,state.facilities,force);if(generation!==state.generation)return;state.previous=previous;}catch(error){if(generation===state.generation)$('message').innerHTML=`<div class="notice error">${e(error.message)}</div>`;}finally{if(generation===state.generation){state.loading=false;render();}}}
async function loadCancer(){
 state.cancer=await request(new URL('../data/cancer.json',import.meta.url),{cache:'no-store'}).catch(()=>null);
 if(['area','cancer'].includes(state.route))render();
}
async function loadPermissions(){state.permissions=[];state.personnelLinks=[];state.permissionsIdentity=null;state.permissionsError=null;try{await refreshSession();const uid=currentSession()?.user?.id;if(!uid||mustChangePassword())return;const [permissions,links]=await Promise.all([readAll('hp_user_facilities'),readAll('hp_personnel_accounts')]);if(currentSession()?.user?.id===uid){state.permissions=permissions;state.personnelLinks=links;state.permissionsIdentity=uid;}}catch(error){state.permissionsError=currentSession()?.user?.id;state.profile.errors.push({table:'สิทธิ์ผู้ใช้',error:error.message});}}
function updateHealthHash(){
 const hash=filterHash(state,{review:new URLSearchParams(location.hash.split('?')[1]).get('view')==='review'});
 if(hash&&hash!==location.hash)history.replaceState(null,'',hash);
}
// Unit pages pin their own unit; only real filter choices are carried to the next page.
function rememberFilters(){
 if(state.route!=='units')state.keepFacility=state.facility;
 if(usesCategory(state))state.keepCategory=state.category;
}
document.addEventListener('click',filterReview);
document.addEventListener('input',filterReview);
function applyHealthHash(params){
 // A link that names a year describes every filter; anything it leaves out is the default.
 const complete=params.has('year');
 const category=params.get('category');
 if(usesCategory(state)){
  if([...$('category').options].some(o=>o.value===category))state.category=state.keepCategory=category;
  else if(complete)state.category=state.keepCategory='all';
 }
 if(state.route==='overview'&&['AREA','SERVICE'].includes(params.get('scope')))state.scope=params.get('scope');
 if(state.kpis.some(k=>k.kpi_id===params.get('kpi')))state.kpi=params.get('kpi');
 const allowedYears=[...$('year').options].map(option=>option.value);
 const year=params.get('year');
 if(allowedYears.includes(year)){
  state.year=Number(year);state.yearChosen=true;$('year').value=year;
 }
 const facility=params.get('facility');
 if(state.route!=='units'&&(facility==='all'||state.facilities.some(item=>item.facility_code===facility)))state.facility=state.keepFacility=facility;
 if(complete){
  const period=params.get('period');
  state.period=[...$('period').options].some(option=>option.value===period)?period:'all';
  $('period').value=state.period;
 }
 if(state.route==='disease')state.diseaseTopic=topicOf(params.get('disease')??state.diseaseTopic);
 if(state.route==='hdc-reports'){
  const report=params.get('report');
  state.selectedReport=/^s_[a-z0-9_]+$/i.test(report??'')?report:null;
  if($('dialog').open)$('dialog').close();
 }
}
function navigate(event){const previousYear=state.year,previousPage=[state.route,state.unitCode,state.manageSection].join('|');if(state.route==='spending'&&location.hash.split('?')[0]!=='#spending'){if(!spendingController.canLeave()){history.replaceState(null,'',spendingController.currentHash());return;}spendingController.abandon();}if(location.hash.split('?')[0]==='#spending'){if(!spendingController.applyRoute(location.hash)){history.replaceState(null,'',spendingController.currentHash());return;}state.spendingHash=location.hash;}if(state.route==='spending-history'&&location.hash.split('?')[0]!=='#spending-history'){if(!spendingHistory.canLeave()){history.replaceState(null,'','#spending-history');return;}spendingHistory.abandon();}state.disease='';const selected=parseUnitHash(location.hash.split('?')[0],state.facilities);const route=location.hash.slice(1).split('?')[0];state.manageSection=new URLSearchParams(location.hash.split('?')[1]??'').get('section')??'home';state.unitCode=selected?.code??null;state.unitTab=selected?.tab??'home';state.route=selected?'units':routes.some(r=>r[0]===route)?route:'overview';state.scope=state.route==='area'?'AREA':state.route==='service'?'SERVICE':'all';state.facility=selected?.code??state.keepFacility;state.category=categoryFor(state,state.keepCategory);if(keepsFilters(state))applyHealthHash(new URLSearchParams(location.hash.split('?')[1]??''));$('category').value=state.category;updateFilters();if(event?.type==='hashchange')updateHealthHash();if(previousYear!==state.year&&event?.type==='hashchange'){state.hdc={};state.previous={};void load();}else render();if(['hdc-reports','ncd','ncd-cycle'].includes(state.route))void loadHdcReports();if(state.route==='disease')void loadDisease();if(state.route==='overview')void loadPopulationSnapshot();if(state.route==='staff'&&currentSession()&&!mustChangePassword())void loadStaffDocuments();closeSidebar(false);if(event?.type==='hashchange'&&['heatmap','hdc-reports'].includes(state.route)){$('content').focus({preventScroll:true});window.scrollTo(0,0);}else if(event?.type==='hashchange'&&previousPage!==[state.route,state.unitCode,state.manageSection].join('|'))window.scrollTo(0,0);}
function unitPortal(){return unitsView({units:()=>state.facilities,code:()=>state.unitCode,tab:()=>state.unitTab,rows:()=>data('hp_unit_public_info'),admin,canEdit,reload:reloadProfile,resources:profile,performance:()=>kpis().length?performance():panel('ผลงานของหน่วย','<div class="empty">ยังไม่มี KPI ที่พร้อมแสดงสำหรับหน่วย ปี และช่วงเวลาที่เลือก</div>'),team:code=>!currentSession()?publicStaffCounts(code):panel('บุคลากรของหน่วย',unitPersonnel({rows:()=>data('hp_personnel').filter(p=>p.facility_code===code&&p.active&&p.published),links:()=>[],permissions:()=>[],facilities:()=>state.facilities.filter(f=>f.facility_code===code),facility:()=>code,render,reload:reloadProfile,dialog:openDialog,closeDialog:()=>$('dialog').close()}))});}

function openDialog(title,body){$('dialog').dataset.requiredPassword='';$('dialog-title').textContent=title;$('dialog-body').innerHTML=body;$('dialog-close').hidden=false;$('dialog').showModal();}
function openRequiredPasswordChange(){
 const dialog=$('dialog');dialog.dataset.requiredPassword='true';$('dialog-title').textContent='ต้องเปลี่ยนรหัสผ่านก่อนใช้งาน';$('dialog-close').hidden=true;
 $('dialog-body').innerHTML='<div class="notice">บัญชีนี้กำลังใช้รหัสผ่านชั่วคราวที่ผู้ดูแลกำหนด กรุณาตั้งรหัสผ่านส่วนตัวก่อนเข้าสู่ระบบงาน</div><form id="initial-password-form"><label>รหัสผ่านใหม่ (อย่างน้อย 12 ตัวอักษร)<input name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label><label style="margin-top:15px">ยืนยันรหัสผ่านใหม่<input name="confirm_password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label><div class="form-error" id="initial-password-error"></div><div class="form-actions"><button type="submit" class="primary">บันทึกรหัสผ่านใหม่</button></div></form>';
 if(!dialog.open)dialog.showModal();
}
function ownershipDetails(kpi){
 const fields=[['ผู้รับผิดชอบ',kpi.owner],['รอบทบทวน',kpi.review_cycle],['ขั้นต่อไป',kpi.action_note]];
 return `<dl>${fields.map(([label,value])=>`<dt>${label}</dt><dd>${e(value??'ยังไม่กำหนด')}</dd>`).join('')}</dl>`;
}
function formulaLabel(k,period){
 if(k.definition_verified===false&&!k.management)return 'รอยืนยันนิยาม HDC';
 if(k.table==='s_ferrous6_12'&&period!=='all')return 'HDC รายงานเป็นรอบครึ่งปี ไม่มีสูตรรายไตรมาส';
 if(!k.formula_ref&&!k.management&&!k.jreport)return 'ยังไม่กำหนดสำหรับปีนี้';
 let a=k.numerator_field,b=k.denominator_field;
 if(period==='all'){
  if(k.summary_numerator_fields)a='('+k.summary_numerator_fields.join(' + ')+')';
  if(k.summary_denominator_fields)b='('+k.summary_denominator_fields.join(' + ')+')';
 }else if(period.startsWith('q')&&k.quarter_numerator_prefix){
  a=k.quarter_numerator_prefix+period.slice(1);
  b=k.quarter_denominator_prefix+period.slice(1);
 }else{
  const fields=prefix=>'('+monthsForPeriod(period).map(m=>prefix+String(m).padStart(2,'0')).join(' + ')+')';
  a=fields(a);
  if(b)b=fields(b);
 }
 return k.unit==='%'?a+' / '+b+' × '+k.rate:a+' ('+k.unit+')';
}
function detailKpi(id,code){const k=yearKpis().find(k=>k.kpi_id===id);const rows=recordSet(k).filter(r=>!code||r.facility.facility_code===code);const response=state.hdc[id];const reportLink=`<a href="${e(reportHash({table:k.table,year:state.year,facility:code??state.facility,period:state.period}))}">เปิดรายงาน HDC ในระบบ →</a>`;const sourceLink=k.source_url?`<a href="${e(k.source_url)}" target="_blank" rel="noopener">เปิดนิยาม HDC →</a>`:'';openDialog(k.name,`<p>${k.scope==='AREA'?'ประเมิน 7 หน่วยพื้นที่':'ผลงานบริการ 8 หน่วย'} • ${state.year} • ${e($('period').selectedOptions[0].text)}</p><p class="subtle">${state.year===legacyFiscalYear&&isRate(k)?e(k.note):''}<br>สูตร: ${e(formulaLabel(k,state.period))}</p><div class="link-row">${reportLink}${sourceLink}</div>${response?.error?`<div class="notice">${e(response.error)}${response.stale?' • กำลังแสดงข้อมูลล่าสุดที่มี ณ '+e(formatSourceDate(response.source_date)):''}</div>`:''}${k.jreport?`<p>เทียบกับ J-Report ปี 2570 • ${e(k.jreport)} • ใช้ผลงาน HDC ตามช่วงที่เลือก ใช้เกณฑ์เดียวกันทุกหน้า</p>`:''}${k.management?'<p>ประเมินตามเกณฑ์บริหารที่ผู้ดูแลยืนยัน • เกณฑ์ HDC ปีนี้ยังไม่ระบุ • แสดงสูตรจากทะเบียนเขลางค์</p>':''}${ownershipDetails(k)}${statusLegend(k)}${ironDetails(rows,k)}${metricTable(rows,k)}<div class="subtle">ข้อมูล HDC ถึงวันที่ ${e(formatSourceDate(response?.source_date))}</div>`);}
function openLogin(returnRoute='manage'){state.loginReturnRoute=returnRoute;openDialog('เข้าสู่ระบบเจ้าหน้าที่',`<form id="login-form"><p>ใช้บัญชีเจ้าหน้าที่เทศบาลที่ได้รับมอบหมาย</p><label>อีเมล<input name="email" type="email" autocomplete="username" required></label><label style="margin-top:15px">รหัสผ่าน<input name="password" type="password" autocomplete="current-password" required></label><div class="form-error" id="login-error"></div><div class="form-actions"><button class="primary" type="submit">เข้าสู่ระบบ</button></div><p class="subtle">บัญชี Hospital Profile เดิมใช้กับ <a href="${runtime.legacyUrl}" target="_blank" rel="noopener">ระบบเดิม</a> ได้ตามเดิม</p></form>`);}
function field(label,name,value,type='number',extra=''){return `<label>${e(label)}<input name="${e(name)}" type="${type}" value="${e(value??'')}" ${type==='number'?`min="0" ${extra.includes('step=')?'':'step="1"'}`:''} ${extra}></label>`;}
function profileForm(code){if(!canEdit(code))throw new Error('ไม่ได้รับสิทธิ์แก้ไขหน่วยนี้');const p=data('hp_population').find(r=>r.facility_code===code&&+r.fiscal_year===state.year)??{};const s=data('hp_staff').find(r=>r.facility_code===code&&+r.fiscal_year===state.year&&r.profession==='รวมบุคลากร')??{};const v=data('hp_volunteers').find(r=>r.facility_code===code&&+r.fiscal_year===state.year)??{};const f=data('hp_facility_profiles').find(r=>r.facility_code===code)??{};openDialog('แก้ไขข้อมูลพื้นฐาน '+code,`<form id="profile-form" data-code="${code}"><p>ปีงบประมาณ ${state.year} • เว้นว่างได้หากยังไม่มีข้อมูล</p><div class="form-grid">${[['ประชากร','population',p.population],['ชาย','male',p.male],['หญิง','female',p.female],['หลังคาเรือน','households',p.households],['ชุมชน','communities',p.communities],['เจ้าหน้าที่','staff_count',s.staff_count],['บุคลากรสนับสนุน','support_count',s.support_count],['อสม.','volunteer_count',v.volunteer_count]].map(a=>field(...a)).join('')}${field('ที่อยู่','address',f.address,'text')}${field('ข้อมูลเพิ่มเติม','notes',f.notes,'text')}</div><div id="profile-error" class="form-error"></div><div class="form-actions"><button type="submit" class="primary">บันทึกข้อมูล</button></div></form>`);}
function recordForm(id){const tableName=state.manageTable;const r=id?data(tableName).find(r=>(r.id??r.setting_key)===id):{};if(!r)throw new Error('ไม่พบข้อมูลรายการ');if(r.facility_code&&!canEdit(r.facility_code))throw new Error('ไม่ได้รับสิทธิ์แก้ไข');const numericFields={hp_finance_monthly:['ยอดเงิน (บาท)','amount'],hp_budget_monthly:['ยอดเงิน (บาท)','amount'],hp_ncd_monthly:['จำนวนราย','case_count'],hp_cd_monthly:['จำนวนราย','case_count'],hp_service_stats:['จำนวนครั้ง','visit_count'],hp_staff:['จำนวนบุคลากร','staff_count']};let fields='';if(!['hp_settings','hp_data_quality'].includes(tableName)){fields=`<label>หน่วยบริการ<select name="facility_code" required>${state.facilities.filter(f=>canEdit(f.facility_code)).map(f=>`<option value="${f.facility_code}" ${r.facility_code===f.facility_code?'selected':''}>${e(f.short_name)}</option>`).join('')}</select></label>${field('ปีงบประมาณ','fiscal_year',r.fiscal_year??state.year,'number','required')}`;if(tableName!=='hp_staff')fields+=field('ประจำเดือน','period',r.period?.slice(0,7)??`${state.year-543}-01`,'month',tableName==='hp_budget_monthly'?'':'required');const numeric=numericFields[tableName];if(numeric)fields+=field(numeric[0],numeric[1],r[numeric[1]],'number',`required ${numeric[1]==='amount'?'step="0.01"':''}`);if(['hp_ncd_monthly','hp_cd_monthly'].includes(tableName))fields+=field('โรค','disease',r.disease,'text','required list="disease-options"')+'<datalist id="disease-options">'+[...new Set(data('hp_settings').filter(v=>v.category===(tableName==='hp_ncd_monthly'?'ncd':'cd')).map(v=>v.value['รายการ']))].map(v=>`<option value="${e(v)}">`).join('')+'</datalist>';if(tableName==='hp_ncd_monthly')fields+=`<label>ประเภท<select name="case_type"><option ${r.case_type==='รายเก่า'?'selected':''}>รายเก่า</option><option ${r.case_type==='รายใหม่'?'selected':''}>รายใหม่</option></select></label>`;if(tableName==='hp_budget_monthly')fields+=`<label>ประเภทแผน<select name="kind"><option value="annual_plan" ${r.kind!=='monthly_plan'?'selected':''}>แผนทั้งปี</option><option value="monthly_plan" ${r.kind==='monthly_plan'?'selected':''}>แผนรายเดือน</option></select></label>`;if(['hp_budget_monthly','hp_finance_monthly'].includes(tableName))fields+=`<label>สถานะตรวจสอบ<select name="review_status">${['accepted','pending','rejected'].map(v=>`<option ${r.review_status===v?'selected':''}>${v}</option>`).join('')}</select></label>`;if(tableName==='hp_service_stats')fields+=field('ประเภทบริการ','service_name',r.service_name,'text','required');if(tableName==='hp_staff')fields+=field('วิชาชีพ','profession',r.profession,'text','required')+field('บุคลากรสนับสนุน','support_count',r.support_count);}
 if(tableName==='hp_data_quality')fields=field('รายละเอียด','detail',r.detail,'text','required')+field('ประเภทปัญหา','issue_type',r.issue_type,'text','required')+`<label>ตรวจสอบแล้ว<select name="resolved"><option value="false">ยังไม่ตรวจสอบ</option><option value="true" ${r.resolved?'selected':''}>ตรวจสอบแล้ว</option></select></label>`;
 if(tableName==='hp_settings')fields=field('รหัสตั้งค่า','setting_key',r.setting_key,'text',id?'readonly':'required')+field('หมวด','category',r.category,'text','required')+`<label>ข้อมูล JSON<textarea name="value" required rows="6">${e(JSON.stringify(r.value??{},null,2))}</textarea></label>`;
 openDialog((id?'แก้ไข':'เพิ่ม')+' '+tableLabels[tableName],`<form id="record-form" data-id="${e(id??'')}" data-table="${tableName}"><div class="form-grid">${fields}</div><div id="record-error" class="form-error"></div><div class="form-actions"><button type="submit" class="primary">บันทึกข้อมูล</button></div></form>`);
}
function downloadCsv(name,rows){if(!rows.length){openDialog('ส่งออกข้อมูล','ไม่พบข้อมูลในช่วงที่เลือก');return;}const keys=[...new Set(rows.flatMap(Object.keys))].filter(k=>!['raw_data','access_token'].includes(k));const csv='\uFEFF'+[keys,...rows.map(r=>keys.map(k=>r[k]===null||r[k]===undefined?'':typeof r[k]==='object'?JSON.stringify(r[k]):String(r[k])))].map(row=>row.map(v=>'"'+String(v).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`kelang-${name}-FY${state.year}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportData(name){const mapping={finance:'hp_finance_monthly',ncd:'hp_ncd_monthly',cd:'hp_cd_monthly',manage:state.manageTable};const tableName=mapping[name];downloadCsv(name,profileRows(tableName).filter(r=>name!=='finance'||r.review_status==='accepted'));}
async function reloadProfile(){state.profile=await loadProfile();await loadPermissions();render();}
document.addEventListener('click',async event=>{const b=event.target.closest('button');if(!b)return;try{
 if(b.dataset.financeTab){showFinanceTab(b.dataset.financeTab);return;}
 if(b.id==='finance-login'){openLogin('finance');return;}
 if(b.id==='history-login'){openLogin('spending-history');return;}if(b.id==='staff-login'){openLogin('staff');return;}if(b.id==='spending-login'){openLogin('spending');return;}
 if(b.id==='staff-retry'){await loadStaffDocuments();return;}
 if(b.dataset.staffYear){const year=Number(b.dataset.staffYear);if(!Number.isInteger(year)||year<2500||year>2700)throw new Error('ปีงบประมาณไม่ถูกต้อง');const select=$('year');if(![...select.options].some(o=>Number(o.value)===year))select.add(new Option(String(year),String(year)));select.value=String(year);select.dispatchEvent(new Event('change',{bubbles:true}));return;}
 if(b.dataset.staffNew){openStaffDocumentForm(b.dataset.staffNew);return;}
 if(b.dataset.staffEdit){const row=state.staffDocuments.find(d=>d.id===b.dataset.staffEdit);if(!row)throw new Error('ไม่พบเอกสาร');openStaffDocumentForm(row.form_code,row.id);return;}
 if(b.dataset.staffCertificate){await printStaffDocument(b.dataset.staffCertificate,true);return;}
 if(b.dataset.staffHistory){const history=await loadIssuedHistory(b.dataset.staffHistory);openDialog('ฉบับยืนยันย้อนหลัง','<p>เก็บข้อมูลและรุ่นแบบ ณ วันที่ยืนยัน ไม่ใช่ผลอนุมัติราชการ</p>'+history.map((issue,i)=>'<p>ฉบับ '+(i+1)+' · '+e(new Date(issue.confirmed_at).toLocaleString('th-TH'))+' · แบบ '+e(issue.render_version)+' <button data-staff-issue="'+e(b.dataset.staffHistory)+':'+i+'">พิมพ์ใบขอ</button>'+(issue.form_code==='chor11_monthly'?' <button data-staff-issue-certificate="'+e(b.dataset.staffHistory)+':'+i+'">ใบรับรอง</button>':'')+'</p>').join(''));return;}
 if(b.dataset.staffIssue||b.dataset.staffIssueCertificate){const [id,index]=(b.dataset.staffIssue||b.dataset.staffIssueCertificate).split(':');await printStaffDocument(id,!!b.dataset.staffIssueCertificate,Number(index));return;}
 if(b.dataset.staffPrint){await printStaffDocument(b.dataset.staffPrint);return;}
 if(b.dataset.staffPurge){const row=state.staffDocuments.find(d=>d.id===b.dataset.staffPurge);if(!row||row.form_code!=='chor11_annual'||row.owner_user_id!==currentSession()?.user?.id)throw new Error('ล้างได้เฉพาะคำขอประจำปีของตนเอง');if(!confirm('ล้างข้อมูลแบบคำขอประจำปีของคุณออกจากระบบหรือไม่? การดำเนินการนี้ย้อนกลับไม่ได้ แต่สามารถกรอกใหม่ภายหลังได้'))return;await rest('hp_staff_documents','id=eq.'+encodeURIComponent(b.dataset.staffPurge),'DELETE');await loadStaffDocuments();return;}
 if(b.id==='load-hp-accounts'){state.hpAccounts=(await accountApi({action:'list'})).accounts;render();return;}
 if(b.dataset.issueFirstPassword){
  if(!admin())throw new Error('เฉพาะ ADMIN เท่านั้น');
  const form=$('create-account-form'),person=$('account-personnel');
  const option=[...person.options].find(item=>item.value===b.dataset.issueFirstPassword&&!item.disabled);
  if(!option)throw new Error('เจ้าหน้าที่รายนี้ไม่พร้อมสำหรับการสร้างบัญชี');
  if(person.value!==option.value){
   form.reset();
   form.elements.namedItem('password').type='password';
  }
  person.value=option.value;
  person.dispatchEvent(new Event('change',{bubbles:true}));
  const password=form.elements.namedItem('password');
  if(!password.value){
   const bytes=crypto.getRandomValues(new Uint8Array(16));
   password.value=Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
  }
  form.scrollIntoView({block:'start'});
  form.elements.namedItem('email').focus({preventScroll:true});
  return;
 }
 const resetUserId=b.dataset.resetAccount||b.dataset.rosterReset;
 if(resetUserId){if(!admin())throw new Error('เฉพาะ ADMIN เท่านั้น');if(b.dataset.rosterReset&&!state.hpAccounts?.some(account=>account.id===resetUserId)){
  const {accounts}=await accountApi({action:'list'});
  if(!accounts.some(account=>account.id===resetUserId))throw new Error('รีเซ็ตรหัสผ่านจากหน้านี้ได้เฉพาะบัญชี Hospital Profile');
 }openDialog('ตั้งรหัสผ่านชั่วคราวใหม่','<form id="reset-account-form" data-user-id="'+e(resetUserId)+'"><p>หลังตั้งรหัสชั่วคราว ผู้ใช้จะถูกบังคับให้เปลี่ยนรหัสผ่านเมื่อเข้าสู่ระบบครั้งถัดไป</p><label>รหัสผ่านชั่วคราว<input name="password" type="password" required minlength="12" maxlength="128" autocomplete="new-password"></label><div class="form-error" id="account-reset-error"></div><button type="submit" class="primary">บันทึกรหัสผ่านใหม่</button></form>');return;}
 if(b.id==='stop-kpi-check'){state.stopKpi=true;state.kpiAdminNotice='กำลังหยุดหลังคำขอปัจจุบัน';render();return;}
 if(b.id==='check-all-kpi'){await checkPublication(state.kpis.map(k=>k.kpi_id));return;}
 if(b.dataset.checkKpi){await checkPublication([b.dataset.checkKpi]);return;}
 if(b.dataset.autoKpi){await savePublication(b.dataset.autoKpi,{mode:'auto'});state.kpiAdminNotice='บันทึกโหมดอัตโนมัติแล้ว';render();return;}
 if(b.dataset.dose){doseDetail(b.dataset.dose,b.dataset.detailFacility);return;}
 if(b.dataset.kpi){detailKpi(b.dataset.kpi,b.dataset.detailFacility);return;}
 if(b.dataset.profile){location.hash='unit/'+b.dataset.profile+'/resources';return;}
 if(b.dataset.finance){const code=b.dataset.finance;const f=state.facilities.find(f=>f.facility_code===code);openDialog('เบิกจ่ายรายเดือน '+f.short_name,table(['เดือน','ยอดจ่าย (บาท)'],fiscalMonths.map((m,i)=>[monthNames[i],fmt(sum(profileRows('hp_finance_monthly').filter(r=>r.facility_code===code&&+r.period.slice(5,7)===m&&r.review_status==='accepted').map(r=>r.amount)),2)])));return;}
 if(b.dataset.editProfile){profileForm(b.dataset.editProfile);return;}
 if(b.dataset.editRecord){recordForm(b.dataset.editRecord);return;}
 if(b.dataset.deleteRecord){if(!confirm('ลบรายการนี้หรือไม่? ระบบเก็บประวัติไว้ใน Audit Log'))return;const key=state.manageTable==='hp_settings'?'setting_key':'id';await rest(state.manageTable,`${key}=eq.${encodeURIComponent(b.dataset.deleteRecord)}`,'DELETE');await reloadProfile();return;}
 if(b.dataset.revokeUser){if(!confirm('ถอนสิทธิ์ของบัญชีนี้สำหรับหน่วยบริการที่เลือกหรือไม่?'))return;await rest('hp_user_facilities',`user_id=eq.${b.dataset.revokeUser}&facility_code=${b.dataset.revokeCode==='null'?'is.null':'eq.'+b.dataset.revokeCode}`,'DELETE');await loadPermissions();render();return;}
 if(b.dataset.liveHdc){const k=state.kpis.find(k=>k.kpi_id===b.dataset.liveHdc);const generation=state.generation;const year=state.year;state.loading=true;render();try{const result=await fetchHdc(k,year,state.facilities,true,true);if(generation!==state.generation||year!==state.year)return;state.hdc[k.kpi_id]=result;state.hdcNotice=result.error?'HDC API สดไม่สำเร็จ: '+result.error+(result.rows.length?' • แสดงข้อมูลจริงล่าสุดที่มี':' • ยังไม่มีข้อมูลที่ใช้แสดงได้'):'HDC API สดสำเร็จ: '+k.name+' ปี '+year+' • '+result.rows.length+' แถวของหน่วยบริการที่เลือก';}finally{if(generation===state.generation){state.loading=false;render();}}return;}
 if(b.id==='ncd-stage-csv'){downloadCsv('ncd-hdc',ncdStageExport(state.ncdStageContext));return;}
 if(b.dataset.exportHdc){const k=state.kpis.find(k=>k.kpi_id===b.dataset.exportHdc);downloadCsv(k.table,recordSet(k).map(r=>({facility_code:r.facility.facility_code,facility_name:r.facility.facility_name,fiscal_year:state.year,period:state.period,scope:k.scope,kpi:k.name,numerator:r.eligible?r.numerator:'N/A',denominator:r.eligible?r.denominator:'N/A',value:r.eligible?r.value:'N/A',source_date:r.source_date})));return;}
 if(b.dataset.export){exportData(b.dataset.export);return;}
 if(b.id==='add-record'){recordForm();return;}
 if(b.id==='audit-view'){const logs=await rest('hp_audit_logs','select=*&order=created_at.desc&limit=100');openDialog('ประวัติการเปลี่ยนแปลงล่าสุด',table(['เวลา','ตาราง','หน่วย','คำสั่ง','ผู้ใช้'],logs.map(r=>[e(formatSourceDate(r.created_at)),e(r.table_name),e(r.facility_code),e(r.operation),e(r.user_id??'migration')])));return;}
 if(b.id==='manage-login'){openLogin();return;}
}catch(error){openDialog('ดำเนินการไม่สำเร็จ',`<p class="danger-text">${e(error.message)}</p>`);}});
document.addEventListener('click',event=>{const disease=event.target.closest('[data-disease]');if(disease){state.disease=state.disease===disease.dataset.disease?'':disease.dataset.disease;render();return;}const mode=event.target.closest('[data-rate-mode]');if(mode){state.rateMode=mode.dataset.rateMode==='rate';render();document.querySelector('[data-rate-mode="'+mode.dataset.rateMode+'"]')?.focus({preventScroll:true});return;}const button=event.target.closest('[data-ncd-unit]');if(button){state.facility=button.dataset.ncdUnit;updateFilters();rememberFilters();updateHealthHash();render();}});
document.addEventListener('change',async event=>{const target=event.target;if(target.id==='ncd-graph-sort'){state.ncdGraphSort=target.value;render();$(target.id)?.focus();return;}if(['ncd-graph-stage','ncd-graph-disease'].includes(target.id)){const key=target.id.endsWith('stage')?'ncdGraphStage':'ncdGraphDisease';state[key]=Number(target.value);render();$(target.id)?.focus();return;}if(target.dataset.manageFilter){const select=$(target.dataset.manageFilter);select.value=target.value;select.dispatchEvent(new Event('change',{bubbles:true}));return;}if(target.id==='show-account-password'){target.form.elements.namedItem('password').type=target.checked?'text':'password';return;}if(target.id==='staff-person-select'){state.staffPersonId=target.value;await loadStaffDocuments();render();return;}if(target.id==='account-personnel'){const option=target.selectedOptions[0],name=$('account-name'),role=$('account-role'),checks=[...document.querySelectorAll('input[name=account_facility]')];if(target.value&&option){if(name)name.value=option.dataset.name??'';if(role?.value==='STAFF'){checks.forEach(el=>el.checked=false);const own=checks.find(el=>el.value===option.dataset.facility);if(own)own.checked=true;}}return;}if(target.id==='account-role'){const checks=[...document.querySelectorAll('input[name=account_facility]')],person=$('account-personnel')?.selectedOptions[0];checks.forEach(el=>{el.disabled=!['STAFF','MONITOR'].includes(target.value);if(!['STAFF','MONITOR'].includes(target.value))el.checked=false;});if(target.value==='STAFF'&&person?.value){const own=checks.find(el=>el.value===person.dataset.facility);if(own)own.checked=true;}return;}if(target.dataset.publishKpi){target.disabled=true;try{await savePublication(target.dataset.publishKpi,{mode:target.checked?'show':'hide'});state.kpiAdminNotice='บันทึกการแสดงผลแล้ว มีผลกับหน้าเว็บของทุกคน';}catch(error){state.kpiAdminNotice='บันทึกไม่สำเร็จ: '+error.message;}render();return;}if(target.id==='kpi-selector'){state.kpi=target.value;updateHealthHash();render();}if(target.dataset.compare){if(target.checked)state.selected.add(target.dataset.compare);else state.selected.delete(target.dataset.compare);render();}if(target.id==='manage-table'){state.manageTable=target.value;state.search='';render();}if(target.id==='manage-search'){state.search=target.value;render();}});
document.addEventListener('submit',async event=>{const form=event.target;if(!['login-form','profile-form','record-form','permissions-form','create-account-form','reset-account-form','initial-password-form','staff-document-form'].includes(form.id))return;event.preventDefault();if(form.id==='staff-document-form'&&form.dataset.saving==='true')return;if(form.id==='staff-document-form')form.dataset.saving='true';const button=event.submitter||form.querySelector('button[type=submit]');button.disabled=true;const values=Object.fromEntries(new FormData(form));const errorId={ 'create-account-form':'account-error','reset-account-form':'account-reset-error','initial-password-form':'initial-password-error','login-form':'login-error','profile-form':'profile-error','record-form':'record-error','permissions-form':'permissions-error','staff-document-form':'staff-document-error'}[form.id];try{
 if(form.id==='staff-document-form'){
   const {userId,person,facility}=currentStaffIdentity();if(!userId||!person)throw new Error('บัญชีนี้ยังไม่ได้ผูกกับทะเบียนบุคลากร');
   const payload=documentPayload(form,{person,facility});
   if(payload.form_code==='chor11_monthly'&&!payload.period_month)throw new Error('กรุณาเลือกเดือนที่เบิก');
   const row={owner_user_id:userId,personnel_id:person.id,facility_code:person.facility_code,form_code:payload.form_code,template_version:payload.template_version,fiscal_year:payload.fiscal_year,period_month:payload.period_month,status:payload.status,form_data:payload.form_data,updated_at:new Date().toISOString()};
   let existing=payload.record_id?state.staffDocuments.find(d=>d.id===payload.record_id):null;
   if(!payload.record_id&&payload.form_code==='chor11_annual')await checkNewAnnualDocument(rest,person.id,payload);
   if(!existing&&payload.form_code==='chor11_monthly')existing=state.staffDocuments.find(d=>d.personnel_id===person.id&&d.form_code==='chor11_monthly'&&d.period_month===payload.period_month);
   if(!payload.record_id&&existing&&payload.form_code==='chor11_monthly')throw new Error('มีใบขอรับเงินเดือนนี้แล้ว กรุณาแก้ไขจากรายการเดิม');
   if(payload.record_id&&!existing)throw new Error('ไม่พบเอกสารที่ต้องการแก้ไข');
   if(existing&&((existing.owner_user_id!==userId&&!canManageStaff(existing.facility_code))||existing.personnel_id!==person.id||existing.form_code!==payload.form_code))throw new Error('ไม่สามารถเปลี่ยนเจ้าของหรือประเภทเอกสาร');
   const expected=expectedDocumentRevision(new FormData(form).get('expected_revision'));
   row.revision=existing?expected+1:1;
   if(event.submitter?.value==='ready'){
    if(!canManageStaff(person.facility_code))throw new Error('เฉพาะ ADMIN หรือ STAFF ในหน่วยที่ได้รับสิทธิ์');
    if(new FormData(form).get('review_confirmed')!=='on')throw new Error('กรุณายืนยันว่าได้ตรวจข้อมูลแล้ว');
    assertReadyDocument(row);row.status='ready';
   }
   if(existing)row.owner_user_id=existing.owner_user_id;
   let saved;try{saved=await rest('hp_staff_documents',existing?'id=eq.'+encodeURIComponent(existing.id)+'&revision=eq.'+expected:'',existing?'PATCH':'POST',row);}catch(error){throw staffDocumentSaveError(error);}
   if(!saved?.length)throw new Error('มีผู้แก้ไขเอกสารนี้ก่อนแล้ว ข้อมูลที่กรอกยังอยู่ กรุณาเปิดข้อมูลล่าสุดในอีกหน้าต่างเพื่อเทียบก่อนบันทึกใหม่');
   $('dialog').close();await loadStaffDocuments();return;
 }
 if(form.id==='create-account-form'){const facilities=[...form.querySelectorAll('input[name=account_facility]:checked')].map(el=>el.value);const button=form.querySelector('button[type=submit]');button.disabled=true;try{const response=await accountApi({action:'create',name:values.name,email:values.email,password:values.password,role:values.role,facilities,personnel_id:values.personnel_id||null});form.reset();state.accountNotice=response.message;await loadPermissions();state.hpAccounts=(await accountApi({action:'list'})).accounts;render();}catch(error){$('account-error').textContent=error.message;}finally{button.disabled=false;}return;}
 if(form.id==='reset-account-form'){await accountApi({action:'reset_password',user_id:form.dataset.userId,password:values.password});form.reset();$('dialog').close();state.accountNotice='ตั้งรหัสผ่านชั่วคราวสำเร็จ ผู้ใช้ต้องเปลี่ยนรหัสผ่านเมื่อเข้าสู่ระบบครั้งถัดไป';render();return;}
 if(form.id==='initial-password-form'){if(values.password!==values.confirm_password)throw new Error('ยืนยันรหัสผ่านใหม่ไม่ตรงกัน');const email=currentSession()?.user?.email;const destination=state.loginReturnRoute||'manage';await accountApi({action:'change_initial_password',password:values.password,confirm_password:values.confirm_password});await logout();state.permissions=[];state.personnelLinks=[];$('dialog').dataset.requiredPassword='';$('dialog').close();try{await login(email,values.password);await reloadProfile();state.route=destination;location.hash=destination;state.loginReturnRoute=null;render();}catch{state.accountNotice='เปลี่ยนรหัสผ่านสำเร็จ กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่';openLogin(destination);}return;}
 if(form.id==='login-form'){const destination=state.loginReturnRoute||'manage';await login(values.email,values.password);if(mustChangePassword()){$('dialog').close();openRequiredPasswordChange();return;}await reloadProfile();$('dialog').close();state.route=destination.split('?')[0];location.hash=destination;state.loginReturnRoute=null;if(destination==='staff')await loadStaffDocuments();render();}
 if(form.id==='profile-form'){const numeric=['population','male','female','households','communities','staff_count','support_count','volunteer_count'];numeric.forEach(k=>values[k]=number(values[k]));if(values.population!==null&&values.male!==null&&values.female!==null&&values.population!==values.male+values.female)throw new Error('ประชากรรวมต้องเท่ากับชาย + หญิง');await refreshSession();await request(`${runtime.supabaseUrl}/rest/v1/rpc/hp_save_profile`,{method:'POST',headers:{apikey:runtime.supabaseKey,Authorization:`Bearer ${currentSession().access_token}`,'Content-Type':'application/json'},body:JSON.stringify({code:form.dataset.code,year:state.year,fields:values})});$('dialog').close();await reloadProfile();}
 if(form.id==='record-form'){const tableName=form.dataset.table;['fiscal_year','amount','case_count','visit_count','staff_count','support_count'].forEach(k=>{if(k in values)values[k]=number(values[k]);});if('period' in values)values.period=values.period?values.period+'-01':null;if(tableName==='hp_budget_monthly'&&values.kind==='annual_plan')values.period=null;if(values.period&&fiscalYear(+values.period.slice(0,4),+values.period.slice(5,7))!==values.fiscal_year)throw new Error('เดือนที่เลือกไม่อยู่ในปีงบประมาณนี้');if('resolved' in values)values.resolved=values.resolved==='true';if('value' in values)values.value=JSON.parse(values.value);if(tableName==='hp_data_quality'&&!form.dataset.id)values.source_key='manual-'+crypto.randomUUID();const id=form.dataset.id;const query=id?(tableName==='hp_settings'?'setting_key':'id')+'=eq.'+encodeURIComponent(id):'';await rest(tableName,query,id?'PATCH':'POST',values);$('dialog').close();await reloadProfile();}
 if(form.id==='permissions-form'){if(!values.facility_code){if(values.role!=='MONITOR')throw new Error('เลือกหน่วยบริการสำหรับ STAFF/ADMIN');values.facility_code=null;}const existing=state.permissions.find(p=>p.user_id===values.user_id&&p.facility_code===values.facility_code);await rest('hp_user_facilities',existing?`user_id=eq.${values.user_id}&facility_code=${values.facility_code===null?'is.null':'eq.'+values.facility_code}`:'',existing?'PATCH':'POST',values);await loadPermissions();render();}
}catch(error){const errorTarget=form.querySelector('#'+errorId);if(form.isConnected&&errorTarget)errorTarget.textContent=error.message;else if(!$('dialog').open)openDialog('ทำรายการไม่สำเร็จ',e(error.message));}finally{delete form.dataset.saving;button.disabled=false;}});
$('dialog-close').addEventListener('click',()=>{if($('dialog').dataset.requiredPassword==='true')return;$('dialog').close();});$('dialog').addEventListener('cancel',event=>{if($('dialog').dataset.requiredPassword==='true')event.preventDefault();});$('dialog').addEventListener('click',event=>{if(event.target===$('dialog')&&$('dialog').dataset.requiredPassword!=='true'){const rect=$('dialog').getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)$('dialog').close();}});
$('auth-button').addEventListener('click',async()=>{if(currentSession()){try{await logout();state.permissions=[];state.personnelLinks=[];state.staffDocuments=[];state.profile.tables.hp_personnel=[];state.profile.tables.hp_data_quality=[];render();await reloadProfile();}catch(error){openDialog('ออกจากระบบ',e(error.message));}}else openLogin();});
$('refresh').addEventListener('click',()=>{if(state.route==='hdc-reports'){state.reportDatasets=null;state.reportError=null;render();void loadHdcReports();}else{if(state.route==='overview')void loadPopulationSnapshot(true);if(state.route==='disease'){state.diseaseData=null;void loadDisease();}if(['ncd','ncd-cycle'].includes(state.route)){state.reportDatasets=null;state.reportError=null;state.cycle=null;void loadHdcReports();}void load(true);}});
$('filters-toggle').addEventListener('click',()=>{
 const open=$('dashboard-filters').classList.toggle('filters-open');
 $('filters-toggle').setAttribute('aria-expanded',String(open));
});
document.addEventListener('click',event=>{
 const target=document.getElementById(event.target.closest('[data-jump]')?.dataset.jump??'');
 if(!target)return;
 target.scrollIntoView();target.focus({preventScroll:true});
});
$('reset-filters').addEventListener('click',()=>{
 const year=initialYear(data('hp_settings'));
 const yearChanged=state.year!==year;
 Object.assign(state,{year,period:'all',scope:state.route==='area'?'AREA':state.route==='service'?'SERVICE':'all',facility:'all',category:'all',kpi:null,keepFacility:'all',keepCategory:'all',yearChosen:true});
 for(const key of ['year','period','scope','facility','category'])$(key).value=String(state[key]);
 updateHealthHash();
 if(yearChanged){state.hdc={};state.previous={};void load();}
 else render();
});
for(const key of ['year','period','scope','facility','category'])$(key).addEventListener('change',()=>{state[key]=key==='year'?+$(key).value:$(key).value;if(key==='facility'&&state.route==='units'){location.hash=state.facility==='all'?'units':'unit/'+state.facility+'/'+state.unitTab;return;}if(key==='scope'&&state.route!=='overview'){location.hash=state.scope==='AREA'?'area':state.scope==='SERVICE'?'service':'overview';return;}rememberFilters();updateHealthHash();if(key==='year'){if(state.route==='staff')loadStaffDocuments();state.yearChosen=true;state.hdc={};state.previous={};load();}else render();});
document.addEventListener('change',event=>{
 const select=event.target;
 if(select.id!=='finance-adjust-unit')return;
 financeAdjustUnit=select.value;
 const previous=$('transfers');
 const root=previous.cloneNode(false);
 delete root.dataset.unit;
 root.hidden=!select.value;
 previous.replaceWith(root);
 mountFinanceAdjustment();
});
window.addEventListener('hashchange',navigate);
guardNumberInputs();
document.addEventListener('submit',async event=>{if(event.target.id!=='main-year-form')return;event.preventDefault();const form=event.target,button=form.querySelector('button[type=submit]');button.disabled=true;try{if(!admin())throw new Error('เฉพาะ ADMIN');const input=new FormData(form).get('year');const year=input===''?null:Number(input);if(year!==null&&![2568,2569,2570].includes(year))throw new Error('ปีงบประมาณไม่ถูกต้อง');const existing=await rest('hp_settings','setting_key=eq.'+mainYearKey);const row={setting_key:mainYearKey,category:'display',value:{year}};if(existing.length)await rest('hp_settings','setting_key=eq.'+mainYearKey,'PATCH',{value:row.value});else try{await rest('hp_settings','','POST',row);}catch(error){if(error.status!==409)throw error;await rest('hp_settings','setting_key=eq.'+mainYearKey,'PATCH',{value:row.value});}state.mainYearNotice='บันทึกแล้ว มีผลเป็นปีเริ่มต้นเมื่อเปิดเว็บใหม่';await reloadProfile();}catch(error){form.querySelector('#main-year-notice').textContent='บันทึกไม่สำเร็จ: '+error.message;}finally{button.disabled=false;}});

try{
 const [facilitiesMaster,kpiMaster,inventory]=await Promise.all([request(new URL('./config/facilities.json',import.meta.url)),request(new URL('./config/kpi-master.json?v=1.178',import.meta.url)),request(new URL('./config/report-inventory.json',import.meta.url))]);state.facilities=facilitiesMaster;state.kpis=kpiMaster;state.inventory=inventory;state.selected=new Set(facilitiesMaster.map(f=>f.facility_code));$('navigation').innerHTML=groupRoutes(routes).map((group,i)=>`<div class="nav-group" role="group" aria-labelledby="nav-group-${i}"><div class="nav-group-label" id="nav-group-${i}">${e(group.label)}</div>${group.routes.map(([id,iconName,label])=>`<a href="#${id}"><span class="nav-icon">${icon(iconName)}</span>${e(label)}</a>`).join('')}</div>`).join('');fiscalMonths.forEach((m,i)=>$('period').add(new Option(monthNames[i],String(m))));[...new Set(kpiMaster.map(k=>k.category))].forEach(c=>$('category').add(new Option(c,c)));navigate();await load();if(mustChangePassword())openRequiredPasswordChange();
}catch(error){$('view').innerHTML=`<div class="notice error">ไม่สามารถเริ่มระบบ: ${e(error.message)}</div>`;}
