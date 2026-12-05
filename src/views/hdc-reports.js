import {reportRows} from '../utils/hdc-report-fields.js';
import {escapeHtml as e, formatSourceDate, normalizeCode} from '../utils/core.js';

const labels = {hospcode:'หน่วยบริการ',id:'รหัสรายงาน HDC',areacode:'รหัสพื้นที่',yymm:'เดือนต้นทาง',target:'ตัวหาร (target)',result:'ผลงาน (result)',total:'ยอดรวม (total)'};
const hiddenFields = new Set(['id','b_year','date_com']);

export function renderHdcReports({reports, datasets, year, facility, facilities, selected, panel, table, error}){
 if(error)return panel('รายงาน HDC',`<p role="alert">${e(error)}</p><button id="retry-hdc-reports">ลองใหม่</button>`);
 if(!datasets)return panel('รายงาน HDC','<p role="status">กำลังโหลดทะเบียนและชุดข้อมูล…</p>');
 const counts = reports.map(report => ({report,data:datasets[report.table+'|'+year]}));
 const available = counts.filter(({data})=>data?.rows.some(row=>facility==='all'||normalizeCode(row.hospcode)===facility)).length;
 const current = counts.find(({report})=>report.table===selected) ?? counts.find(({data})=>data?.rows.length) ?? counts[0];
 const options = counts.map(({report,data})=>{
  const rows = data?.rows.some(row=>facility==='all'||normalizeCode(row.hospcode)===facility);
  const status = rows ? (data.stale?'ข้อมูลล่าสุดที่มี':'มีข้อมูล') : data?.error ? 'API ขัดข้อง' : data ? 'ไม่มีข้อมูล' : 'ยังไม่ซิงก์';
  return `<option value="${e(report.table)}" ${current?.report===report?'selected':''}>${e(report.title)} — ${status}</option>`;
 }).join('');
 const picker = panel('รายงาน HDC จาก j-report',`<p>ปีงบประมาณ ${year} มีข้อมูล ${available} จาก ${reports.length} รายงานตามตัวกรองหน่วยบริการ</p><label>เลือกรายงาน<select id="hdc-report-selector">${options}</select></label>`);
 if(!current)return picker;
 const {report,data} = current;
 const rows = reportRows(data?.rows.filter(row=>facility==='all'||normalizeCode(row.hospcode)===facility) ?? [],report.table);
 const fieldNames = [...new Set(rows.flatMap(row=>Object.keys(row)))].filter(field=>!hiddenFields.has(field));
 const columns = ['hospcode',...fieldNames.filter(field=>field!=='hospcode')];
 const reportIds = new Set(rows.map(row=>row.id).filter(Boolean));
 const differentId = Boolean(report.report_id && [...reportIds].some(id=>id!==report.report_id));
 if(differentId||reportIds.size>1)columns.splice(1,0,'id');
 const hasMeasures = columns.some(field=>!['id','hospcode','areacode','yymm'].includes(field));
 const unitNames = new Map(facilities.map(unit=>[unit.facility_code,unit.short_name]));
 const status = data?.error ? (rows.length?'แสดงข้อมูลที่ดึงสำเร็จล่าสุด • ':'')+data.error : '';
 const detail = rows.length ? table(columns.map(field=>e(labels[field]??field)),rows.map(row=>columns.map(field=>e(field==='hospcode'?(unitNames.get(normalizeCode(row.hospcode))??row.hospcode):(row[field]??'—'))))) : '<p>ยังไม่มีแถวข้อมูลสำหรับปีและหน่วยบริการที่เลือก</p>';
 const source = differentId ? report.dataset_url : report.source_url;
 const link = /^https:\/\//i.test(source??'') ? `<a href="${e(source)}" target="_blank" rel="noopener">เปิดนิยามและรายงานต้นทาง</a>` : '';
 return picker+panel(report.title,`<p>${e(report.category)} · ${e(report.table)} · ${link}</p>${status?`<p role="status">${e(status)}</p>`:''}<p>ข้อมูล HDC ถึงวันที่ ${e(formatSourceDate(data?.source_date))} · ดึงสำเร็จล่าสุด ${e(formatSourceDate(data?.fetched_at))}</p><p>แสดงค่าที่ HDC ส่งมาตามแถวต้นทาง</p>${rows.length&&!hasMeasures?'<p>พบแถวใน API • เปิดรายงานต้นทางเพื่อดูค่าที่อยู่นอกฟิลด์ที่รองรับ</p>':''}${differentId?'<p>ชุดข้อมูลนี้มีรหัสรายงานต่างจากนิยามอ้างอิงของ j-report</p>':''}${detail}`);
}
