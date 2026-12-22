import {cents,monthLabels,money} from '../staff/spending/core.js';

const thai=value=>String(value).replace(/\d/g,d=>'๐๑๒๓๔๕๖๗๘๙'[d]);
const fmt=n=>n==null?'—':money(n/100);
const sum=values=>values.length&&values.every(Number.isSafeInteger)?values.reduce((a,b)=>a+b,0):null;
export function verifiedMonths(row){
 const missing=Array(12).fill(null);
 if(row.changed||row.months?.length!==12||row.annual==null)return missing;
 try{
  const values=row.months.map(cents);
  return sum(values)===row.annual?values:missing;
 }catch{return missing}
}
// Only reuse a complete original series reconciled to the approved annual amount.
export function groupMonths(annual, heads, leaves){
 const missing=Array(12).fill(null);
 if(!Number.isSafeInteger(annual)||annual<0)return missing;
 if(annual===0)return Array(12).fill(0);
 const exact=values=>{try{
  if(values?.length!==12)return null;
  const nums=values.map(cents);
  return sum(nums)===annual?values:null;
 }catch{return null}};
 const original=heads.length===1?exact(heads[0].months):null;
 if(original)return original;
 // The caller passes only effective non-overlapping budget lines.
 if(!leaves.length||sum(leaves.map(r=>r.annual))!==annual)return missing;
 const series=leaves.map(r=>verifiedMonths({...r,changed:false}));
 const totals=monthLabels.map((_,i)=>sum(series.map(values=>values[i])));
 return sum(totals)===annual?totals.map(n=>n/100):missing;
}
export function verifiedFunding(row){
 if(row.year===0)return [0,0];
 if(row.changed||row.funding?.length!==2||row.year==null)return [null,null];
 try{const funding=row.funding.map(cents);return sum(funding)===row.year?funding:[null,null]}catch{return [null,null]}
}
export function planForm(root,info,data){
 if(!data)return null;
 const doc=root.ownerDocument,report=doc.createElement('article');
 report.id='khp-transfer-print';report.className='government-plan';
 const put=(node,tag,value,cls)=>{
  const el=doc.createElement(tag);el.textContent=value??'';if(cls)el.className=cls;node.append(el);return el;
 };
 put(report,'div','ร่าง · ยังไม่พร้อมประกาศ','watermark');
 const header=put(report,'div','','plan-heading');
 put(header,'h1','แผนการใช้จ่ายเงินบำรุงโรงพยาบาลและหน่วยบริการสาธารณสุข');
 put(header,'div','ศูนย์บริการสาธารณสุข'+info.name+' ('+info.code+')');
 put(header,'div','สังกัด เทศบาลเมืองเขลางค์นคร');
 put(header,'div','ประจำปีงบประมาณ พ.ศ. 2570 · ฉบับปรับปรุง');
 put(header,'div','ข้อมูลจาก '+info.kind+' · '+info.status+(info.revision!=null?' · รุ่น #'+info.revision:'')+(info.dirty?' · ยังไม่ได้บันทึก':''));
 const draw=(rows,isMain)=>{
  const table=put(report,'table');
  table.innerHTML='<colgroup><col style="width:4%"><col style="width:17%"><col span="2" style="width:5.5%"><col span="12" style="width:5%"><col style="width:8%"></colgroup>'+
   '<thead><tr><th rowspan="2">ลำดับ</th><th rowspan="2">รายการ</th><th colspan="2">แหล่งงบประมาณ</th><th colspan="12">ประจำเดือน</th><th rowspan="2">รวม</th></tr>'+
   '<tr><th>งบประมาณ<br>อปท.</th><th>เงินบำรุง</th>'+monthLabels.map(m=>'<th>'+m+'</th>').join('')+'</tr></thead>';
  const body=table.createTBody(),columns=monthLabels.map(()=>[]),sources=[[],[]];
  rows.forEach((row,index)=>{
   const tr=body.insertRow();
   put(tr,'td',thai(isMain?row.group:index+1));
   put(tr,'td',(isMain?'':'หมวด '+row.group+' · ')+(row.reference?'อ้างอิง · ':'')+row.label);
   (row.sources??verifiedFunding(row)).forEach((n,i)=>{sources[i].push(n);put(tr,'td',fmt(n))});
   (row.series??verifiedMonths(row)).forEach((n,i)=>{columns[i].push(n);put(tr,'td',fmt(n))});
   put(tr,'td',fmt(row.year));
  });
  const tr=table.createTFoot().insertRow();
  put(tr,'th',isMain?'รวม':'รวมตามแผนหลัก (ไม่นับซ้ำ)').colSpan=2;
  sources.forEach(col=>put(tr,'td',isMain?fmt(sum(col)):'—'));
  for(const col of columns)put(tr,'td',isMain?fmt(sum(col)):'—');
  put(tr,'td',fmt(data.total));
 };
 draw(data.groups,true);
 const note='ร่าง · ยังไม่พร้อมเป็นฉบับประกาศ · การจัดสรรยังไม่ผ่านการรับรอง · — ไม่มีข้อมูลยืนยันหรือยังไม่แจกแจงหลังโอน';
 put(report,'p',note+(info.dirty?' · มีการแก้ไขที่ยังไม่บันทึก':'')+(data.unbalanced?' · ยอดโอนไม่สมดุล':''));
 put(report,'p','วงเงินอนุมัติเดิม '+fmt(info.original)+' บาท · วงเงินปีหลังปรับ '+fmt(data.total)+' บาท · ไม่หักยอดจ่ายจริงจากแผนปี · เดือนในหมวดที่ไม่เปลี่ยนมาจากต้นฉบับที่กระทบยอดได้');
 const signatures=put(report,'div','','signatures');
 for(const role of ['ผู้รายงาน','หัวหน้าหน่วยงาน']){
  const box=put(signatures,'div');
  put(box,'div','ลงชื่อ .................................................. '+role);
  put(box,'div','(..................................................)');
  put(box,'div','ตำแหน่ง ..................................................');
 }
 if(root.dataset.budgetView==='detail'){
  put(report,'h2','แนบรายละเอียดแผนย่อยทุกหมวด · '+info.name+' · 2570 · ร่าง','appendix');
  put(report,'p',note+' · รายการลูกแสดงเพื่ออ้างอิงเท่านั้น');
  draw([...data.appendix].sort((a,b)=>Number(a.group)-Number(b.group)),false);
 }
 return report;
}


