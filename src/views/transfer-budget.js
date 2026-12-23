import {cents,money,fiscalOrder,monthLabels,inputRows} from '../staff/spending/core.js';

import {groupMonths} from './transfer-plan-form.js?v=1.170';

const fmt=n=>n==null?'—':money(n/100);
const sum=values=>values.length&&values.every(Number.isSafeInteger)?values.reduce((s,v)=>s+v,0):null;
const read=value=>{try{return cents(value)}catch{return null}};
const label=i=>monthLabels[i]+' '+(i<3?2569:2570);
export const headers=['รายการ','อนุมัติเดิม (A)','ใช้จ่ายสะสม (S)','เหลือก่อนปรับ (A−S)','โอนลด (D)','โอนเพิ่ม (I)','เหลือหลังปรับ (A−S−D+I)','วงเงินปีหลังปรับ (A−D+I)'];
export function balances(a,s,d,i){
 const before=a==null||s==null?null:a-s;
 const year=[a,d,i].every(Number.isSafeInteger)?a-d+i:null;
 return [a,s,before,d,i,year==null||s==null?null:year-s,year];
}
export function spending(record,reports){
 const [id,rev]=record.evidence.split(' rev ');
 const raw=inputRows({payload:record.plan}).map(r=>r.id);
 const byMonth=new Map(),duplicates=new Set();
 for(const r of reports??[]){
  if(r.facility_code!==record.facility_code||r.fiscal_year!==2570||r.status!=='confirmed'||!r.confirmed_at||!fiscalOrder.includes(r.period))continue;
  if(byMonth.has(r.period))duplicates.add(r.period);
  const a=r.amounts;
  byMonth.set(r.period,r.plan_id===id&&String(r.plan_revision)===rev?.split(' ')[0]&&a&&
   Object.keys(a).every(k=>raw.includes(k))?a:null);
 }
 const end=Math.max(-1,...Array.from(byMonth.keys(),p=>fiscalOrder.indexOf(p)));
 const periods=fiscalOrder.slice(0,end+1);
 const series=ids=>periods.map(p=>duplicates.has(p)?null:sum(ids.map(k=>read(byMonth.get(p)?.[k]))));
 const complete=raw.filter(k=>sum(series([k]))!==null).length;
 const cutoff=end<0?(reports?'ไม่มีรายงานยืนยัน':'โหลดรายงานไม่ได้'):'ใช้จ่ายสะสมถึง '+label(end);
 return {series,cutoff,complete,count:raw.length,periods};
}
export async function fetchSpending(rest,query,record){
 try{
  const data=await rest('hp_spending_reports',query+'&period=gte.1&period=lte.12&status=eq.confirmed&select=facility_code,fiscal_year,period,status,confirmed_at,plan_id:payload->>plan_id,plan_revision:payload->>plan_revision,amounts:payload->amounts&limit=12');
  return spending(record,data);
 }catch{return spending(record,null)}
}

// Some units budget a parent line while spending is reported on its child lines.
function childRows(record,projected){
 const mapping={'06117':{r44:[45,48]},'06118':{r79:[80,85],r86:[87,89]},'06122':{r51:[52,57]}};
 const children=new Map();
 for(const [id,[a,b]] of Object.entries(mapping[record.facility_code]??{})){
  if(inputRows({payload:projected}).some(r=>r.id===id))children.set(id,Array.from({length:b-a+1},(_,i)=>'r'+(i+a)));
 }
 return children;
}
// Confirmed spending to date for one plan line, in satang; null when it cannot be verified.
export function paidToDate(record,projected,spent){
 const children=childRows(record,projected);
 return id=>sum(spent.series(children.get(id)??[id]));
}

