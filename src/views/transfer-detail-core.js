import {cents} from '../staff/spending/core.js';

const amount=(value,required=false)=>{
 const n=cents(value);
 if(required&&(!n||n<0))throw Error('กรอกจำนวนเงินมากกว่า 0');
 return n??0;
};
const subtotal=values=>values.reduce((a,b)=>a+b,0);
const shortLabel=value=>{
 const label=String(value??'').trim();
 if(!label||label.length>120)throw Error('ระบุชื่อรายการไม่เกิน 120 ตัวอักษร');
 return label;
};
const present=(map,key,message)=>{if(!map.has(key))throw Error(message);return map.get(key)};
// paid(id) returns confirmed spending in satang, or null when unknown.
export function analyzeTransferDraft(plan,changes,input={},paid=null){
 const groups=new Map(plan.groups.map(g=>[String(g.id),g]));
 const lines=new Map(plan.groups.flatMap(g=>g.rows.filter(r=>r.input).map(r=>[String(r.id),{...r,group:String(g.id)}])));
 const totals=new Map([...groups.keys()].map(k=>[k,{out:0,in:0}]));
 const sources=new Map(),destinations=new Map(),unknown=new Set();
 const over=new Set(),unverified=new Set();
 // Only money not yet spent can leave a line: approved amount minus confirmed spending.
 const checkRemaining=(id,annual,used)=>{
  if(!paid||annual===null||!(used>0))return;
  const spent=paid(id);
  if(spent===null)unverified.add(id);else if(used>annual-spent)over.add(id);
 };
 for(const [id,[out,inc]] of Object.entries(changes)){
  const row=present(lines,id,'ไม่พบรายการเดิมในแผนที่ตรึงไว้');
  const minus=amount(out),plus=amount(inc),annual=cents(row.annual);
  if(annual!==null&&minus>annual)throw Error('ยอดโอนลดเกินยอดเดิม: '+row.label);
  if(annual===null&&(minus>0||plus>0))unknown.add(id);
  checkRemaining(id,annual,minus);
  if(minus)sources.set(id,minus);
  if(plus)destinations.set(id,plus);
  totals.get(row.group).out+=minus;totals.get(row.group).in+=plus;
 }
 const addedIds=new Set(),buckets=new Map();
 const items=(input.new_items??[]).map(x=>{
  const group=String(x.group),id=String(x.id),label=shortLabel(x.label),inc=amount(x.amount,true);
  if(!/^n[1-9]\d{0,5}$/.test(id)||addedIds.has(id)||lines.has(id))throw Error('รหัสรายการตั้งใหม่ซ้ำหรือไม่ถูกต้อง');
  addedIds.add(id);present(totals,group,'เลือกหมวดของรายการตั้งใหม่').in+=inc;
  const heading=String(x.heading??'');
  if(heading){
   const rows=groups.get(group).rows, i=rows.findIndex(r=>String(r.id)===heading&&r.input===false);
   if(i<0||!rows[i+1]?.input||[...buckets.values()].some(b=>b.group===group&&b.heading===heading))throw Error('เลือกหัวหมวดย่อยที่รองรับ หรือหัวหมวดนี้ถูกใช้แล้ว');
   const members=[];
   for(let j=i+1;j<rows.length&&rows[j].input;j++)members.push(String(rows[j].id));
   buckets.set(id,{group,heading,members});
  }
  destinations.set(id,inc);
  return {id,group,label,amount:String(x.amount).trim(),heading:heading||null};
 });
 const allocationIds=new Set(),releases=new Map();
 const allocations=(input.allocations??[]).map(x=>{
  const line=String(x.line),bucket=buckets.get(line),row=lines.get(line);
  if(!bucket&&!row)throw Error('เลือกรายการที่รับวงเงินโอนเข้า');
  const source=String(x.source||line),originRow=present(lines,source,'เลือกรายการเดิมที่นำมาจัดสรร');
  if(bucket?!bucket.members.includes(source):originRow.group!==row.group)throw Error('แหล่งยอดเดิมไม่อยู่ในหมวดเดียวกับที่รับจัดสรร');
  if(allocationIds.has(line))throw Error('นำยอดโอนเพิ่มเดียวกันมาจัดสรรซ้ำ');
  allocationIds.add(line);
  const origin=shortLabel(x.origin);
  const original=amount(x.original),annual=cents(originRow.annual);
  releases.set(source,(releases.get(source)??0)+original);
  if(annual!==null&&releases.get(source)+(sources.get(source)??0)>annual)throw Error('ยอดเดิมจัดสรรรวมโอนลดเกินแผน: '+originRow.label);
  if(annual===null&&original>0)unknown.add(source);
  checkRemaining(source,annual,releases.get(source)+(sources.get(source)??0));
  const incoming=destinations.get(line)??0;
  const targets=(x.items??[]).map(t=>({label:shortLabel(t.label),amount:String(t.amount).trim()}));
  const assigned=subtotal(targets.map(t=>amount(t.amount,true)));
  if(!targets.length||assigned!==original+incoming||assigned<=0)throw Error('จัดสรรภายในไม่สมดุล: '+(row?.label??bucket.heading));
  return {line,source,origin,original:String(x.original??'').trim()||null,items:targets};
 });
 if([...buckets].some(([id])=>!allocationIds.has(id)))throw Error('เงินเข้าหัวหมวดย่อยต้องผูกกับการจัดสรรภายใน');
 const edgeOut=new Map(),edgeIn=new Map();
 const edges=(input.edges??[]).map(e=>{
  const from=String(e.from),to=String(e.to),m=amount(e.amount,true);
  if(from===to||!sources.has(from)||!destinations.has(to))throw Error('คู่แหล่งเงินและปลายทางไม่ตรงกับยอดโอน');
  edgeOut.set(from,(edgeOut.get(from)??0)+m);edgeIn.set(to,(edgeIn.get(to)??0)+m);
  if(edgeOut.get(from)>sources.get(from)||edgeIn.get(to)>destinations.get(to))throw Error('ยอดจับคู่เกินยอดโอนของรายการ');
  return {from,to,amount:String(e.amount).trim()};
 });
 if(items.length>40||allocations.length>20||edges.length>120||allocations.some(a=>a.items.length>30))throw Error('มีรายละเอียดร่างมากเกินไป');
 const out=subtotal([...sources.values()]),inc=subtotal([...destinations.values()]);
 return {advanced:{new_items:items,allocations,edges},out,inc,unknown:[...unknown],over:[...over],unverified:[...unverified],groups:[...totals],
  paired:edges.length>0&&[...sources].every(([k,v])=>edgeOut.get(k)===v)&&[...destinations].every(([k,v])=>edgeIn.get(k)===v),
  allocated:subtotal(allocations.map(x=>subtotal(x.items.map(t=>amount(t.amount,true)))))};
}
