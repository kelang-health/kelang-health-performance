// Editable reason per transfer line. Permission and locking are enforced by the database.
import {cents,money} from '../staff/spending/core.js';

const read=v=>{try{return cents(v)}catch{return null}};
// Figures (satang) shown beside a reason so it can be checked without leaving the panel.
export function lineFigures(annual,paid,[out,inc]){
 const before=read(annual),o=read(out)??0,i=read(inc)??0;
 const free=before===null||paid===null?null:before-paid;
 return {before,paid,free,out:o,inc:i,after:before===null?null:before-o+i,
  warning:!o?'':free===null?'ยังตรวจยอดจ่ายไม่ได้':o>free?'โอนออกเกินยอดพร้อมโยก':''};
}
const show=n=>n===null?'ไม่ระบุ':money(n/100);
const columns=[['before','แผนเดิม'],['paid','จ่ายแล้ว'],['free','พร้อมโยก'],['out','โอนออก'],['inc','โอนเพิ่ม'],['after','หลังปรับ']];
export function figuresTable(f){
 return '<div style="overflow-x:auto"><table style="width:auto;margin:4px 0"><thead><tr>'+columns.map(c=>'<th scope="col" style="text-align:right;padding:2px 10px">'+c[1]+'</th>').join('')+
  '</tr></thead><tbody><tr>'+columns.map(([k])=>'<td style="text-align:right;padding:2px 10px;white-space:nowrap">'+((k==='out'||k==='inc')&&!f[k]?'—':show(f[k]))+'</td>').join('')+'</tr></tbody></table></div>'+
  (f.warning?'<p role="alert">⚠ '+f.warning+'</p>':'');
}
export function totals(lines){
 const out=lines.reduce((s,l)=>s+(l.figures?.out??0),0),inc=lines.reduce((s,l)=>s+(l.figures?.inc??0),0);
 return {out,inc,difference:inc-out};
}
export function latestReasons(rows){
 const latest=new Map();
 for(const r of rows??[])if(!latest.has(r.line_id)||latest.get(r.line_id).revision<r.revision)latest.set(r.line_id,r);
 return latest;
}
export function mountReasons(host,rest,{code,canEdit,escape}){
 const query='facility_code=eq.'+encodeURIComponent(code)+'&fiscal_year=eq.2570';
 const typed=new Map();
 let saved=new Map(),lines=[],state='loading',message='';
 const panel=host.ownerDocument.createElement('section');
 panel.dataset.transferReasons='';
 host.append(panel);
 // Typing a reason must not count as editing the transfer draft.
 for(const type of ['input','change','click'])panel.addEventListener(type,e=>e.stopPropagation());
 function draw(){
  if(!lines.length){panel.innerHTML='';return;}
  const head='<h4>เหตุผลรายรายการ</h4>';
  if(state!=='ready'){panel.innerHTML=head+'<p role="status">'+(state==='loading'?'กำลังโหลดเหตุผล':'ยังไม่เปิดใช้การบันทึกเหตุผลรายรายการ')+'</p>';return;}
  const card=({id,label,figures})=>{
   const last=saved.get(id),value=typed.get(id)??last?.reason??'';
   return '<fieldset data-line="'+escape(id)+'" style="min-width:0;max-width:100%;overflow-wrap:anywhere"><legend>'+escape(id+' '+label)+'</legend>'+
    (figures?figuresTable(figures):'')+
    '<textarea rows="2" maxlength="1000" style="width:100%;box-sizing:border-box" aria-label="เหตุผล '+escape(label)+'"'+(canEdit?'':' readonly')+'>'+escape(value)+'</textarea>'+
    (last&&last.item_label!==label?'<details><summary>⚠ ชื่อรายการเปลี่ยนหลังบันทึกเหตุผลนี้ ตรวจข้อความแล้วกดบันทึกเหตุผลเพื่อยืนยัน</summary><p>ชื่อเดิม: '+escape(last.item_label)+'</p></details>':'')+
    (last?'<small>บันทึกล่าสุด '+escape(new Date(last.created_at).toLocaleString('th-TH'))+'</small> ':'<small>ยังไม่บันทึก</small> ')+
    (canEdit?'<button type="button" data-save-reason>บันทึกเหตุผล</button>':'')+'</fieldset>';
  };
  const sum=totals(lines),section=(title,list)=>list.length?'<h5>'+title+' ('+list.length+' รายการ)</h5>'+list.map(card).join(''):'';
  const isOut=l=>l.figures?.out>0;
  panel.innerHTML=head+'<p><strong>โอนออกรวม '+show(sum.out)+' · โอนเพิ่มรวม '+show(sum.inc)+' · ผลต่าง '+show(sum.difference)+' บาท</strong>'+(sum.difference?' ⚠ ยอดไม่สมดุล':'')+'</p>'+
   section('รายการโอนออก',lines.filter(isOut))+section('รายการโอนเพิ่ม / ตั้งใหม่',lines.filter(l=>!isOut(l)))+'<p role="status">'+escape(message)+'</p>';
 }
 panel.addEventListener('input',e=>{const box=e.target.closest('[data-line]');if(box)typed.set(box.dataset.line,e.target.value);});
 panel.addEventListener('click',async e=>{
  const button=e.target.closest('[data-save-reason]');if(!button||!canEdit)return;
  const id=button.closest('[data-line]').dataset.line,line=lines.find(l=>l.id===id);
  const reason=(typed.get(id)??saved.get(id)?.reason??'').trim();
  if(!reason){message='กรุณากรอกเหตุผล';draw();return;}
  button.disabled=true;
  try{
   await rest('hp_transfer_item_reasons','','POST',{facility_code:code,fiscal_year:2570,line_id:id,revision:(saved.get(id)?.revision??0)+1,item_label:line.label.slice(0,300),reason});
   await load();typed.delete(id);message='บันทึกเหตุผล '+id+' แล้ว';
  }catch{message='ยังบันทึกไม่ได้ กรุณาตรวจสิทธิ์ สถานะแผน หรือโหลดใหม่ (ข้อความที่พิมพ์ยังอยู่)';}
  draw();
 });
 async function load(){
  saved=latestReasons(await rest('hp_transfer_item_reasons',query+'&select=line_id,revision,item_label,reason,created_at&order=revision.desc'));
 }
 load().then(()=>{state='ready';draw();},()=>{state='unavailable';draw();});
 return {setLines(next){
  if(JSON.stringify(next)===JSON.stringify(lines))return;
  lines=next;draw();
 }};
}
