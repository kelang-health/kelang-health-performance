import {cents,monthLabels,money} from '../staff/spending/core.js';

const thai=value=>String(value).replace(/\d/g,d=>'๐๑๒๓๔๕๖๗๘๙'[d]);
const fmt=n=>n==null?'—':money(n/100);
const sum=values=>values.length&&values.every(Number.isSafeInteger)?values.reduce((a,b)=>a+b,0):null;
export function verifiedMonths(row){
 const missing=Array(12).fill(null);
 if(row.changed||row.months?.length!==12||row.annual==null)return missing;
 try{
  const values=row.months.map(cents);
  return sum(values)===row.annual?values:missing;
 }catch{return missing}
}
export function planForm(root,info,data){
 if(!data)return null;
 const doc=root.ownerDocument,report=doc.createElement('article');
 report.id='khp-transfer-print';report.className='government-plan';
 const put=(node,tag,value,cls)=>{
  const el=doc.createElement(tag);el.textContent=value??'';if(cls)el.className=cls;node.append(el);return el;
 };
 put(report,'div','ร่าง · ยังไม่พร้อมประกาศ','watermark');
 const header=put(report,'div','','plan-heading');
 put(header,'h1','แผนการใช้จ่ายเงินบำรุงโรงพยาบาลและหน่วยบริการสาธารณสุข');
 put(header,'div','ศูนย์บริการสาธารณสุข'+info.name+' ('+info.code+')');
 put(header,'div','สังกัด เทศบาลเมืองเขลางค์นคร');
 put(header,'div','ประจำปีงบประมาณ พ.ศ. 2570');
 const draw=(rows,isMain)=>{
  const table=put(report,'table');
  table.innerHTML='<colgroup><col style="width:4%"><col style="width:17%"><col span="2" style="width:5.5%"><col span="12" style="width:5%"><col style="width:8%"></colgroup>'+
   '<thead><tr><th rowspan="2">ลำดับ</th><th rowspan="2">รายการ</th><th colspan="2">แหล่งงบประมาณ</th><th colspan="12">ประจำเดือน</th><th rowspan="2">รวม</th></tr>'+
   '<tr><th>งบประมาณ<br>อปท.</th><th>เงินบำรุง</th>'+monthLabels.map(m=>'<th>'+m+'</th>').join('')+'</tr></thead>';
  const body=table.createTBody(),columns=monthLabels.map(()=>[]);
  rows.forEach((row,index)=>{
   const tr=body.insertRow();
   put(tr,'td',thai(isMain?row.group:index+1));
   put(tr,'td',(isMain?'':'หมวด '+row.group+' · ')+row.label);
   // The pinned plan has no verified split of local authority and maintenance funding.
   put(tr,'td','—');put(tr,'td','—');
   verifiedMonths(row).forEach((n,i)=>{columns[i].push(n);put(tr,'td',fmt(n))});
   put(tr,'td',fmt(row.year));
  });
  const tr=table.createTFoot().insertRow();
  put(tr,'th',isMain?'รวม':'รวมตามแผนหลัก (ไม่นับซ้ำ)').colSpan=2;
  put(tr,'td','—');put(tr,'td','—');
  for(const col of columns)put(tr,'td',isMain?fmt(sum(col)):'—');
  put(tr,'td',fmt(data.total));
 };
 draw(data.groups,true);
 const note='ร่าง · ยังไม่พร้อมเป็นฉบับประกาศ · ขาดข้อมูลแยกแหล่งเงิน · — ไม่มีข้อมูลยืนยันหรือยังไม่แจกแจงหลังโอน';
 put(report,'p',note+(info.dirty?' · มีการแก้ไขที่ยังไม่บันทึก':'')+(data.unbalanced?' · ยอดโอนไม่สมดุล':''));
 put(report,'p','วงเงินอนุมัติเดิม '+fmt(info.original)+' บาท · คอลัมน์รวมเป็นวงเงินตามร่างทั้งปี · เดือนที่แสดงเป็นแผนเดิมที่ตรวจยอดครบและไม่มีการโอน');
 const signatures=put(report,'div','','signatures');
 for(const role of ['ผู้รายงาน','หัวหน้าหน่วยงาน']){
  const box=put(signatures,'div');
  put(box,'div','ลงชื่อ .................................................. '+role);
  put(box,'div','(..................................................)');
  put(box,'div','ตำแหน่ง ..................................................');
 }
 if(root.dataset.budgetView==='detail'){
  put(report,'h2','แนบรายละเอียดแผนย่อยทุกหมวด · '+info.name+' · 2570 · ร่าง','appendix');
  put(report,'p',note+' · รายการลูกแสดงเพื่ออ้างอิงเท่านั้น');
  draw([...data.appendix].sort((a,b)=>Number(a.group)-Number(b.group)),false);
 }
 return report;
}
