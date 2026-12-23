import {phases,reviewRequest,reviewPanel} from './detail-review.js';
import {layout,headers,fetchSpending,paidToDate} from './transfer-budget.js?v=1.174';
import {inputRows,cents,money,canManage,canView} from '../staff/spending/core.js';
import {analyzeTransferDraft} from './transfer-detail-core.js?v=1.174';
import {addTransferPrintButton} from './transfer-print.js?v=1.174';
import {mountReasons,lineFigures} from './transfer-reasons.js?v=1.174';
import {mountTransferDetails} from './transfer-detail-form.js';
import {applyLabels,mountLabels} from './transfer-labels.js?v=1.174';

const currentRequest=new WeakMap();
export async function mountTransfers(root,rest,permissions,user,escape,code,name,advancedMode=false,stay=false){
 if(!root)return;
 const request=Symbol(),current=()=>currentRequest.get(root)===request;
 currentRequest.set(root,request);
 if(!user||!canView(permissions,code)){root.replaceChildren();return;}
 root.textContent='กำลังตรวจสอบแผนอนุมัติ';
 try{
  const query='facility_code=eq.'+encodeURIComponent(code)+'&fiscal_year=eq.2570';
  const checkR81=code==='06118',familyDetails=new Map();
  const checkR41=code==='06120';
  const checkParent=['06117','06122'].includes(code);
  const checkZero=['06119','45030'].includes(code);
  const [[record],history]=await Promise.all([
   rest('hp_transfer_base',query+'&select=facility_code,fiscal_year,evidence,plan,write_enabled'+(checkZero?',zero_confirmation':checkParent?',parent_confirmation':checkR41?',r41_confirmation':checkR81?',r81_confirmation':'')),
   rest('hp_transfer_events',query+'&select=revision,status,changes,created_at,actor,reason,plan_warnings&order=revision.desc')
  ]);
  // Project confirmed no-budget entries only on the existing-item transfer screen.
  // The original plan and the separate detail proposal stay untouched.
  if(!current())return;
  if(record?.facility_code!==code||record.fiscal_year!==2570)throw Error();
  let labelRows=null;
  try{labelRows=await rest('hp_transfer_item_labels',query+'&select=line_id,revision,label&order=revision.desc')}catch{}
  if(!current())return;
  const labelLines=applyLabels(record.plan,labelRows);
  const labelPanel=locked=>mountLabels(root,rest,{code,escape,lines:labelLines,ready:Array.isArray(labelRows),
   canEdit:canManage(permissions,code)&&(!locked||permissions.some(p=>p.role==='ADMIN')),
   reload:()=>mountTransfers(root,rest,permissions,user,escape,code,name,advancedMode,stay)});
  const base={...record};
  if(checkZero&&record.write_enabled){
   const proof=record.zero_confirmation;
   const expected=code==='06119'?{r22:'3',r23:'4',r52:'7',r54:'7',r55:'8',r58:'11'}:{r120:'8'};
   const ids=Object.keys(expected);
   if(proof?.unit!==code||proof.revision!==2||proof.basis!=='unbudgeted'||
      Object.keys(proof.lines).length!==ids.length||ids.some(k=>proof.lines[k]!==expected[k]))throw Error();
   const seen=new Set();
   base.plan=structuredClone(record.plan);
   for(const group of base.plan.groups)for(const row of group.rows){
    if(!Object.hasOwn(expected,row.id))continue;
    if(!row.input||row.annual!==null||String(group.id)!==expected[row.id]||seen.has(row.id))throw Error();
    row.annual=0;seen.add(row.id);
   }
   if(seen.size!==ids.length)throw Error();
   base.evidence+=' · ยืนยันไม่ได้ตั้งงบ 0 บาทเฉพาะ '+ids.join(', ')+' (ต้นฉบับไม่ระบุ)';
  }
  let parentId,details='';
  if(checkParent&&record.write_enabled){
   const fon=code==='06117',proof=record.parent_confirmation;
   parentId=fon?'r44':'r51';
   const ids=fon?['r45','r46','r47','r48']:['r52','r53','r54','r55','r56','r57'];
   if(proof?.unit!==code||proof.revision!==2||proof.parent!==parentId||
      proof.amount!==(fon?864000:837600)||record.plan.annual!==(fon?2900000:2357903))throw Error();
   base.plan=structuredClone(record.plan);
   const group=id=>base.plan.groups.find(g=>String(g.id)===id);
   const rows=group('6').rows,parent=rows.find(r=>r.id===parentId);
   if(parent.input!==false||parent.annual!==proof.amount)throw Error();
   parent.input=true;
   details='<br><small>รายละเอียดเท่านั้น ไม่รวมซ้ำ'+ids.map(id=>{
    const child=rows.find(r=>r.id===id);
    if(!child.input||child.annual!==null||child.months.length!==12||
       child.months.some(v=>v!==proof.child_monthly[id]))throw Error();
    child.input=false;
    return '<br>'+id+' '+escape(child.label);
   }).join('')+'</small>';
   base.evidence+=' · โอนเฉพาะบรรทัดแม่ '+parentId+' และรายการเดิมอื่นที่มีวงเงินของตนเอง';
   if(fon){
    const zero=group('1').rows.find(r=>r.id==='r8'),empty=group('11');
    if(proof.zero!=='r8'||zero.annual!==null||!zero.input||group('1').annual!==0||
       empty.annual!==0||empty.rows.some(r=>r.input||Number(r.annual)!==0)||
       !empty.rows.some(r=>r.id==='r62'&&r.annual===0&&r.source_cells.Q===0))throw Error();
    zero.annual=0;
    base.plan.groups=base.plan.groups.filter(g=>g!==empty);
    base.evidence+=' · r8 ยืนยันไม่ได้ตั้งงบ 0 บาท (ต้นฉบับเว้นว่าง) · หมวด 11 ศูนย์บาท ไม่มีรายการโอน';
   }
  }
  if(checkR41&&record.write_enabled){
   const proof=record.r41_confirmation;
   if(proof?.unit!==code||proof.year!==2570||proof.revision!==2||proof.line!=='r41'||
      proof.source!==12000||proof.verified!==10200||record.plan.annual!==1784390)throw Error();
   base.plan=structuredClone(record.plan);
   const group=base.plan.groups.find(g=>g.id==='5'),empty=base.plan.groups.find(g=>g.id==='11');
   const line=group.rows.find(r=>r.id==='r41');
   if(group.annual!==613400||!line.input||line.code!=='5.10'||line.annual!==proof.source||
      line.source_cells.Q!==proof.source||line.source_cells.K!==proof.verified||
      empty.annual!==0||empty.rows.some(r=>r.input||Number(r.annual)!==0)||
      !empty.rows.some(r=>r.id==='r74'&&r.main&&r.annual===0&&r.source_cells.Q===0))throw Error();
   line.annual=proof.verified;
   base.plan.groups=base.plan.groups.filter(g=>g!==empty);
   base.evidence+=' · r41 ต้นฉบับ Q41 12,000 บาท · ยืนยันแยกสำหรับโอน 10,200 บาท (3 × 3,400 ตรงกับ K41) · หมวด 11 ศูนย์บาท ไม่มีรายการโอน';
  }
  if(checkR81&&record.write_enabled){
   const proof=record.r81_confirmation;
   if(proof?.unit!==code||proof.year!==2570||proof.revision!==2||proof.line!=='r81'||
      proof.source!==12350||proof.verified!==13000||String(proof.slots)!=='5,10'||record.plan.annual!==2395850)throw Error();
   base.plan=structuredClone(record.plan);
   const group=base.plan.groups.find(g=>g.id==='6'),line=n=>group.rows.find(r=>r.id==='r'+n);
   const sum=values=>values.reduce((a,b)=>a+b,0);
   const daily=line(81);
   if(group.annual!==1341064||daily.code!=='6.1.4.2'||sum(daily.months)!==157950)throw Error();
   for(const slot of proof.slots){
    if(daily.months[slot-1]!==proof.source)throw Error();
    daily.months[slot-1]=proof.verified;
   }
   if(sum(daily.months)!==159250)throw Error();
   for(const [n,count,total] of [[79,6,771250],[86,3,422434]]){
    const parent=line(n),children=Array.from({length:count},(_,i)=>line(n+i+1));
    if(parent.input!==false||parent.annual!==total||sum(parent.months)!==total||
       children.some(r=>!r.input||r.annual!==null||r.months.length!==12||!r.months.every(Number.isFinite))||
       sum(children.map(r=>sum(r.months)))!==total)throw Error();
    parent.input=true;
    const detail=children.map(r=>{
     r.input=false;
     return '<br>'+escape(r.id+' '+r.label)+' · '+money(sum(r.months));
    }).join('');
    familyDetails.set(parent.id,'<br><small>รายละเอียดเท่านั้น ไม่รวมซ้ำ'+detail+'</small>');
   }
   const labels=['ต.ค.','พ.ย.','ธ.ค.','ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.'];
   const gaps=line(79).months.map((v,i)=>v-sum([80,81,82,83,84,85].map(n=>line(n).months[i])));
   base.evidence+=' · โอนเฉพาะแม่ r79 และ r86 ในสองกลุ่มนี้ · r81 ก.พ. และ ก.ค. 2570 จากเดือนละ 12,350 เป็น 13,000 บาท รวมจาก 157,950 เป็น 159,250 บาท (245 วัน × 650)'+
    ' · คงแผนรายเดือนแม่ r79 เดิม ส่วนต่างแม่ลบยอดลูก (บาท) '+gaps.map((v,i)=>v?labels[i]+' '+(v>0?'+':'')+v:'').filter(Boolean).join(', ');
  }
  const projected=base.plan;
  if(advancedMode&&!checkParent&&!checkR81)base.plan=record.plan;
  const spent=await fetchSpending(rest,query,record);
  if(!current())return;
  const title=code+' '+name+' · ปี 2570';
  const source='<p style="overflow-wrap:anywhere">'+escape(title)+' · '+escape(base.evidence)+'</p>';
  const editable=canManage(permissions,code);
  const issues=[];
  if(base.write_enabled!==true)issues.push('ยังไม่เปิดรับรายการโอนของหน่วยนี้');
  let rows=inputRows({payload:base.plan});const last=history[0];
  const required=v=>{const n=cents(v);if(n===null)throw Error();return n};
  for(const group of projected.groups){
   const lines=group.rows.filter(r=>r.input);
   const missing=lines.filter(r=>cents(r.annual)===null);
   if(missing.length)issues.push('ขาดยอด '+missing.map(r=>r.id).join(', '));
   else if(!lines.length||lines.reduce((s,r)=>s+required(r.annual),0)!==cents(group.annual))
    issues.push('ยอดย่อยหมวด '+group.id+' ไม่ตรงกับยอดหมวด');
  }
  if(!issues.length&&inputRows({payload:projected}).reduce((s,r)=>s+required(r.annual),0)!==cents(base.plan.annual))issues.push('ยอดรวมไม่ตรงกับแผน');
  // Fiscal-order slots in the pinned plan, never the submitted expense amounts.
  function allocation(row,index){
   try{return cents(row.months?.[index])}catch{return null}
  }
  const display=n=>n===null?'ไม่ระบุ':money(n/100);
  const months=[0,1];
  const coverage=months.map(i=>rows.filter(r=>allocation(r,i)!==null).length);
  const monthly='<p data-transfer-month-note>แผนรายเดือนจากแผนปี 2570 · ต.ค. '+coverage[0]+'/'+rows.length+
   ' รายการ · พ.ย. '+coverage[1]+'/'+rows.length+' รายการ · ใช้ประกอบการตรวจเท่านั้น</p>';
  const corrections=[];
  for(const group of projected.groups){
   const lines=group.rows.filter(r=>r.input);
   const missing=lines.filter(r=>cents(r.annual)===null);
   for(const row of missing)corrections.push('หมวด '+group.id+' · '+row.id+' '+row.label+': ตรวจยอดแผนอนุมัติรายปีที่ยังไม่ระบุ (ไม่นำยอดรายเดือนมาแทน)');
   if(lines.length&&!missing.length){
    const detail=lines.reduce((n,r)=>n+required(r.annual),0), header=cents(group.annual);
    if(detail!==header)corrections.push('หมวด '+group.id+': ยอดรายการ '+display(detail)+' เทียบยอดหมวด '+display(header)+' บาท ต้องตรวจเอกสารอนุมัติ');
   }
  }
  if(Array.isArray(base.plan.source_issues)){
   for(const issue of base.plan.source_issues){
    const group=base.plan.groups.find(g=>String(g.id)===String(issue?.group));
    corrections.push(issue?.kind==='unallocated'&&group?'หมวด '+group.id+': ข้อมูลต้นทางยังไม่ได้แจกแจงวงเงินครบทุกรายการย่อย':'ข้อมูลแผนต้นทางมีรายการที่ยังต้องตรวจการจัดสรรรายหมวด');
   }
  }
  if(issues.includes('ยอดรวมไม่ตรงกับแผน'))corrections.push('ยอดรวมรายการไม่ตรงกับยอดอนุมัติรายปี');
  if(issues.length&&editable&&!corrections.length)corrections.push('ตรวจหลักฐานแผนอนุมัติและการเปิดรับรายการของหน่วยก่อนขอส่งตรวจ');
  let published;
  if(!editable){
   published=await reviewRequest(rest,code,null,'effective');
   if(!current())return;
  }
  if(issues.length||advancedMode||published?.proposal){
   // The proposal is deliberately not an official transfer event. Unverified
   // annual values stay unknown; only explicitly entered proposals are saved.
   let proposal=published?.proposal, loadError=false;
   if(editable){
    try{
     [proposal]=await rest('hp_transfer_detail_drafts',query+'&select=revision,changes,advanced,created_at&order=revision.desc&limit=1');
     if(!proposal&&(base.write_enabled===false||checkZero||checkParent||checkR41||checkR81)){
      const [legacy]=await rest('hp_transfer_proposals',query+'&select=changes&order=revision.desc&limit=1');
      if(legacy)proposal={changes:legacy.changes};
     }
    }catch{loadError=true}
   }
   if(!current())return;
   let review=published?.proposal?published:null;
   if(proposal?.revision&&proposal.advanced?.new_items?.length&&!issues.length){
    if(editable)try{review=await reviewRequest(rest,code,proposal.revision)}catch{}
    if(!current())return;
    if(review?.phase){base.plan=projected;rows=inputRows({payload:projected})}
   }
   const label=phases[review?.phase]??'ร่างเบื้องต้น';
   const effective=['approved','certified'].includes(review?.phase);
   const allowProposal=(editable||effective)&&!loadError;
   const inputs=(r,j)=>{
    const amount=proposal?.changes?.[r.id]?.[j]??'';
    return '<input inputmode="decimal" data-transfer-proposal aria-label="'+(j?'โอนเพิ่ม':'โอนลด')+' '+escape(r.label)+'" value="'+escape(String(amount))+'">';
   };
   root.innerHTML='<h3>แผนปี 2570 ที่อนุมัติเดิม · '+(allowProposal?label:'อ่านอย่างเดียว')+'</h3>'+source+monthly+
    (issues.length?'<p>รอตรวจข้อมูล · '+escape(issues.join(' · '))+'</p>':'')+
    (advancedMode?'<button type="button" data-back-transfer>กลับไปหน้าโอนเดิม</button>':'')+
    (issues.length&&editable?'<div class="transfer-detail-block" data-finance-corrections role="region" aria-label="สิ่งที่ต้องตรวจ/แก้ก่อนส่งตรวจ"><h4>สิ่งที่ต้องตรวจ/แก้ก่อนส่งตรวจ</h4><ul>'+corrections.map(v=>'<li>'+escape(v)+'</li>').join('')+'</ul><p>เทียบกับเอกสารอนุมัติรายปีของหน่วยและเตรียมหลักฐานให้ผู้ตรวจยืนยันก่อนเปิดส่งตรวจ ใช้หน้าร่างด้านล่างเตรียมรายการได้ โดยไม่แก้ยอดในแผนต้นฉบับจากหน้านี้</p></div>':'')+
    (allowProposal?'<p>'+(review?.phase?'แผนรายละเอียด':'ร่างเท่านั้น · ตรวจฐาน ยอดโอน คู่โอนและสถานะแผนมาตรฐานก่อนส่งตรวจ')+''+
     (proposal?' · บันทึกล่าสุด '+escape(proposal.created_at??'—'):'')+'</p>':loadError?'<p role="alert">ยังเปิดร่างออนไลน์ไม่ได้ กรุณาโหลดใหม่</p>':'')+
    '<p class="transfer-table-help">ยอดใช้จ่ายจากรายงานยืนยัน · แผนรายเดือนใช้ตรวจคำเตือนแยกกัน</p><div class="transfer-table-scroll" tabindex="0" role="region" aria-label="ตารางรายการปรับแผน"><table class="transfer-money-table"><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(r=>'<tr><th>'+escape(r.id)+' '+escape(r.label)+'</th><td></td><td></td><td></td><td>'+(allowProposal?inputs(r,0):'—')+'</td><td>'+(allowProposal?inputs(r,1):'—')+'</td><td></td><td></td></tr>').join('')+
    '</tbody><tfoot><tr><th>รวม</th>'+ '<td></td>'.repeat(7)+'</tr></tfoot></table></div>'+
    (allowProposal?'<div data-transfer-details></div><p role="status"></p><button type="button" data-save-proposal>บันทึกร่างเบื้องต้น</button><p role="alert"></p>':'');
   const refresh=layout(root,record,projected,rows,spent,escape,true);
   if(!allowProposal)refresh();
   const back=root.querySelector('[data-back-transfer]');if(back&&effective)back.hidden=true;if(back)back.onclick=()=>mountTransfers(root,rest,permissions,user,escape,code,name,false,true);
   let blocked=false;
   const reasonsLocked=['submitted','approved','certified'].includes(review?.phase)||['submitted','approved'].includes(history[0]?.status);
   const reasonsClosed=['approved','certified'].includes(review?.phase)||history[0]?.status==='approved';
   const reasons=mountReasons(root,rest,{code,escape,canEdit:editable&&(!reasonsClosed||permissions.some(p=>p.role==='ADMIN'))});
   labelPanel(reasonsLocked);
   const paidNow=paidToDate(record,base.plan,spent);
   const reasonLines=(changes,added)=>reasons.setLines([...rows.filter(r=>changes?.[r.id]?.some(v=>Number(v)>0)).map(r=>({id:r.id,label:r.label,figures:lineFigures(r.annual,paidNow(r.id),changes[r.id])})),
    ...(added??[]).map(x=>({id:x.id,label:x.label,figures:lineFigures('0',0,[0,x.amount])}))]);
   if(!allowProposal)reasonLines(proposal?.changes,proposal?.advanced?.new_items);
   if(allowProposal){
    const paid=effective?null:paidToDate(record,base.plan,spent);
    const button=root.querySelector('[data-save-proposal]');
    const fields=root.querySelectorAll('[data-transfer-proposal]');
    const status=root.querySelector('[role=status]');
    const alert=root.querySelector('[role=alert]');
    let busy=false;
    const details=mountTransferDetails(root.querySelector('[data-transfer-details]'),base.plan,proposal?.advanced,escape,update);
    const tallies=root.querySelector('[data-draft-tallies]');
    function update(){
     const changes=Object.create(null);
     try{
      rows.forEach((row,i)=>{
       const pair=[fields[2*i].value.trim(),fields[2*i+1].value.trim()];
       if(pair.some(Boolean))changes[row.id]=pair.map(v=>v===''?null:v);
      });
      const report=analyzeTransferDraft(base.plan,changes,details.read(),paid);
      const {out,inc,advanced}=report;
      blocked=report.over.length>0||report.unverified.length>0;
      refresh(advanced.new_items);
      reasonLines(changes,advanced.new_items);
       const groups=report.groups.filter(([,g])=>g.out||g.in).map(([id,g])=>'<tr><th>'+escape(id)+'</th><td>'+money(g.out/100)+'</td><td>'+money(g.in/100)+'</td><td>'+money((g.in-g.out)/100)+'</td></tr>').join('');
      const summary=root.querySelector('[data-draft-group-summary]');
      summary.innerHTML=groups?'<div style="overflow:auto"><table><thead><tr><th>หมวด</th><th>โอนลด</th><th>โอนเพิ่ม</th><th>ผลต่างหมวด</th></tr></thead><tbody>'+groups+'</tbody></table></div>':'ยังไม่มียอดโอนรายหมวด';
      tallies.textContent='จัดสรรภายใน '+money(report.allocated/100)+' บาท (ไม่รวมในยอดโอน)'+
       (advanced.edges.length?' · '+(report.paired?'จับคู่ครบ':'จับคู่ยังไม่ครบ'):'');
      button.disabled=busy||report.over.length>0||(!Object.keys(changes).length&&!Object.values(advanced).some(a=>a.length)&&!proposal);
      status.textContent='โอนลด '+money(out/100)+' บาท · โอนเพิ่ม '+money(inc/100)+' บาท · ผลต่าง '+money((inc-out)/100)+' บาท'+
       (inc!==out?' (ยังไม่สมดุล)':'')+(report.unknown.length?' · ยอดเดิมยังไม่ยืนยัน: '+report.unknown.join(', '):'')+
       (report.over.length?' · โอนลดเกินยอดพร้อมโยก (วงเงิน − จ่ายแล้ว): '+report.over.join(', '):'')+
       (report.unverified.length?' · ตรวจยอดจ่ายไม่ได้ จึงยังส่งตรวจไม่ได้: '+report.unverified.join(', '):'');
      return {changes,advanced};
     }catch(error){
      refresh([],false);
      root.querySelector('[data-draft-group-summary]').textContent='ตรวจรายการร่างก่อนรวมยอดรายหมวด';tallies.textContent='';status.textContent=error.message;button.disabled=true;return null;
     }
    }
    root.oninput=update;update();
    button.onclick=async()=>{
     const values=update();if(!editable||effective||!values||button.disabled)return;
     busy=true;update();alert.textContent='';
     root.querySelectorAll('input,select,button').forEach(field=>{field.disabled=true});
     try{
      await rest('hp_transfer_detail_drafts','select=revision','POST',{facility_code:code,fiscal_year:2570,revision:(proposal?.revision??0)+1,...values});
      if(current())await mountTransfers(root,rest,permissions,user,escape,code,name,advancedMode);
     }catch{
      alert.textContent='ยังบันทึกร่างไม่ได้ กรุณาโหลดใหม่เพื่อตรวจสถานะล่าสุด';
     }
    };
   }
   if(review?.phase)reviewPanel(root,review,proposal.revision,name,async(key,note)=>{
    if(!current())return;
    await reviewRequest(rest,code,proposal.revision,key,review,note);
    if(current())await mountTransfers(root,rest,permissions,user,escape,code,name,true);
   });
   if(blocked)root.querySelectorAll('[data-detail-action=submit],[data-detail-action=approve]').forEach(b=>b.disabled=true);
   addTransferPrintButton(root,{title,name,code,user,rest,original:cents(record.plan.annual),getPlan:refresh.printable,source:base.evidence,status:label,approved:effective,review,
    kind:"รายละเอียด",allocate:editable&&allowProposal&&review?.phase!=='submitted',saved:proposal?.created_at,revision:proposal?.revision});
   return;
  }
  const total=rows.reduce((a,r)=>a+required(r.annual),0);
  if(!rows.length||total!==required(base.plan.annual))throw Error();
  const fmt=n=>money(n/100);
  const labels={draft:'ร่าง',submitted:'ยืนยันส่งตรวจแล้ว · รออนุมัติ',returned:'ส่งคืนแก้ไข',approved:'อนุมัติแล้ว'};
  let pendingAdvanced=null;
  if(editable){try{[pendingAdvanced]=await rest('hp_transfer_detail_drafts',query+'&select=revision,created_at&order=revision.desc&limit=1')}catch{}}
  let activeDetail;
  if(pendingAdvanced?.revision){
   try{activeDetail=await reviewRequest(rest,code,pendingAdvanced.revision)}catch{}
  }
  if(['approved','certified'].includes(activeDetail?.phase)&&current())return mountTransfers(root,rest,permissions,user,escape,code,name,true);
  const newerDraft=pendingAdvanced&&(!last||['draft','returned'].includes(last.status)&&Date.parse(pendingAdvanced.created_at)>Date.parse(last.created_at));
  if(newerDraft&&!stay&&current())return mountTransfers(root,rest,permissions,user,escape,code,name,true);
  if(!current())return;
  const paid=paidToDate(record,projected,spent);
  const available=r=>{const s=paid(r.id);return s===null?null:Math.max(0,required(r.annual)-s)};
  const availableText=r=>{const left=available(r);return left===null?'พร้อมโยก ตรวจไม่ได้ · ยังไม่มีรายจ่ายยืนยันครบ':
   'พร้อมโยก '+fmt(left)+' (วงเงิน '+fmt(required(r.annual))+' − จ่ายแล้ว '+fmt(paid(r.id))+')'};
  function draw(event){
   const locked=activeDetail?.phase==='submitted'||issues.length>0||!editable||event!==last||['submitted','approved'].includes(event?.status);
   const approve=event===last&&event?.status==='submitted'&&permissions.some(p=>p.role==='ADMIN')&&!history.some(h=>['draft','submitted'].includes(h.status)&&h.actor===user);
   const flagged=event?.plan_warnings??[];
   const review=flagged.map(entry=>{
    const key=entry.slice(0,entry.lastIndexOf(':'));
    const row=rows.find(r=>r.id===key);
    const cause=entry.endsWith(':schedule')?'แผนรายเดือนแม่ต่างจากยอดลูก รวมถึง ต.ค. และ พ.ย.':entry.endsWith(':above')?'แผนที่ทราบสูงกว่ายอดหลังปรับ':
     'ขาดแผน '+['ต.ค.','พ.ย.'].filter((_,i)=>!row||allocation(row,i)===null).join(' และ ');
    return '<li>'+escape(key+' '+(row?.label??'')+' · '+cause)+'</li>';
   }).join('');
   root.innerHTML='<h3>ปรับแผน '+escape(code)+' · '+(labels[event?.status]||'ร่างใหม่')+'</h3>'+source+monthly+
    (issues.length?'<p>รอตรวจข้อมูล · '+escape(issues.join(' · '))+'</p>':'')+
    (event?'<p style="overflow-wrap:anywhere">ผู้บันทึก '+escape(event.actor)+' · '+escape(event.created_at)+' '+escape(event.reason||'')+'</p>':'')+
    (locked&&review?'<section data-review><strong>รายการที่ต้องพิจารณา</strong><ul>'+review+'</ul></section>':'')+
    (approve&&review?'<label>เหตุผลประกอบการอนุมัติ (จำเป็น)<textarea data-approval required rows="3" style="width:100%;box-sizing:border-box"></textarea></label>':'')+
    '<p class="transfer-table-help">ยอดใช้จ่ายจากรายงานยืนยัน · แผนรายเดือนใช้ตรวจคำเตือนแยกกัน</p><div class="transfer-table-scroll" tabindex="0" role="region" aria-label="ตารางรายการปรับแผน"><table class="transfer-money-table"><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(r=>'<tr><th>'+escape(r.label)+(r.id===parentId?details:familyDetails.get(r.id)??'')+'<br><small>'+availableText(r)+'</small></th><td></td><td></td><td></td>'+
     ['โอนลด','โอนเพิ่ม'].map((title,j)=>'<td><input inputmode="decimal" aria-label="'+title+' '+escape(r.label)+'" value="'+escape(String(event?event.changes[r.id][j]:0))+'" '+(locked||(j===0&&required(r.annual)===0)?'disabled':'')+'></td>').join('')+'<td></td><td></td></tr>').join('')+
    '</tbody><tfoot><tr><th>รวม</th>'+ '<td></td>'.repeat(7)+'</tr></tfoot></table></div><p role="status"></p>'+
    (editable?'<button type="button" data-open-detail-transfer>เปิดร่างตั้งรายการใหม่ / จัดสรรภายใน / พิมพ์ฉบับร่าง</button> ':'')+
    (locked?'':'<button data-save="draft">บันทึกร่าง</button> <button data-save="submitted">ยืนยันส่งตรวจ</button>')+
    (approve&&!issues.length?'<button data-save="approved">ยืนยันอนุมัติ</button> ':'')+(approve?'<button data-save="returned">ส่งคืนแก้ไข</button>':'')+'<p role="alert"></p>';
   const refresh=layout(root,record,projected,rows,spent,escape,false);
   addTransferPrintButton(root,{title,name,code,user,rest,original:cents(record.plan.annual),getPlan:refresh.printable,source:base.evidence,status:labels[event?.status]||'ร่างใหม่',revision:event?.revision,saved:event?.created_at,reason:event?.reason,kind:"มาตรฐาน",allocate:!locked,approved:event?.status==='approved'});
   const openDetails=root.querySelector('[data-open-detail-transfer]');if(openDetails){
    openDetails.onclick=()=>mountTransfers(root,rest,permissions,user,escape,code,name,true);
    if(pendingAdvanced){
     const notice=root.ownerDocument.createElement('p');notice.className='budget-warning';
     notice.textContent=activeDetail?.phase==='submitted'?'แผนรายละเอียดส่งตรวจแล้ว · ล็อกแผนมาตรฐาน':'มีร่างตั้งรายการใหม่ แยกจากแผนที่กำลังแสดง';
     const go=root.ownerDocument.createElement('button');go.type='button';go.textContent='เปิดร่างฉบับปรับปรุงเพื่อพิมพ์';
     go.onclick=openDetails.onclick;notice.append(' ',go);
     root.querySelector('[data-plan-print]').after(notice);
    }
   }
   const planLocked=['submitted','approved'].includes(last?.status)||['submitted','approved','certified'].includes(activeDetail?.phase);
   const reasonsClosed=last?.status==='approved'||['approved','certified'].includes(activeDetail?.phase);
   const reasons=mountReasons(root,rest,{code,escape,canEdit:editable&&(!reasonsClosed||permissions.some(p=>p.role==='ADMIN'))});
   labelPanel(planLocked);
   const buttons=root.querySelectorAll('[data-save]');
   const field=root.querySelector('[data-approval]');
   const approvalReason=()=>field?.value.replace(/[\s\u0085\u200B]/gu,'')?field.value.trim():null;
   let busy=false,summary='';
   function update(){
    let out=0,inc=0,valid=true,unchanged=true;
    const over=[],unverified=[];
    const changes={},warnings=[];
    root.querySelectorAll('.transfer-money-table:not([data-main]) tbody tr').forEach((tr,i)=>{
     const r=rows[i],cell=tr.cells[7];
     try{
      const pair=Array.from(tr.querySelectorAll('input'),x=>x.value);
      const [a,b]=pair.map(required), n=required(r.annual);
      if(a>n)throw Error();
      const left=event?.status==='approved'?undefined:available(r);
      if(a>0&&left===null)unverified.push(r.id);
      if(left!=null&&a>left)over.push(r.id);
      changes[r.id]=pair;
      if(event&&pair.some((x,j)=>x!==event.changes[r.id][j]))unchanged=false;
      out+=a;inc+=b;
      const adjusted=n-a+b,[oct,nov]=months.map(i=>allocation(r,i));
      cell.textContent=fmt(adjusted);
      if(over.includes(r.id))cell.textContent+=' ⚠ โอนลดเกินยอดพร้อมโยก';
      if([oct,nov,oct!==null&&nov!==null?oct+nov:null].some(v=>v!==null&&v>adjusted)){
       cell.textContent+=' ⚠ แผน ต.ค.–พ.ย. ที่ทราบสูงกว่ายอดหลังปรับ';
       warnings.push(r.id);
      }
     }catch{valid=false;cell.textContent='ตรวจยอดโอน'}
    });
    refresh([],valid);
    reasons.setLines(rows.filter(r=>changes[r.id]?.some(v=>Number(v)>0)).map(r=>({id:r.id,label:r.label,figures:lineFigures(r.annual,paid(r.id),changes[r.id])})));
    root.querySelector('[role=status]').textContent=valid?'ส่วนต่างสุทธิ '+fmt(inc-out)+' บาท'+(inc!==out?' · ยอดไม่สมดุล':''):'กรอกยอดให้ครบ ไม่ติดลบ และไม่เกินยอดพร้อมโยก';
    const note=root.querySelector('[role=status]');
    if(over.length)note.textContent+=' · โอนลดเกินยอดพร้อมโยก: '+over.join(', ');
    if(unverified.length)note.textContent+=' · ตรวจยอดจ่ายไม่ได้ จึงยังส่งตรวจไม่ได้: '+unverified.join(', ');
    summary=[title,'โอนลด '+fmt(out)+' บาท','โอนเพิ่ม '+fmt(inc)+' บาท','วงเงินเดิม '+fmt(total)+' บาท','หลังปรับ '+fmt(total-out+inc)+' บาท','ผลต่าง '+fmt(inc-out)+' บาท'].join('\n');
    if(checkR81)summary+='\nแผนรายเดือน r79 ต่างจากยอดลูก ผู้อนุมัติต้องระบุเหตุผล';
    if(warnings.length)summary+='\nโปรดตรวจแผนรายเดือนที่สูงกว่ายอดหลังปรับ · '+warnings.join(', ');
    if(coverage.some(n=>n<rows.length))summary+='\nแผนรายเดือนมีช่องที่ไม่ระบุ';
    for(const b of buttons)b.disabled=busy||b.dataset.save!=='returned'&&(!valid||over.length||(b.dataset.save!=='draft'&&unverified.length)||(b.dataset.save!=='draft'&&(out!==inc||!out))||(b.dataset.save==='approved'&&(!unchanged||field&&!approvalReason())));
    return changes;
   }
   root.oninput=update;update();
   for(const button of buttons)button.onclick=async()=>{
    const changes=update();if(button.disabled)return;
    const status=button.dataset.save;
    if(status==='submitted'&&!window.confirm(summary+'\nยืนยันส่งตรวจและล็อกร่างนี้หรือไม่'))return;
    const reason=status==='returned'?window.prompt('ระบุเหตุผลที่ส่งคืนแก้ไข')?.trim():status==='approved'?approvalReason():null;
    if(status==='returned'&&!reason)return;
    busy=true;if(field)field.disabled=true;update();
    for(const input of root.querySelectorAll('input'))input.disabled=true;
    try{
     await rest('hp_transfer_events','','POST',{facility_code:code,reason,fiscal_year:2570,revision:(last?.revision??0)+1,status,changes:['approved','returned'].includes(status)?last.changes:changes});
     if(current())await mountTransfers(root,rest,permissions,user,escape,code,name);
    }catch{root.querySelector('[role=alert]').textContent='ยังยืนยันการบันทึกไม่ได้ กรุณาโหลดใหม่เพื่อตรวจประวัติและยอดรายปี'}
   };
  }
  draw(last);
 }catch{if(current())root.textContent='ยังตรวจสอบฐานอนุมัติและแผนรายปีไม่ได้ จึงปิดการปรับแผน'}
}
