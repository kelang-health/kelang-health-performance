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
 clone.querySelectorAll('button,[role="alert"]:empty,[role="status"]:empty').forEach(element=>element.remove());
 for(const element of [clone,...clone.querySelectorAll('[id],[tabindex],[autofocus]')]){
  for(const key of ['id','tabindex','autofocus'])element.removeAttribute(key);
 }
 return clone;
}
export function makeTransferPrint(root,info){
 const table=root.querySelector('.transfer-money-table');
 if(!table)return null;
 const report=root.ownerDocument.createElement('article');
 report.id=printId;
 put(report,'h1','เอกสารประกอบการปรับแผนเงินบำรุง');
 put(report,'p',info.title+' · หน่วย: บาท').className='transfer-print-unit';
 put(report,'p','สถานะ: '+info.status+(info.revision!=null?' · รุ่น #'+info.revision:'')).className='transfer-print-status';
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
 info.preview?.(lines);
 // The print copy has no horizontal scroll and excludes the on-screen sticky positioning.
 lines.className='transfer-printed-lines';
 report.append(lines);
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
 button.type='button';button.className='transfer-print-button';button.textContent='พิมพ์ A4 แนวนอน';
 table.before(button);
 const values=()=>JSON.stringify([...root.querySelectorAll('.transfer-money-table input,[data-transfer-details] input,[data-transfer-details] select')].map(el=>el.value));
 const initial=values();
 button.addEventListener('click',()=>{
  const report=makeTransferPrint(root,{...info,dirty:!info.approved&&initial!==values()});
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
 });
}
