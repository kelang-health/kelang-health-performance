// Funding source per plan group, shown on the draft print form only. Permission is enforced by the database.
import {cents,money} from '../staff/spending/core.js';

const read=value=>{try{return cents(value)}catch{return null}};
export function latestFunding(rows){
 const latest=new Map();
 for(const r of rows??[])if(!latest.has(String(r.group_id))||latest.get(String(r.group_id)).revision<r.revision)latest.set(String(r.group_id),r);
 return latest;
}
// Fills only unknown sources, and only while the saved split still equals the group's amount (satang).
export function applyFunding(groups,saved){
 return groups.map(g=>{
  const row=saved.get(String(g.group));
  if(!row||g.year==null||g.sources.every(n=>n!=null))return g;
  const pair=[read(row.local_amount),read(row.fund_amount)];
  return pair[0]!=null&&pair[1]!=null&&pair[0]+pair[1]===g.year?{...g,sources:pair}:g;
 });
}
export function mountFunding(host,rest,{code,escape,canEdit,groups,saved}){
 const panel=host.ownerDocument.createElement('details');
 panel.dataset.transferFunding='';
 host.append(panel);
 // Funding entry must not count as editing the transfer draft.
 for(const type of ['input','change','click'])panel.addEventListener(type,e=>e.stopPropagation());
 let message='';
 const baht=n=>n==null?'':(n/100).toFixed(2);
 function draw(){
  const rows=(groups()??[]).filter(g=>g.year>0);
  panel.innerHTML='<summary>แหล่งงบประมาณรายหมวด (ใช้ในแบบพิมพ์ร่าง)</summary><p>ยอด อปท. รวมเงินบำรุงต้องเท่ากับวงเงินหมวดหลังปรับ จึงจะแสดงในแบบพิมพ์</p>'+
   '<table><thead><tr><th>หมวด</th><th>วงเงินหลังปรับ</th><th>อปท.</th><th>เงินบำรุง</th><th>ผล</th></tr></thead><tbody>'+
   rows.map(g=>{
    const row=saved.get(String(g.group)),a=row?read(row.local_amount):null,b=row?read(row.fund_amount):null;
    const input=(value,label)=>'<input inputmode="decimal" aria-label="'+label+' หมวด '+escape(g.group)+'" value="'+baht(value)+'"'+(canEdit?'':' readonly')+' style="width:9rem">';
    return '<tr data-group-funding="'+escape(g.group)+'"><th scope="row">'+escape(g.group+' '+g.label)+'</th><td>'+money(g.year/100)+'</td><td>'+input(a,'อปท.')+'</td><td>'+input(b,'เงินบำรุง')+'</td><td>'+
     (!row?'ยังไม่บันทึก':a+b===g.year?'ตรงวงเงิน':'⚠ ไม่ตรงวงเงิน')+(canEdit?' <button type="button" data-save-funding>บันทึก</button>':'')+'</td></tr>';
   }).join('')+'</tbody></table><p role="status">'+escape(message)+'</p>';
 }
 panel.addEventListener('toggle',()=>{if(panel.open)draw();});
 panel.addEventListener('click',async e=>{
  const button=e.target.closest('[data-save-funding]');if(!button||!canEdit)return;
  const tr=button.closest('[data-group-funding]'),id=tr.dataset.groupFunding;
  const [a,b]=[...tr.querySelectorAll('input')].map(x=>x.value.trim()===''?null:read(x.value.trim()));
  const year=(groups()??[]).find(g=>String(g.group)===id)?.year;
  const status=panel.querySelector('[role=status]');
  if(a==null||b==null||a+b!==year){status.textContent='หมวด '+id+': กรอกทั้งสองช่อง และผลรวมต้องเท่ากับวงเงินหมวด';return;}
  button.disabled=true;
  const row={facility_code:code,fiscal_year:2570,group_id:id,revision:(saved.get(id)?.revision??0)+1,local_amount:baht(a),fund_amount:baht(b)};
  try{
   await rest('hp_transfer_group_funding','','POST',row);
   saved.set(id,row);message='บันทึกแหล่งงบหมวด '+id+' แล้ว';draw();
  }catch{button.disabled=false;status.textContent='ยังบันทึกไม่ได้ กรุณาตรวจสิทธิ์หรือโหลดใหม่ (ตัวเลขที่พิมพ์ยังอยู่)';}
 });
 draw();
}
