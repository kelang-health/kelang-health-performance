// Editable reason per transfer line. Permission and locking are enforced by the database.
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
  panel.innerHTML=head+lines.map(({id,label})=>{
   const last=saved.get(id),value=typed.get(id)??last?.reason??'';
   return '<fieldset data-line="'+escape(id)+'"><legend>'+escape(id+' '+label)+'</legend>'+
    '<textarea rows="2" maxlength="1000" style="width:100%;box-sizing:border-box" aria-label="เหตุผล '+escape(label)+'"'+(canEdit?'':' readonly')+'>'+escape(value)+'</textarea>'+
    (last&&last.item_label!==label?'<p>⚠ เหตุผลนี้บันทึกไว้กับชื่อรายการ: '+escape(last.item_label)+'</p>':'')+
    (last?'<small>รุ่น '+escape(String(last.revision))+' · '+escape(new Date(last.created_at).toLocaleString('th-TH'))+'</small> ':'<small>ยังไม่บันทึก</small> ')+
    (canEdit?'<button type="button" data-save-reason>บันทึกเหตุผล</button>':'')+'</fieldset>';
  }).join('')+'<p role="status">'+escape(message)+'</p>';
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
