import {fetchStatus,maxFetchHours} from '../utils/snapshot-health.js';
import {groupHdcReports, heatmapHash, reportHash} from '../utils/hdc-report-navigation.js';
import {reportRows} from '../utils/hdc-report-fields.js?v=1.194';
import {escapeHtml as e, formatSourceDate, normalizeCode} from '../utils/core.js';
import {hidesNumbers,originalBar} from './original-numbers.js?v=1.195';

const labels = {hospcode:'หน่วยบริการ',id:'รหัสรายงาน HDC',areacode:'รหัสพื้นที่',yymm:'เดือนต้นทาง',target:'ตัวหาร (target)',result:'ผลงาน (result)',total:'ยอดรวม (total)'};
// HDC publishes these reports as one row per district; hospcode does not identify the owner.
const districtReports = new Set(['s_cervix_screen_n66']);
const hiddenFields = new Set(['id','b_year','date_com']);

export function renderHdcReports({reports, datasets, year, facility, facilities, selected, period, panel, table, error, original}){
 if(error)return panel('รายงาน HDC',`<p role="alert">${e(error)}</p><button id="retry-hdc-reports">ลองใหม่</button>`);
 if(!datasets)return panel('รายงาน HDC','<p role="status">กำลังโหลดทะเบียนและชุดข้อมูล…</p>');
 const groups=groupHdcReports(reports);
 const context={year,facility,period};
 const matches=(report,row)=>districtReports.has(report.table)||facility==='all'||normalizeCode(row.hospcode)===facility;
 const hasRows=report=>datasets[report.table+'|'+year]?.rows.some(row=>matches(report,row));
 const ordered=groups.flatMap(group=>group.reports);
 const available=ordered.filter(hasRows).length;
 const active=ordered.find(item=>item.table===selected)??ordered.find(hasRows)??ordered[0];
 const current=active?{report:active,data:datasets[active.table+'|'+year]}:null;
 const options=groups.map(group=>`<optgroup label="${e(group.label)}">${group.reports.map(item=>{
  const data=datasets[item.table+'|'+year];
  const status=hasRows(item)?(data.stale?'ข้อมูลล่าสุดที่มี':'มีข้อมูล'):data?.error?'API ขัดข้อง':data?'ไม่มีข้อมูล':'ยังไม่ซิงก์';
  return `<option value="${e(item.table)}" ${active===item?'selected':''}>${e(item.title)} — ${status}</option>`;
 }).join('')}</optgroup>`).join('');
 const index=groups.map(group=>`<details><summary>${e(group.label)} (${group.reports.filter(hasRows).length}/${group.reports.length})</summary><ul>${group.reports.map(item=>`<li><a href="${e(reportHash({...context,table:item.table}))}">${e(item.title)}</a></li>`).join('')}</ul></details>`).join('');
 const picker=panel('รายงาน HDC',`<p><a href="${e(heatmapHash(context))}">กลับไปยัง KPI Heatmap</a></p><p>ปีงบประมาณ ${year} มีข้อมูล ${available} จาก ${reports.length} รายงานตามตัวกรองหน่วยบริการ</p><label>เลือกรายงาน<select id="hdc-report-selector">${options}</select></label><details class="hdc-report-index"><summary>ดูรายงานทั้งหมดตามหมวดสาธารณสุข</summary>${index}</details>`);
 if(!current)return picker;
 const {report,data} = current;
 const rows = reportRows(data?.rows.filter(row=>matches(report,row)) ?? [],report.table,report.kpiFields,data?.masked);
 const fieldNames = [...new Set(rows.flatMap(row=>Object.keys(row)))].filter(field=>!hiddenFields.has(field));
 const columns = ['hospcode',...fieldNames.filter(field=>field!=='hospcode')];
 const hidden = hidesNumbers(report.table,data);
 const reportIds = new Set(rows.map(row=>row.id).filter(Boolean));
 const differentId = Boolean(report.report_id && [...reportIds].some(id=>id!==report.report_id));
 if(differentId||reportIds.size>1)columns.splice(1,0,'id');
 const hasMeasures = columns.some(field=>!['id','hospcode','areacode','yymm'].includes(field));
 const unitNames = new Map(facilities.map(unit=>[unit.facility_code,unit.short_name]));
 const freshness=fetchStatus(data);
 const warning=freshness==='overdue'?'ข้อมูลถูกดึงมาเกิน '+maxFetchHours+' ชั่วโมงแล้ว โปรดตรวจสอบก่อนใช้งาน':
  freshness==='unknown'?'ยังยืนยันเวลาดึงข้อมูลไม่ได้':freshness==='cached'?'ใช้ข้อมูลที่ดึงสำเร็จก่อนหน้า':'';
 const district=districtReports.has(report.table)?'<p class="notice">รายงานนี้ HDC เปิดเฉพาะยอดรวมทั้งอำเภอ ไม่ใช่ผลงานของหน่วยใดหน่วยหนึ่ง</p>':'';
 const status = data?.error ? (rows.length?'แสดงข้อมูลที่ดึงสำเร็จล่าสุด • ':'')+data.error : '';
 const detail = rows.length ? table(columns.map(field=>e(labels[field]??field)),rows.map(row=>columns.map(field=>e(field==='hospcode'?(districtReports.has(report.table)?'อำเภอเมืองลำปาง (ทั้งอำเภอ)':unitNames.get(normalizeCode(row.hospcode))??row.hospcode):row[field]===null?'ไม่แสดง':(row[field]??'—'))))) : '<p>ยังไม่มีแถวข้อมูลสำหรับปีและหน่วยบริการที่เลือก</p>';
 const source = differentId ? report.dataset_url : report.source_url;
 const link = /^https:\/\//i.test(source??'') ? `<a href="${e(source)}" target="_blank" rel="noopener">เปิดนิยามและรายงานต้นทาง</a>` : '';
 return picker+panel(report.title,`<p>${e(groups.find(group=>group.reports.includes(report))?.label??report.category)} · ${e(report.table)} · ${link}</p>${district}${warning?`<p role="status" class="notice">${e(warning)}</p>`: ''}${status?`<p role="status">${e(status)}</p>`:''}<p>ข้อมูล HDC ถึงวันที่ ${e(formatSourceDate(data?.source_date))} · ดึงสำเร็จล่าสุด ${e(formatSourceDate(data?.fetched_at))}</p>${hidden||data?.original?originalBar(original):''}${hidden?`<p class="notice">เพื่อความเป็นส่วนตัว จำนวน 1–4 คนรายหน่วยแสดงเป็น &lt;5 ส่วน "ไม่แสดง" คือตัวเลขที่ใช้ลบย้อนหาค่าที่ซ่อนได้ ไม่ใช่ศูนย์หรือข้อมูลขาด${report.table==='s_mental_group'?' รายงานนี้ไม่แสดงยอดแยกตามสิทธิการรักษา':''}</p>`:'<p>แสดงค่าที่ HDC ส่งมาตามแถวต้นทาง</p>'}${rows.length&&!hasMeasures?'<p>พบแถวใน API • เปิดรายงานต้นทางเพื่อดูค่าที่อยู่นอกฟิลด์ที่รองรับ</p>':''}${differentId?'<p>ชุดข้อมูลนี้มีรหัสรายงานต่างจากนิยามอ้างอิงของ j-report</p>':''}${detail}`);
}
