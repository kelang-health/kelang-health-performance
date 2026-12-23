// Editable wording of a plan line. The approved baseline is never changed: the newest
// label is shown on top of it. Permission and locking are enforced by the database.
export function applyLabels(plan,saved){
 const latest=new Map();
 for(const r of saved??[])if(!latest.has(r.line_id)||latest.get(r.line_id).revision<r.revision)latest.set(r.line_id,r);
 const lines=[];
 for(const group of plan?.groups??[])for(const row of group.rows??[]){
  if(!row.id||!row.label)continue;
  const last=latest.get(row.id);
  lines.push({id:row.id,original:row.label,label:last?.label??row.label,revision:last?.revision??0});
  if(last)row.label=last.label;
 }
 return lines;
}
export function mountLabels(host,rest,{code,escape,lines,ready,canEdit,reload}){
 if(!canEdit||!lines.length)return;
 const panel=host.ownerDocument.createElement('details');
 panel.dataset.transferLabels='';
 host.append(panel);
 // Editing wording must not count as editing the transfer draft.
 for(const type of ['input','change','click'])panel.addEventListener(type,e=>e.stopPropagation());
 let selected=lines[0].id,message='',saved=false;
 const line=()=>lines.find(l=>l.id===selected);
 function draw(){
  const head='<summary>แก้ไขข้อความรายการ (เช่น ฉบับเกณฑ์ราคา)</summary>';
  if(!ready){panel.innerHTML=head+'<p role="status">ยังไม่เปิดใช้การแก้ไขข้อความรายการ</p>';return;}
  const l=line();
  panel.innerHTML=head+'<label>รายการ <select style="max-width:100%">'+lines.map(x=>'<option value="'+escape(x.id)+'"'+(x.id===selected?' selected':'')+'>'+escape(x.id+' '+x.label.slice(0,80))+'</option>').join('')+'</select></label>'+
   '<textarea rows="3" maxlength="500" aria-label="ข้อความรายการ" style="width:100%;box-sizing:border-box">'+escape(l.label)+'</textarea>'+
   (l.label!==l.original?'<p>ข้อความในแผนต้นฉบับ: '+escape(l.original)+'</p>':'')+
   '<button type="button" data-save-label>บันทึกข้อความ</button> '+
   (saved?'<button type="button" data-reload-labels>โหลดหน้าใหม่ (ตัวเลขที่ยังไม่บันทึกร่างจะหาย)</button>':'')+
   '<p role="status">'+escape(message)+'</p>';
 }
 panel.addEventListener('change',e=>{if(e.target.matches('select')){selected=e.target.value;message='';draw();}});
 panel.addEventListener('click',async e=>{
  if(e.target.closest('[data-reload-labels]')){reload();return;}
  const button=e.target.closest('[data-save-label]');if(!button)return;
  const l=line(),text=panel.querySelector('textarea').value.trim();
  if(!text){message='กรุณากรอกข้อความ';draw();return;}
  if(text===l.label)return;
  button.disabled=true;
  try{
   await rest('hp_transfer_item_labels','','POST',{facility_code:code,fiscal_year:2570,line_id:l.id,revision:l.revision+1,label:text});
   l.label=text;l.revision+=1;saved=true;message='บันทึกข้อความ '+l.id+' แล้ว';
  }catch{message='ยังบันทึกไม่ได้ กรุณาตรวจสิทธิ์ สถานะแผน หรือโหลดใหม่';}
  draw();
 });
 draw();
}
