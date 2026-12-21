import {inputRows,cents,money,canManage} from '../staff/spending/core.js';

export async function mountTransfers(root,rest,permissions,user,escape){
 if(!root||!user||!canManage(permissions,'06116'))return;
 root.textContent='กำลังตรวจสอบแผนอนุมัติ';
 try{
  const query='facility_code=eq.06116&fiscal_year=eq.2570';
  const [[base],history]=await Promise.all([
   rest('hp_transfer_base',query),
   rest('hp_transfer_events',query+'&select=revision,status,changes,created_at,actor&order=revision.desc')
  ]);
  const source='<p>หมวด 8 · r58 เจ้าของงานยืนยันยอดเดิม 0 บาท (ต้นทางไม่ระบุ · รุ่น 3)</p>';
  const rows=inputRows({payload:base.plan}), last=history[0];
  const required=v=>{const n=cents(v);if(n===null)throw Error();return n};
  if(rows.length&&(rows.some(r=>cents(r.annual)===null||cents(base.protected_amounts[r.id])===null)||!(Date.parse(base.verified_until)>Date.now()))){
   root.innerHTML='<h3>แผนปี 2570 ที่อนุมัติเดิม · อ่านอย่างเดียว</h3>'+source+
    '<p>ยอดต่อรายการหรือยอดพร้อมโยกยังไม่ครบหรือหมดอายุ จึงปิดการโอน</p>'+
    '<div style="overflow:auto"><table><thead><tr><th>รายการ</th><th>แผนปี 2570 ที่อนุมัติเดิม</th><th>โอนลด</th><th>โอนเพิ่ม</th><th>หลังปรับ</th></tr></thead><tbody>'+
    rows.map(r=>'<tr><th>'+escape(r.id)+' '+escape(r.label)+'</th><td>'+(cents(r.annual)===null?'ไม่ระบุ':money(r.annual))+'</td><td>—</td><td>—</td><td>—</td></tr>').join('')+
    '</tbody><tfoot><tr><th>รวมตามแผนอนุมัติ</th><td>'+money(base.plan.annual)+'</td><td>—</td><td>—</td><td>—</td></tr></tfoot></table></div>';
   return;
  }
  const total=rows.reduce((a,r)=>a+required(r.annual),0);
  if(!rows.length||total!==required(base.plan.annual)||!(Date.parse(base.verified_until)>Date.now()))throw Error();
  const fmt=n=>money(n/100);
  const labels={draft:'ร่าง',submitted:'รออนุมัติ',approved:'อนุมัติแล้ว'};
  function draw(event){
   const locked=event!==last||event?.status==='approved';
   const approve=event?.status==='submitted'&&permissions.some(p=>p.role==='ADMIN')&&event.actor!==user;
   root.innerHTML='<h3>ปรับแผน 06116 · '+(labels[event?.status]||'ร่างใหม่')+'</h3>'+source+
    '<label>ประวัติ <select>'+history.map((h,i)=>'<option value="'+i+'" '+(event===h?'selected':'')+'>#'+h.revision+' '+labels[h.status]+' '+escape(h.created_at)+'</option>').join('')+'</select></label>'+
    '<div style="overflow:auto"><table><thead><tr><th>รายการ</th><th>แผนปี 2570 ที่อนุมัติเดิม</th><th>โอนลด</th><th>โอนเพิ่ม</th><th>หลังปรับ</th></tr></thead><tbody>'+
    rows.map(r=>'<tr><th>'+escape(r.label)+'<br><small>พร้อมโยก '+fmt(required(r.annual)-required(base.protected_amounts[r.id]))+'</small></th><td>'+fmt(required(r.annual))+'</td>'+
     ['โอนลด','โอนเพิ่ม'].map((title,j)=>'<td><input style="width:8rem" inputmode="decimal" aria-label="'+title+' '+escape(r.label)+'" value="'+escape(String(event?event.changes[r.id][j]:0))+'" '+(locked||(j===0&&required(r.annual)===0)?'disabled':'')+'></td>').join('')+'<td></td></tr>').join('')+
    '</tbody><tfoot><tr><th>รวม</th><td>'+fmt(total)+'</td><td></td><td></td><td></td></tr></tfoot></table></div><p role="status"></p>'+
    (locked?'':'<button data-save="draft">บันทึกร่าง</button> <button data-save="submitted">ส่งอนุมัติ</button> '+(approve?'<button data-save="approved">ยืนยันอนุมัติ</button>':''))+'<p role="alert"></p>';
   root.querySelector('select').onchange=e=>draw(history[e.target.value]);
   const buttons=root.querySelectorAll('[data-save]');
   let busy=false;
   function update(){
    let out=0,inc=0,valid=true,unchanged=true;
    const changes={};
    root.querySelectorAll('tbody tr').forEach((tr,i)=>{
     const r=rows[i],cell=tr.cells[4];
     try{
      const pair=Array.from(tr.querySelectorAll('input'),x=>x.value);
      const [a,b]=pair.map(required), n=required(r.annual);
      if(a>n-required(base.protected_amounts[r.id]))throw Error();
      changes[r.id]=pair;
      if(event&&pair.some((x,j)=>x!==event.changes[r.id][j]))unchanged=false;
      out+=a;inc+=b;cell.textContent=fmt(n-a+b);
     }catch{valid=false;cell.textContent='ตรวจยอดโอน'}
    });
    [out,inc,total-out+inc].forEach((v,i)=>root.querySelector('tfoot tr').cells[i+2].textContent=valid?fmt(v):'—');
    root.querySelector('[role=status]').textContent=valid?'ส่วนต่างสุทธิ '+fmt(inc-out)+' บาท'+(inc!==out?' · ยอดไม่สมดุล':''):'กรอกยอดให้ครบ ไม่ติดลบ และไม่เกินยอดพร้อมโยก';
    for(const b of buttons)b.disabled=busy||!valid||(b.dataset.save!=='draft'&&(out!==inc||!out))||(b.dataset.save==='approved'&&!unchanged);
    return changes;
   }
   root.oninput=update;update();
   for(const button of buttons)button.onclick=async()=>{
    const changes=update();if(button.disabled)return;
    busy=true;update();root.querySelector('select').disabled=true;
    try{
     await rest('hp_transfer_events','','POST',{facility_code:'06116',fiscal_year:2570,revision:(last?.revision??0)+1,status:button.dataset.save,changes});
     await mountTransfers(root,rest,permissions,user,escape);
    }catch{root.querySelector('[role=alert]').textContent='ยังยืนยันการบันทึกไม่ได้ กรุณาโหลดใหม่เพื่อตรวจประวัติและยอดพร้อมโยก'}
   };
  }
  draw(last);
 }catch{root.textContent='ยังตรวจสอบฐานอนุมัติและยอดพร้อมโยกไม่ได้ จึงปิดการปรับแผน'}
}
