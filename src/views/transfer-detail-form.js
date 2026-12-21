export function mountTransferDetails(host,plan,initial,escape,onChange){
 const groups=plan.groups.map(g=>[String(g.id),String(g.label??g.name??('หมวด '+g.id))]);
 const lines=plan.groups.flatMap(g=>g.rows.filter(r=>r.input).map(r=>[String(r.id),r.label]));
 const html=(g)=>escape(String(g??''));
 const field=(name,label,value='',numeric=false)=>'<label>'+html(label)+' <input data-draft-'+name+' aria-label="'+html(label)+'" value="'+html(value)+'" '+(numeric?'inputmode="decimal" style="width:8rem"':'maxlength="120"')+'></label>';
 const select=(name,label,options,value)=>'<label>'+html(label)+' <select aria-label="'+html(label)+'" data-draft-'+name+'><option value="">เลือก</option>'+options.map(([k,v])=>'<option value="'+html(k)+'" '+(k===value?'selected':'')+'>'+html(v)+'</option>').join('')+'</select></label>';
 const btn=(action,label)=>'<button type="button" data-draft-action="'+action+'">'+html(label)+'</button>';
 const headingsFor=id=>{const rows=plan.groups.find(g=>String(g.id)===id)?.rows??[];return rows.filter((r,i)=>r.input===false&&rows[i+1]?.input).map(r=>[String(r.id),r.label]);};
 const itemRow=x=>'<fieldset data-draft-new-row data-id="'+html(x.id)+'"><legend>รายการตั้งใหม่</legend>'+select('group','หมวดที่จะตั้ง',groups,x.group)+select('heading','หัวหมวดย่อยรับเงินเพื่อจัดสรร (ตัวเลือก)',headingsFor(x.group),x.heading)+field('label','ชื่อรายการ',x.label)+field('amount','ยอดโอนเพิ่มเข้ารายการนี้',x.amount,true)+btn('remove','ลบรายการตั้งใหม่')+'</fieldset>';
 const internalItem=x=>'<div data-draft-internal-item>'+field('label','ชื่อรายการปลายทาง',x.label)+field('amount','ยอดจัดสรร',x.amount,true)+btn('remove','ลบปลายทาง')+'</div>';
 const internal=(x,targets)=>'<fieldset data-draft-internal><legend>จัดสรรภายในรายการเดิม</legend>'+select('line','รายการหรือหัวหมวดที่รับโอนเพิ่ม',targets,x.line)+select('source','แหล่งยอดเดิมที่จะจัดสรร (ถ้าต่างจากรายการรับโอน)',lines,x.source)+field('origin','ชื่อรายการเดิมที่จะจัดสรร',x.origin)+field('original','ยอดเดิมที่จะจัดสรร',x.original,true)+'<div data-draft-internal-items>'+((x.items??[]).map(internalItem).join(''))+'</div>'+btn('add-target','เพิ่มปลายทางภายใน')+btn('remove','ลบชุดจัดสรร')+'</fieldset>';
 const edge=(x,options)=>'<fieldset data-draft-edge><legend>รายละเอียดคู่โอน</legend>'+select('from','โอนลดจาก',lines,x.from)+select('to','โอนเพิ่มไป',options,x.to)+field('amount','ยอดที่จับคู่',x.amount,true)+btn('remove','ลบคู่โอน')+'</fieldset>';
 const entries=initial?.new_items??[], options=()=>[...lines,...[...host.querySelectorAll('[data-draft-new-row]')].map(r=>[r.dataset.id,r.querySelector('[data-draft-label]').value||'รายการตั้งใหม่'])];
 const allocOptions=()=>[...lines,...[...host.querySelectorAll('[data-draft-new-row]')].filter(r=>r.querySelector('[data-draft-heading]').value).map(r=>[r.dataset.id,r.querySelector('[data-draft-label]').value||'หัวหมวดย่อยรับเงิน'])];
 let nextId=Math.max(0,...entries.map(x=>Number(x.id.slice(1))||0));
 host.innerHTML='<div class="transfer-detail-block"><h4>ตั้งรายการใหม่ (นับยอดโอนเพิ่มหนึ่งครั้ง)</h4><div data-draft-new>'+entries.map(itemRow).join('')+'</div>'+btn('add-new','เพิ่มรายการตั้งใหม่')+'</div>'+
  '<div class="transfer-detail-block"><h4>จัดสรรภายในหมวด/รายการ (ไม่นับเป็นยอดโอนซ้ำ)</h4><p>ยอดจัดสรรต้องเท่ากับยอดเดิมที่เลือกใช้ + ยอดโอนเพิ่มจากตารางด้านบน ห้ามกรอกยอดโอนเพิ่มซ้ำที่นี่</p><div data-draft-alloc>'+''+'</div>'+btn('add-internal','เพิ่มชุดจัดสรรภายใน')+'</div>'+
  '<div class="transfer-detail-block"><h4>จับคู่แหล่งเงินและปลายทาง (ไม่บวกซ้ำ)</h4><div data-draft-edges></div>'+btn('add-edge','เพิ่มคู่โอน')+'</div><div><h4>สรุปยอดโอนตามหมวด</h4><div data-draft-group-summary></div><p data-draft-tallies aria-live="polite"></p></div>';
 host.querySelector('[data-draft-alloc]').innerHTML=(initial?.allocations??[]).map(x=>internal(x,allocOptions())).join('');
 host.querySelector('[data-draft-edges]').innerHTML=(initial?.edges??[]).map(e=>edge(e,options())).join('');
 const val=(node,id)=>node.querySelector('[data-draft-'+id+']').value.trim();
 function read(){
  return {
   new_items:[...host.querySelectorAll('[data-draft-new-row]')].map(r=>({id:r.dataset.id,group:val(r,'group'),heading:val(r,'heading'),label:val(r,'label'),amount:val(r,'amount')})),
   allocations:[...host.querySelectorAll('[data-draft-internal]')].map(r=>({line:val(r,'line'),source:val(r,'source'),origin:val(r,'origin'),original:val(r,'original'),items:[...r.querySelectorAll('[data-draft-internal-item]')].map(t=>({label:val(t,'label'),amount:val(t,'amount')}))})),
   edges:[...host.querySelectorAll('[data-draft-edge]')].map(r=>({from:val(r,'from'),to:val(r,'to'),amount:val(r,'amount')}))
  };
 }
 function refreshTargets(){
  for(const box of host.querySelectorAll('[data-draft-to],[data-draft-line]')){
   const value=box.value;
   const items=box.matches('[data-draft-to]')?options():allocOptions();
   box.innerHTML='<option value="">เลือก</option>'+items.map(([k,v])=>'<option value="'+html(k)+'">'+html(v)+'</option>').join('');
   box.value=value;
  }
 }
 host.addEventListener('input',event=>{
  if(event.target.matches('[data-draft-group]')){
   const heading=event.target.closest('[data-draft-new-row]').querySelector('[data-draft-heading]');
   heading.innerHTML='<option value="">ไม่ใช้หัวหมวด</option>'+headingsFor(event.target.value).map(([k,v])=>'<option value="'+html(k)+'">'+html(v)+'</option>').join('');
  }
  if(event.target.matches('[data-draft-new-row] input,[data-draft-new-row] select'))refreshTargets();
 });
 host.onclick=event=>{
  const button=event.target.closest('[data-draft-action]');if(!button)return;
  switch(button.dataset.draftAction){
   case 'add-new': host.querySelector('[data-draft-new]').insertAdjacentHTML('beforeend',itemRow({id:'n'+(++nextId)}));refreshTargets();break;
   case 'add-internal': host.querySelector('[data-draft-alloc]').insertAdjacentHTML('beforeend',internal({items:[{}]},allocOptions()));break;
   case 'add-edge': host.querySelector('[data-draft-edges]').insertAdjacentHTML('beforeend',edge({},options()));break;
   case 'add-target': button.closest('[data-draft-internal]').querySelector('[data-draft-internal-items]').insertAdjacentHTML('beforeend',internalItem({}));break;
   case 'remove': button.closest('[data-draft-internal-item],fieldset').remove();refreshTargets();break;
  }
  onChange();
 };
 return {read};
}
