import {money} from '../staff/spending/core.js';
export const phases={draft:'ร่างรายละเอียด',submitted:'ส่งตรวจแล้ว',returned:'ส่งคืนแก้ไข',approved:'อนุมัติยอดโอนแล้ว · แผนที่มีผล',certified:'รับรองแล้ว · แผนที่มีผล'};
export async function reviewRequest(rest,u,rev,action_key='read',s={},explanation_text=null){
 return rest('rpc/hp_detail_review','','POST',{u,rev,action_key,prior:s.seq??null,expected_pin:s.pin??null,
  allocation_version:s.version??null,explanation_text});
}
export function reviewPanel(root,s,rev,name,send){
 const box=document.createElement('section');
 box.dataset.detailPhase=s.phase;
 root.querySelector('h3').after(box);
 function add(node,tag,label){
  const el=document.createElement(tag);el.textContent=label;node.append(el);return el;
 }
 const summary=name+' · 2570 · รุ่น '+rev+' · ลดและเพิ่มฝั่งละ '+money(Number(s.moved))+' บาท · ผลต่าง 0.00 · วงเงินก่อนและหลัง '+money(Number(s.year_total));
 add(box,'p',summary);
 const history=add(box,'details','');
 add(history,'summary','ประวัติการตรวจ ('+(s.history?.length??0)+')');
 for(const h of s.history??[])add(history,'p','#'+h.seq+' · รุ่น '+h.rev+' · '+phases[h.phase]+' · '+new Date(h.time).toLocaleString('th-TH')+' '+(h.reason??''));
 if(s.reason)add(box,'p','เหตุผลล่าสุด '+s.reason);
 const warnings=s.warnings.map(x=>{
  const [id,type]=x.split(':');
  return id+' '+({missing:'ขาดแผนเดือน',above:'แผนเดือนเกินยอดหลังโอน',schedule:'ตารางแม่และลูกไม่ตรงกัน'}[type]??type);
 });
 if(warnings.length)add(box,'p','ตรวจ ต.ค.–พ.ย. · '+warnings.join(' / '));
 const msg=add(box,'p','');msg.role='status';
 const locked=['submitted','approved','certified'].includes(s.phase);
 if(locked){
  root.querySelectorAll('[data-transfer-proposal],[data-transfer-details] input,[data-transfer-details] select,[data-transfer-details] button,[data-save-proposal]').forEach(el=>el.disabled=true);
  root.querySelector('[data-save-proposal]').hidden=true;
 }
 let note;
 function action(key,label,required=false){
  const button=add(box,'button',label);button.type='button';button.dataset.detailAction=key;
  if(key==='submit'){
   const dirty=e=>{
    if(e.target.matches('[data-transfer-proposal]')||e.target.closest('[data-transfer-details]')){
     button.disabled=true;msg.textContent='บันทึกฉบับที่แก้แล้วก่อนส่งตรวจ';
    }
   };
   for(const type of ['input','change','click'])root.querySelectorAll('[data-transfer-proposal],[data-transfer-details]').forEach(el=>el.addEventListener(type,dirty,true));
  }
  button.onclick=async()=>{
   const reason=note?.value.trim()||null;
   if(required&&!reason){msg.textContent='กรุณาระบุเหตุผล';return}
   if(!confirm(summary+'\n'+label+'?'))return;
   box.querySelectorAll('button').forEach(b=>b.disabled=true);
   try{await send(key,reason)}catch{msg.textContent='ยังยืนยันผลไม่ได้ โปรดโหลดใหม่เพื่อตรวจรุ่น สิทธิ์ และยอดก่อนทำต่อ'}
  };
 }

 if(s.phase==='draft')action('submit','ยืนยันส่งตรวจ');
 if(s.phase==='returned')msg.textContent='แก้ไขและบันทึกรุ่นใหม่ก่อนส่งอีกครั้ง';
 if(s.phase==='submitted'&&s.can_review){
  note=add(box,'textarea','');note.placeholder='เหตุผลการอนุมัติหรือส่งคืน';note.maxLength=1000;
  action('return','ส่งคืนแก้ไข',true);action('approve','อนุมัติยอดโอน',warnings.length>0);
 }
 if(s.phase==='approved'){
  msg.textContent=s.complete?'จัดสรรครบ · ตรวจแบบพิมพ์ก่อนรับรอง':'รอกรอกสองแหล่งเงินและ 12 เดือนให้ครบ';
  if(s.complete&&s.original_approver&&s.can_review)action('certify','รับรองการจัดสรรเต็มปี');
 }
}
