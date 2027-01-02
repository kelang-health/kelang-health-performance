import {escapeHtml as e,formatSourceDate} from '../utils/core.js';
import {districtCode,fitTotal} from '../utils/cancer.js?v=1.198';
import {bars,chartBlock} from '../charts/report-bars.js?v=1.193';

const n=value=>value.toLocaleString('th-TH');
const muted=text=>`<span class="subtle">${e(text)}</span>`;
const percent=value=>value.toLocaleString('th-TH',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';

function fitCell(total){
 if(!total)return muted('ไม่มีรายงานใน HDC');
 if(!total.tested)return muted('ยังไม่มีผลตรวจ');
 return `<strong>${n(total.tested)}</strong> ครั้ง<br><small>ผลบวก ${n(total.positive)} (${percent(total.rate)})</small>`;
}
function breastCell(r){
 return Number.isFinite(r?.value)?`<strong>${percent(r.value)}</strong><br><small>${n(r.numerator)} / ${n(r.denominator)}</small>`:muted('ยังไม่มีข้อมูล');
}
function cervixRow(label,total){
 const target=total.target?n(total.target):muted('HDC ยังไม่มีเป้าหมาย');
 return `<tr><th scope="row">${e(label)}</th><td>${target}</td><td><strong>${n(total.result)}</strong></td></tr>`;
}
const notice=data=>data?.error?`<p class="notice" role="status">ใช้ข้อมูลที่ดึงสำเร็จก่อนหน้า • ${e(data.error)}</p>`:'';

// breast: {criterion, own, district, province, units:[result]} or null when the KPI is hidden.
export function renderCancer({fit,cervix,breast,units,period,ownLabel}){
 const several=units.length>1;
 const heads=['การคัดกรอง',ownLabel,'อำเภอเมืองลำปาง','จังหวัดลำปาง',...(several?units.map(u=>u.short_name??u.facility_name):[])];
 const rows=[];
 if(breast)rows.push(['มะเร็งเต้านม หญิง 30–70 ปี',breast.criterion+' • ผลรายปี',breastCell(breast.own),breastCell(breast.district),breastCell(breast.province),breast.units.map(breastCell)]);
 const quarterly=/^(all|q[1-4])$/.test(period);
 const byUnit=units.map(u=>fitTotal(fit?.units?.[u.facility_code],period));
 const reported=byUnit.filter(Boolean);
 const own=reported.length?{tested:reported.reduce((s,r)=>s+r.tested,0),positive:reported.reduce((s,r)=>s+r.positive,0)}:null;
 if(own)own.rate=own.tested?own.positive*100/own.tested:null;
 if(!fit)rows.push(['มะเร็งลำไส้ (ตรวจ FIT)','',muted('ยังไม่มีข้อมูล'),muted('ยังไม่มีข้อมูล'),muted('ยังไม่มีข้อมูล'),units.map(()=>muted('—'))]);
 else if(!quarterly)rows.push(['มะเร็งลำไส้ (ตรวจ FIT)','HDC มีเฉพาะรายไตรมาสและรายปี',muted('เลือกไตรมาสหรือทั้งปี'),muted('—'),muted('—'),units.map(()=>muted('—'))]);
 else rows.push(['มะเร็งลำไส้ (ตรวจ FIT)','จำนวนครั้งที่ตรวจ • '+(period==='all'?'สะสมทั้งปี':'ไตรมาส '+period[1]),fitCell(own)+(several&&own&&reported.length<units.length?`<br><small>มีรายงาน ${reported.length}/${units.length} หน่วย</small>`:''),fit.district?fitCell(fitTotal(fit.district.quarters,period)):muted('ยังไม่มีข้อมูล'),fitCell(fitTotal(fit.province.quarters,period)),byUnit.map(fitCell)]);
 const body=rows.map(([name,note,mine,district,province,cells])=>`<tr><th scope="row">${e(name)}${note?`<br><small>${e(note)}</small>`:''}</th><td class="province-own">${mine}</td><td class="district-total">${district}</td><td class="province-total">${province}</td>${several?cells.map(c=>`<td>${c}</td>`).join(''):''}</tr>`).join('');
 const districts=cervix?.districts??{};
 const all=Object.values(districts).reduce((s,d)=>({target:s.target+d.target,result:s.result+d.result}),{target:0,result:0});
 const cervixTable=districts[districtCode]?`<div class="table-wrap province-table"><table><thead><tr><th scope="col">พื้นที่</th><th scope="col">เป้าหมายใน HDC (คน)</th><th scope="col">คัดกรองแล้ว (คน)</th></tr></thead><tbody>${cervixRow('อำเภอเมืองลำปาง',districts[districtCode])}${cervixRow('จังหวัดลำปาง',all)}</tbody></table></div>`:'<p>ยังไม่มีข้อมูลปากมดลูกในปีที่เลือก</p>';
 const rated=r=>Number.isFinite(r?.value);
 const chart=several&&breast?.units.some(rated)?chartBlock('target','คัดกรองมะเร็งเต้านมรายหน่วย','ร้อยละของหญิง 30–70 ปี'+(rated(breast.province)?' • เส้นประคือจังหวัด':''),bars([...units.map((u,i)=>({name:u.short_name??u.facility_name,r:breast.units[i]})),{name:'อำเภอเมืองลำปาง',r:breast.district,reference:true},{name:'จังหวัดลำปาง',r:breast.province,reference:true}].map(({name,r,reference})=>({name,reference,value:rated(r)?r.value:null,text:rated(r)?percent(r.value):'ไม่มีข้อมูล',title:rated(r)?`${name} ${n(r.numerator)} จาก ${n(r.denominator)} คน`:undefined})),'คัดกรองมะเร็งเต้านม',rated(breast.province)?breast.province.value:null)):'';
 return `${chart}<div class="table-wrap province-table"><table><thead><tr>${heads.map(h=>`<th scope="col">${e(h)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>
 ${notice(fit)}<p class="subtle">FIT นับจำนวนครั้งที่ตรวจตามหน่วยที่ให้บริการ HDC ไม่มีจำนวนกลุ่มเป้าหมาย จึงยังคิดความครอบคลุมไม่ได้ • ผลบวกใช้เฝ้าระวังและติดตามส่งต่อ ไม่ใช่การวินิจฉัยมะเร็ง${fit?.source_date?' • ข้อมูลถึง '+e(formatSourceDate(fit.source_date)):''}</p>
 <h3>มะเร็งปากมดลูก หญิง 30–60 ปี (ผลรายปี)</h3>${cervixTable}
 ${notice(cervix)}<p class="subtle">HDC เปิดข้อมูลเฉพาะระดับอำเภอ จึงแยกผลงาน 7 หน่วยไม่ได้ • ยังไม่แสดงร้อยละ เพราะเป้าหมายใน HDC รอยืนยันนิยาม${cervix?.source_date?' • ข้อมูลถึง '+e(formatSourceDate(cervix.source_date)):''}</p>`;
}
