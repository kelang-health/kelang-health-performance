import {planForm,allocationPreview} from './transfer-plan-form.js?v=1.175';
import {applyFunding,latestFunding,mountFunding} from './transfer-funding.js?v=1.175';
// Build a temporary print view from the already-authorized, on-screen plan.
// This view never saves, fetches or submits a financial record.
const printId='khp-transfer-print';
const dateFormatter=new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'});
function printDate(value){
 const d=new Date(value);
 return Number.isFinite(d.valueOf())?dateFormatter.format(d):'';
}
function put(parent,tag,text){
 const element=parent.ownerDocument.createElement(tag);
 element.textContent=text;parent.append(element);return element;
}
const escapeText=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function displayedCopy(node){
 const clone=node.cloneNode(true);
 const parts=[...node.querySelectorAll('input,select,textarea')];
 clone.querySelectorAll('input,select,textarea').forEach((control,i)=>{
  const live=parts[i], selected=live.tagName==='SELECT';
  const text=selected?(live.value?live.selectedOptions[0]?.textContent:''):live.type==='checkbox'?(live.checked?'ใช่':'ไม่ใช่'):live.value;
  const value=node.ownerDocument.createElement('span');
  value.className='transfer-printed-value';value.textContent=String(text??'').trim()||'—';
  control.replaceWith(value);
 });
 clone.querySelectorAll('[data-group]').forEach(b=>b.replaceWith(b.textContent));
 clone.querySelectorAll('button,[role="alert"]:empty,[role="status"]:empty').forEach(element=>element.remove());
 for(const element of [clone,...clone.querySelectorAll('[id],[tabindex],[autofocus]')]){
  for(const key of ['id','tabindex','autofocus'])element.removeAttribute(key);
 }
 return clone;
}
export function makeTransferPrint(root,info){
 const main=root.dataset.budgetView==='main';
 const table=root.querySelector(main?'[data-main]':'.transfer-money-table:not([data-main])');
 if(!table)return null;
 const report=root.ownerDocument.createElement('article');
 report.id=printId;
 put(report,'h1','เอกสารประกอบการปรับแผนเงินบำรุง');
 put(report,'p',(main?'แผนหลัก':'แผนย่อย / รายละเอียด')+' · '+(root.querySelector('[data-cutoff]')?.textContent??''));
 put(report,'p',info.title+' · หน่วย: บาท').className='transfer-print-unit';
 put(report,'p','สถานะ: '+info.status).className='transfer-print-status';
 const saved=info.saved?printDate(info.saved):'';
 put(report,'p','พิมพ์: '+printDate(new Date())+(saved?' · เวลารายการในระบบ: '+saved:''));
 if(info.source)put(report,'p','อ้างอิงแผนตั้งต้น: '+info.source);
 if(info.reason)put(report,'p','เหตุผลที่บันทึกในระบบ: '+info.reason);
 if(info.dirty)put(report,'p','มีการแก้ไขที่ยังไม่ได้บันทึก · ยอดในเอกสารนี้เป็นร่าง').className='transfer-print-status';
 if(!info.approved)put(report,'p','เอกสารประกอบการตรวจสอบ ไม่ใช่หลักฐานอนุมัติ');
 const months=root.querySelector('[data-transfer-month-note]');
 if(months)report.append(displayedCopy(months));
 const status=root.querySelector('[role="status"]');
 if(status?.textContent.trim())put(report,'p',status.textContent).className='transfer-print-total';
 const corrections=root.querySelector('[data-finance-corrections], [data-review]');
 if(corrections)report.append(displayedCopy(corrections));
 const lines=displayedCopy(table);
 lines.querySelectorAll('tr[hidden]').forEach(tr=>tr.remove());
 lines.querySelectorAll('details').forEach(el=>el.replaceWith(el.querySelector('summary').textContent));
 if(!main)put(report,'p','หมวดที่แสดง · '+root.querySelector('.budget-navigation select')?.selectedOptions[0]?.textContent);
 info.preview?.(lines);
 // The print copy has no horizontal scroll and excludes the on-screen sticky positioning.
 lines.className='transfer-printed-lines';
 report.append(lines);
 if(main)return report;
 const details=root.querySelector('[data-transfer-details]');
 if(details){
  const copy=displayedCopy(details);
  for(const block of copy.querySelectorAll('.transfer-detail-block')){
   if(block.querySelector('[data-draft-new-row],[data-draft-internal],[data-draft-edge],table'))continue;
   block.remove();
  }
  if(copy.textContent.trim()){
   put(report,'h2','รายละเอียดรายการใหม่ การจัดสรร และคู่โอน');
   report.append(copy);
  }
 }
 return report;
}
export function addTransferPrintButton(root,info){
 const table=root.querySelector('.transfer-table-scroll');
 if(!table)return;
 const doc=root.ownerDocument,win=doc.defaultView;
 const button=doc.createElement('button');
 button.type='button';button.className='transfer-print-button';button.textContent='พิมพ์เปรียบเทียบโอนลด/เพิ่ม · A4 แนวนอน';
 const form=doc.createElement('button');
 form.type='button';form.dataset.planPrint='';form.textContent='พิมพ์แบบแผนเงินบำรุง';
 const note=doc.createElement('p');
 note.className='plan-print-note';
 note.textContent='แบบแผนเงินบำรุงเป็นร่าง · ยังขาดแหล่งเงินแยกประเภทและการแจกแจงรายเดือนหลังโอน · แผนย่อยแนบทุกหมวด';
 table.before(button,form,note);
 const project=allocationPreview(doc,info,note);
 // Saved funding splits are optional; without the table the form keeps showing a dash.
 const funding=new Map();
 const groups=()=>project(info.getPlan())?.groups;
 if(info.rest&&info.code)Promise.resolve(info.rest('hp_transfer_group_funding','facility_code=eq.'+encodeURIComponent(info.code)+'&fiscal_year=eq.2570&select=group_id,revision,local_amount,fund_amount&order=revision.desc')).then(rows=>{
  if(!Array.isArray(rows))return;
  for(const [id,row] of latestFunding(rows))funding.set(id,row);
  mountFunding(root,info.rest,{code:info.code,escape:info.escape??escapeText,canEdit:!!info.allocate,groups,saved:funding});
 }).catch(()=>{});
 const values=()=>JSON.stringify([...root.querySelectorAll('.transfer-money-table input,[data-transfer-details] input,[data-transfer-details] select')].map(el=>el.value));
 const initial=values();
 button.addEventListener('click',()=>print(false));
 form.addEventListener('click',()=>print(true));
 function print(official){
  const state={...info,dirty:!info.approved&&initial!==values()};
  let data=official?project(info.getPlan()):null;
  // Display only: a certified form keeps its certified cells.
  if(data&&!data.certified)data={...data,groups:applyFunding(data.groups,funding)};
  const report=official?planForm(root,state,data):makeTransferPrint(root,state);
  if(!report)return;
  doc.getElementById(printId)?.remove();
  doc.body.append(report);
  doc.body.classList.add('khp-transfer-printing');
  const cleanup=()=>{
   report.remove();
   if(!doc.getElementById(printId))doc.body.classList.remove('khp-transfer-printing');
   win.removeEventListener('afterprint',cleanup);
  };
  win.addEventListener('afterprint',cleanup,{once:true});
  try{win.print();}catch(error){cleanup();throw error;}
 }
}