// Preview only. Separate each actor, baseline, revision and exact unsaved projection.
const previews=new Map();
export function allocationPreview(doc,info,note){
 const key=data=>JSON.stringify([info.user,info.code,2570,info.kind,info.source,info.revision,info.saved,data]);
 const initial=key(info.getPlan());
 let snapshot=null;
 const rpc=(line_key=null,amounts=null)=>info.rest('rpc/hp_year_allocation','','POST',{
  unit_code:info.code,fy_key:2570,mode_key:info.kind==='รายละเอียด'?'detail':'standard',
  revision_key:info.revision,expected:snapshot?.version??null,token:snapshot?.token??null,line_key,amounts
 });
 const project=data=>{
  if(!data)return null;
  const saved=info.allocate?previews.get(key(data)):null;
  const appendix=data.appendix.map((row,i)=>{
   const cells=saved?.get(i)??(snapshot&&key(data)===initial&&!row.reference?snapshot.cells[row.id]:null);
   return {...row,sources:cells?.slice(0,2)??verifiedFunding(row),
    series:cells?.slice(2)??(row.year===0?monthLabels.map(()=>0):verifiedMonths(row))};
  });
  const groups=data.groups.map(g=>{
   const lines=appendix.filter(x=>!x.reference&&String(x.group)===String(g.group));
   const collect=(field,fallback)=>{
    if(!lines.length||sum(lines.map(x=>x.year))!==g.year)return fallback;
    const totals=fallback.map((_,i)=>sum(lines.map(x=>x[field][i])));
    if(sum(totals)!==g.year)return fallback;
    if(sum(fallback)===g.year&&fallback.some((n,i)=>n!==totals[i]))return fallback.map(()=>null);
    return totals;
   };
   return {...g,sources:collect('sources',verifiedFunding(g)),
    series:collect('series',g.year===0?monthLabels.map(()=>0):verifiedMonths(g))};
  });
  return {...data,groups,appendix};
 };
 if(!info.allocate)return project;
 const open=doc.createElement('button');
 open.type='button';open.dataset.allocation='';open.textContent='ตรวจและกรอกแหล่งเงิน / 12 เดือน';
 note.before(open);
 if(info.revision){
  open.disabled=true;
  rpc().then(s=>{
   snapshot=s;note.textContent='ร่างจัดสรรรุ่น '+s.version+' · ยังไม่พร้อมประกาศ';
  }).catch(()=>{note.textContent='โหลดการจัดสรรไม่ได้ · ตรวจรุ่นและยอด · ดูตัวอย่างชั่วคราวเท่านั้น'}).finally(()=>{open.disabled=false});
 }
 open.onclick=()=>{
  const raw=info.getPlan(),data=project(raw);
  if(!data){note.textContent='ตรวจยอดโอนก่อนจัดสรร';return}
  const dialog=doc.createElement('dialog');
  dialog.style.cssText='width:min(48rem,92vw);max-height:85vh;overflow:auto';
  function add(parent,tag,text){
   const el=doc.createElement(tag);el.textContent=text;parent.append(el);return el;
  }
  add(dialog,'h3',info.name+' · 2570 · '+info.kind+' #'+(info.revision??'ใหม่'));
  add(dialog,'p','ใช้กับตัวอย่างเป็นค่าชั่วคราว · บันทึกแยกรายการได้เมื่อเปิดร่างที่บันทึกแล้วและยอดตรง · กรอกวงเงินเต็มปี ไม่หักยอดจ่าย');
  const close=add(dialog,'button','ปิด');close.onclick=()=>dialog.close();
  const status=add(dialog,'p','');status.role='status';
  const entries=new Map();
  function update(){
   const result=project(raw);
   const gaps=result.groups.filter(g=>g.year==null||sum(g.sources)!==g.year||sum(g.series)!==g.year);
   status.textContent='วงเงิน '+fmt(result.total)+' · '+(result.unbalanced||result.total!==info.original?'ยอดโอนไม่สมดุล':gaps.length?'ตรวจหมวด '+gaps.map(g=>g.group).join(', '):'ยอดหมวดครบ')+' · ยังไม่พร้อมประกาศ';
  }
  data.appendix.forEach((row,i)=>{
   if(row.reference||row.year==null)return;
   const fixed=[...verifiedFunding(row),...verifiedMonths(row)];
   if(row.year===0||fixed.every(n=>n!=null))return;
   const block=add(dialog,'details','');
   add(block,'summary','หมวด '+row.group+' · '+row.label+' · '+fmt(row.year));
   const grid=add(block,'div','');
   grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:6px';
   const fields=['อปท.','เงินบำรุง',...monthLabels].map((label,j)=>{
    const input=add(add(grid,'label',label),'input','');
    input.style.width='100%';input.inputMode='decimal';input.readOnly=fixed[j]!=null;
    const amount=[...row.sources,...row.series][j];
    input.value=amount==null?'':(amount/100).toFixed(2);
    return input;
   });
   const diff=add(block,'p','');
   function check(){
    const values=fields.map(x=>/^\d+(?:\.\d{1,2})?$/.test(x.value)?Number(Math.round(Number(x.value)*100)):null);
    const gap=list=>sum(list)==null?'ข้อมูลไม่ครบ':fmt(row.year-sum(list));
    diff.textContent='ส่วนต่างแหล่งเงิน '+gap(values.slice(0,2))+' · รายเดือน '+gap(values.slice(2));
    entries.set(i,values);
    return sum(values.slice(0,2))===row.year&&sum(values.slice(2))===row.year;
   }
   grid.oninput=check;check();
   add(block,'button','ตรวจและใช้กับร่างพิมพ์').onclick=()=>{
    if(!check()){diff.textContent+=' · ยังไม่รับค่า';return}
    if(!open.isConnected||key(info.getPlan())!==key(raw)){dialog.close();return}
    const id=key(raw),map=previews.get(id)??new Map();
    map.set(i,entries.get(i));previews.set(id,map);update();
    diff.textContent+=' · ใช้ในตัวอย่างแล้ว';
   };
   if(snapshot&&key(raw)===initial){
    const save=add(block,'button','บันทึกการจัดสรรในร่าง');
    save.dataset.saveAllocation='';
    save.onclick=async()=>{
     if(!check()||!open.isConnected||key(info.getPlan())!==initial)return;
     save.disabled=true;
     try{
      snapshot=await rpc(row.id,entries.get(i));
      previews.get(initial)?.delete(i);
      diff.textContent='บันทึกแล้ว · รุ่น '+snapshot.version;note.textContent=diff.textContent+' · ร่าง';
      update();save.disabled=false;
     }catch{diff.textContent='บันทึกไม่สำเร็จ · โหลดใหม่เพื่อตรวจรุ่นและยอด'}
    };
   }
  });
  update();dialog.onclose=()=>dialog.remove();doc.body.append(dialog);dialog.showModal();
 };
 return project;
}