export function layout(root,record,projected,rows,spent,escape,advanced){
 const table=root.querySelector('.transfer-money-table'),wrap=table.parentElement;
 const groups=[...record.plan.groups].sort((a,b)=>Number(a.id)-Number(b.id)),byId=new Map(),children=childRows(record,projected);
 const raw=g=>g.rows.filter(r=>r.input).map(r=>r.id);
 for(const g of groups)for(const r of g.rows)byId.set(r.id,g);
 const heads='<tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr>';
 const bar=document.createElement('div');
 bar.className='budget-navigation';
 bar.innerHTML='<div class="budget-switch"><button type="button" aria-pressed="false">แผนหลัก · '+groups.length+' หมวด</button><button type="button" aria-pressed="true">แผนย่อย / รายละเอียด</button></div>'+
  '<p data-cutoff>'+spent.cutoff+' · รายการเดิมครบ '+spent.complete+'/'+spent.count+' · ขาด '+(spent.count-spent.complete)+' · บาท</p>'+
  '<label>เลือกหมวด <select><option value="">ทั้งหมด</option>'+groups.map(g=>'<option value="'+escape(g.id)+'">'+escape(g.id+' '+(g.label??''))+'</option>').join('')+'</select></label>'+
  '<small>เลื่อนตารางแนวนอน · กดยอดสะสมเพื่อดูรายเดือน · — ไม่มีข้อมูลยืนยัน · ยอดติดลบแสดงเป็นคำเตือน</small>';
 wrap.before(bar);
 const main=document.createElement('div');
 main.className='transfer-table-scroll';main.hidden=true;
 main.innerHTML='<table class="transfer-money-table" data-main><thead>'+heads+'</thead><tbody></tbody><tfoot></tfoot></table>';
 wrap.after(main);
 const [overview,detail]=bar.querySelectorAll('button'),filter=bar.querySelector('select');
 const mainTable=main.firstChild;
 const baseRows=[...table.tBodies[0].rows];

 const warning=document.createElement('p');warning.className='budget-warning';bar.after(warning);
 const amount=(n,series)=>series?.length?'<details><summary>'+fmt(n)+'</summary>'+series.map((v,i)=>'<div>'+label(i)+'<br>'+fmt(v)+'</div>').join('')+'</details>':fmt(n);
 function paint(tr,values,series,edit=false){
  values.forEach((v,i)=>{
   if(edit&&(i===3||i===4))return;
   if(i===1&&tr.cells[2].hasChildNodes())return;
   const cell=tr.cells[i+1];
   if(edit&&!advanced&&i===6)return;
   cell.innerHTML=i===1?amount(v,series):fmt(v);
   if(i===0&&v===0&&edit)cell.innerHTML+='<br><small>ไม่ได้ตั้งงบ</small>';
   cell.classList.toggle('budget-negative',v<0);
  });
 }
 const blank=()=>'<td></td>'.repeat(7);
 const resolved=new Map(projected.groups.flatMap(g=>g.rows.map(r=>[r.id,r.annual])));
 const lines=rows.map((r,i)=>{
  const tr=baseRows[i],group=byId.get(r.id);
  tr.dataset.category=group.id;
  const annual=resolved.get(r.id);
  const series=spent.series(children.get(r.id)??[r.id]);
  return {tr,group,annual:read(annual),series,r};
 });
 const summaries=[];
 if(advanced)for(const [id,ids] of children){
  const first=lines.find(x=>x.r.id===ids[0]);
  if(!first)continue;
  const parent=byId.get(id).rows.find(x=>x.id===id);
  const tr=document.createElement('tr');tr.dataset.category=first.group.id;tr.className='budget-parent';
  tr.innerHTML='<th>'+escape(parent.label)+' · รวมลูก (ไม่นับซ้ำ)</th>'+blank();
  first.tr.before(tr);
  summaries.push({tr,ids,annual:read(parent.annual),series:spent.series(ids)});
 }
 function visible(){
  for(const tr of table.tBodies[0].rows)tr.hidden=!!filter.value&&tr.dataset.category!==filter.value;
  table.tFoot.rows[0].cells[0].textContent=filter.value?'รวมทุกหมวด (รวมที่ซ่อน)':'รวมทุกหมวด';
 }
 function switchTab(showMain){
  main.hidden=!showMain;wrap.hidden=showMain;
  filter.parentElement.hidden=showMain;
  overview.setAttribute('aria-pressed',String(showMain));detail.setAttribute('aria-pressed',String(!showMain));
  root.querySelectorAll('[data-transfer-details],[data-save-proposal],[data-save],[data-approval],[data-open-detail-transfer]').forEach(el=>el.hidden=showMain);
  root.dataset.budgetView=showMain?'main':'detail';
  visible();
 }
 overview.onclick=()=>switchTab(true);detail.onclick=()=>switchTab(false);
 filter.onchange=visible;
 main.onclick=e=>{const b=e.target.closest('[data-group]');if(b){filter.value=b.dataset.group;switchTab(false)}};
 switchTab(false);
 const all=groups.flatMap(raw),overall=spent.series(all);
 const empty=g=>record.facility_code==='06117'&&g.id==='11'&&g.annual===0&&!raw(g).length;
 let printable=null;
 const mainRows=groups.map(g=>{
  const tr=mainTable.tBodies[0].insertRow();
  tr.innerHTML='<th><button type="button" data-group="'+escape(g.id)+'">'+escape(g.id+' '+(g.label??''))+'</button></th>'+blank();
  return {tr,g,series:spent.series(raw(g))};
 });
 const foot=mainTable.tFoot.insertRow();foot.innerHTML='<th>รวมทุกหมวด</th>'+blank();
 function update(added=[],valid=true){
  const appendix=[];
  const changes=new Map(),totals=new Map(groups.map(g=>[g.id,[0,0]]));
  let negatives=0;
  for(const {tr,group,annual,series,r} of lines){
   const pair=Array.from(tr.querySelectorAll('input'),x=>x.value.trim()===''&&advanced?0:read(x.value));
   const [d,i]=pair.length?pair:[0,0];
   if(d==null||i==null)valid=false;
   changes.set(r.id,[d,i]);
   const t=totals.get(group.id);t[0]+=d;t[1]+=i;
   const values=balances(annual,sum(series),d,i);
   if(values[5]<0)negatives++;
   paint(tr,values,series,true);
   appendix.push({id:r.id,group:group.id,label:r.label,months:r.months,annual,year:values[6],changed:!!(d||i)});
  }
  for(const {tr,ids,annual,series} of summaries){
   const v=balances(annual,sum(series),...[0,1].map(j=>sum(ids.map(k=>changes.get(k)?.[j]))));
   const parent=byId.get(ids[0]).rows.find(x=>children.get(x.id)===ids);
   const at=appendix.findIndex(x=>x.id===ids[0]);
   for(const x of appendix)if(ids.includes(x.id))x.reference=true;
   appendix.splice(at,0,{id:parent.id,group:byId.get(ids[0]).id,label:parent.label+' (รวมลูกครั้งเดียว)',months:parent.months,annual,year:v[6],changed:!!(v[3]||v[4])});
   paint(tr,v,series);if(v[5]<0)negatives++;
  }
  table.querySelectorAll('[data-added]').forEach(tr=>tr.remove());
  for(const item of added){
   const inc=read(item.amount);totals.get(String(item.group))[1]+=inc;
   const tr=table.tBodies[0].insertRow();tr.dataset.added='';tr.dataset.category=item.group;
   tr.innerHTML='<th>ตั้งใหม่ · '+escape(item.label)+'</th>'+blank();
   paint(tr,[null,null,null,0,inc,inc,inc]);
   tr.cells[1].textContent='ตั้งใหม่';
   appendix.push({id:item.id,group:String(item.group),label:'ตั้งใหม่ · '+item.label,annual:null,year:inc,changed:true});
  }
  for(const {tr,g,series} of mainRows){
   const [d,i]=totals.get(g.id);
   const values=balances(read(g.annual),sum(series),valid?d:null,valid?i:null);
   paint(tr,values,series);
   if(empty(g))tr.cells[2].textContent='ไม่มีรายการ';
   if(values[5]<0)negatives++;
  }
  const grand=balances(read(record.plan.annual),sum(overall),...[0,1].map(j=>valid?sum([...totals.values()].map(t=>t[j])):null));
  for(const tr of [foot,table.tFoot.rows[0]])paint(tr,grand,overall);
  for(const [id,ids] of children){
   const at=appendix.findIndex(x=>x.id===id);
   if(at<0||appendix.some(x=>ids.includes(x.id)))continue;
   const lines=byId.get(id).rows.filter(x=>ids.includes(x.id));
   appendix.splice(at+1,0,...lines.map(r=>({id:r.id,reference:true,group:appendix[at].group,
    label:r.label,months:r.months,annual:read(r.annual),year:read(r.annual)})));
  }
  printable=valid?{groups:groups.map(g=>{
   const [d,i]=totals.get(g.id),annual=read(g.annual);
   const heads=g.rows.filter(r=>r.main);
   const effective=projected.groups.find(x=>String(x.id)===String(g.id));
   const selected=(effective?.rows??[]).filter(r=>r.input).map(r=>({...r,annual:read(r.annual)}));
   return {group:g.id,label:g.label,annual,months:groupMonths(annual,heads,selected),
    year:balances(annual,null,d,i)[6],changed:!!(d||i)};
  }),appendix,total:grand[6],unbalanced:grand[3]!==grand[4]}:null;
  const official=root.querySelector('[data-plan-print]');
  if(official)official.disabled=!valid;
  warning.textContent=!valid?'ตรวจข้อมูลร่างก่อนรวมยอด':negatives?'⚠ พบยอดคงเหลือติดลบ โปรดตรวจรายละเอียด':'';
  visible();
 }
 update.printable=()=>printable;
 return update;
}
