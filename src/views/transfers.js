import {inputRows,cents,money,canManage,canView} from '../staff/spending/core.js';

export async function mountTransfers(root,rest,permissions,user,escape,code,name){
 if(!root||!user||!canView(permissions,code))return;
 root.textContent='กำลังตรวจสอบแผนอนุมัติ';
 try{
  const query='facility_code=eq.'+encodeURIComponent(code)+'&fiscal_year=eq.2570';
  const [[base],history]=await Promise.all([
   rest('hp_transfer_base',query),
   rest('hp_transfer_events',query+'&select=revision,status,changes,created_at,actor,reason&order=revision.desc')
  ]);
  const title=code+' '+name+' · ปี 2570';
  const source='<p style="overflow-wrap:anywhere">'+escape(title)+' · '+escape(base.evidence)+'</p>';
  const editable=canManage(permissions,code);
  const issues=[];
  const rows=inputRows({payload:base.plan}), last=history[0];
  const required=v=>{const n=cents(v);if(n===null)throw Error();return n};
  for(const group of base.plan.groups){
   const lines=group.rows.filter(r=>r.input);
   const missing=lines.filter(r=>cents(r.annual)===null);
   if(missing.length)issues.push('ขาดยอด '+missing.map(r=>r.id).join(', '));
   else if(!lines.length||lines.reduce((s,r)=>s+required(r.annual),0)!==cents(group.annual))
    issues.push('ยอดย่อยหมวด '+group.id+' ไม่ตรงกับยอดหมวด');
  }
  if(!issues.length&&rows.reduce((s,r)=>s+required(r.annual),0)!==cents(base.plan.annual))issues.push('ยอดรวมไม่ตรงกับแผน');
  const invalidPlan=issues.length>0;
  if(rows.some(r=>cents(base.protected_amounts[r.id])===null)||!(Date.parse(base.verified_until)>Date.now()))issues.push('ยอดเบิกและผูกพันยังไม่ครบหรือหมดอายุ');
  if(invalidPlan||issues.length&&!last){
   root.innerHTML='<h3>แผนปี 2570 ที่อนุมัติเดิม · อ่านอย่างเดียว</h3>'+source+
    '<p>รอตรวจข้อมูล · '+escape(issues.join(' · '))+'</p>'+
    '<div style="overflow:auto"><table><thead><tr><th>รายการ</th><th>แผนปี 2570 ที่อนุมัติเดิม</th><th>โอนลด</th><th>โอนเพิ่ม</th><th>หลังปรับ</th></tr></thead><tbody>'+
    rows.map(r=>'<tr><th>'+escape(r.id)+' '+escape(r.label)+'</th><td>'+(cents(r.annual)===null?'ไม่ระบุ':money(r.annual))+'</td><td>—</td><td>—</td><td>—</td></tr>').join('')+
    '</tbody><tfoot><tr><th>รวมตามแผนอนุมัติ</th><td>'+money(base.plan.annual)+'</td><td>—</td><td>—</td><td>—</td></tr></tfoot></table></div>';
   return;
  }
  const total=rows.reduce((a,r)=>a+required(r.annual),0);
  if(!rows.length||total!==required(base.plan.annual))throw Error();
  const fmt=n=>money(n/100);
  const labels={draft:'ร่าง',submitted:'ยืนยันส่งตรวจแล้ว · รออนุมัติ',returned:'ส่งคืนแก้ไข',approved:'อนุมัติแล้ว'};
  function draw(event){
   const locked=issues.length>0||!editable||event!==last||['submitted','approved'].includes(event?.status);
   const approve=event===last&&event?.status==='submitted'&&permissions.some(p=>p.role==='ADMIN')&&!history.some(h=>['draft','submitted'].includes(h.status)&&h.actor===user);
   root.innerHTML='<h3>ปรับแผน '+escape(code)+' · '+(labels[event?.status]||'ร่างใหม่')+'</h3>'+source+
    (issues.length?'<p>รอตรวจข้อมูล · '+escape(issues.join(' · '))+'</p>':'')+
    (event?'<p style="overflow-wrap:anywhere">ผู้บันทึก '+escape(event.actor)+' · '+escape(event.created_at)+' '+escape(event.reason||'')+'</p>':'')+
    '<label>ประวัติ <select>'+history.map((h,i)=>'<option value="'+i+'" '+(event===h?'selected':'')+'>#'+h.revision+' '+labels[h.status]+' '+escape(h.created_at)+'</option>').join('')+'</select></label>'+
    '<div style="overflow:auto"><table><thead><tr><th>รายการ</th><th>แผนปี 2570 ที่อนุมัติเดิม</th><th>โอนลด</th><th>โอนเพิ่ม</th><th>หลังปรับ</th></tr></thead><tbody>'+
    rows.map(r=>'<tr><th>'+escape(r.label)+'<br><small>พร้อมโยก '+(issues.length?'—':fmt(required(r.annual)-required(base.protected_amounts[r.id])))+'</small></th><td>'+fmt(required(r.annual))+'</td>'+
     ['โอนลด','โอนเพิ่ม'].map((title,j)=>'<td><input style="width:8rem" inputmode="decimal" aria-label="'+title+' '+escape(r.label)+'" value="'+escape(String(event?event.changes[r.id][j]:0))+'" '+(locked||(j===0&&required(r.annual)===0)?'disabled':'')+'></td>').join('')+'<td></td></tr>').join('')+
    '</tbody><tfoot><tr><th>รวม</th><td>'+fmt(total)+'</td><td></td><td></td><td></td></tr></tfoot></table></div><p role="status"></p>'+
    (locked?'':'<button data-save="draft">บันทึกร่าง</button> <button data-save="submitted">ยืนยันส่งตรวจ</button>')+
    (approve&&!issues.length?'<button data-save="approved">ยืนยันอนุมัติ</button> ':'')+(approve?'<button data-save="returned">ส่งคืนแก้ไข</button>':'')+'<p role="alert"></p>';
   root.querySelector('select').onchange=e=>draw(history[e.target.value]);
   const buttons=root.querySelectorAll('[data-save]');
   let busy=false,summary='';
   function update(){
    let out=0,inc=0,valid=true,unchanged=true;
    const changes={};
    root.querySelectorAll('tbody tr').forEach((tr,i)=>{
     const r=rows[i],cell=tr.cells[4];
     try{
      const pair=Array.from(tr.querySelectorAll('input'),x=>x.value);
      const [a,b]=pair.map(required), n=required(r.annual);
      if(!issues.length&&a>n-required(base.protected_amounts[r.id]))throw Error();
      changes[r.id]=pair;
      if(event&&pair.some((x,j)=>x!==event.changes[r.id][j]))unchanged=false;
      out+=a;inc+=b;cell.textContent=fmt(n-a+b);
     }catch{valid=false;cell.textContent='ตรวจยอดโอน'}
    });
    [out,inc,total-out+inc].forEach((v,i)=>root.querySelector('tfoot tr').cells[i+2].textContent=valid?fmt(v):'—');
    root.querySelector('[role=status]').textContent=valid?'ส่วนต่างสุทธิ '+fmt(inc-out)+' บาท'+(inc!==out?' · ยอดไม่สมดุล':''):'กรอกยอดให้ครบ ไม่ติดลบ และไม่เกินยอดพร้อมโยก';
    summary=[title,'โอนลด '+fmt(out)+' บาท','โอนเพิ่ม '+fmt(inc)+' บาท','วงเงินเดิม '+fmt(total)+' บาท','หลังปรับ '+fmt(total-out+inc)+' บาท','ผลต่าง '+fmt(inc-out)+' บาท'].join('\n');
    for(const b of buttons)b.disabled=busy||b.dataset.save!=='returned'&&(!valid||(b.dataset.save!=='draft'&&(out!==inc||!out))||(b.dataset.save==='approved'&&!unchanged));
    return changes;
   }
   root.oninput=update;update();
   for(const button of buttons)button.onclick=async()=>{
    const changes=update();if(button.disabled)return;
    const status=button.dataset.save;
    if(status==='submitted'&&!window.confirm(summary+'\nยืนยันส่งตรวจและล็อกร่างนี้หรือไม่'))return;
    const reason=status==='returned'?window.prompt('ระบุเหตุผลที่ส่งคืนแก้ไข')?.trim():null;
    if(status==='returned'&&!reason)return;
    busy=true;update();
    for(const input of root.querySelectorAll('input'))input.disabled=true;
    root.querySelector('select').disabled=true;
    try{
     await rest('hp_transfer_events','','POST',{facility_code:code,reason,fiscal_year:2570,revision:(last?.revision??0)+1,status,changes:['approved','returned'].includes(status)?last.changes:changes});
     await mountTransfers(root,rest,permissions,user,escape,code,name);
    }catch{root.querySelector('[role=alert]').textContent='ยังยืนยันการบันทึกไม่ได้ กรุณาโหลดใหม่เพื่อตรวจประวัติและยอดพร้อมโยก'}
   };
  }
  draw(last);
 }catch{root.textContent='ยังตรวจสอบฐานอนุมัติและยอดพร้อมโยกไม่ได้ จึงปิดการปรับแผน'}
}
