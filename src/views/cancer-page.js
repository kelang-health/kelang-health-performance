import {escapeHtml as e,formatSourceDate} from '../utils/core.js';
import {bars,chartBlock} from '../charts/report-bars.js?v=1.193';
import {calendarDataset,perHundredThousand,totalOf,womenOnly} from '../utils/cancer-situation.js?v=1.190';

const n=value=>value.toLocaleString('th-TH');
const d1=value=>value.toLocaleString('th-TH',{minimumFractionDigits:1,maximumFractionDigits:1});
const muted=text=>`<span class="subtle">${e(text)}</span>`;
const sites=[['ca_breast','มะเร็งเต้านม','ประชากรหญิง'],['ca_cervix','มะเร็งปากมดลูก','ประชากรหญิง'],['ca_lung','มะเร็งปอด','ประชากรทั้งหมด']];
const stale=data=>data?.error?`<p class="notice" role="status">ใช้ข้อมูลที่ดึงสำเร็จก่อนหน้า • ${e(data.error)}</p>`:'';
const until=data=>data?.source_date?' • ข้อมูลถึง '+e(formatSourceDate(data.source_date)):'';

function rateCell(tuple){
 const rate=perHundredThousand(tuple);
 return rate===null?muted('ไม่มีข้อมูล'):`<strong>${d1(rate)}</strong><br><small>${n(tuple[0])} คน / ${n(tuple[1])}</small>`;
}
function rateBars(rows,label){
 const max=Math.max(1,...rows.map(r=>r.value??0));
 return `<div class="area-bar-chart" role="img" aria-label="${e(label+' '+rows.map(r=>r.name+' '+(r.value===null?'ไม่มีข้อมูล':d1(r.value))).join(', '))}">${rows.map(r=>`<div class="area-bar-row${r.reference?' area-bar-province':''}" title="${e(r.title)}"><div class="area-bar-name">${e(r.name)}</div><div class="area-bar-track" aria-hidden="true">${r.value===null?'':`<span class="area-bar-fill" style="width:${r.value/max*100}%"></span>`}</div><strong class="area-bar-value">${r.value===null?'ไม่มีข้อมูล':d1(r.value)}</strong></div>`).join('')}</div>`;
}
const table=(heads,rows)=>`<div class="table-wrap province-table"><table><thead><tr>${heads.map(h=>`<th scope="col">${e(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(([name,...cells])=>`<tr><th scope="row">${name}</th>${cells.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

export function renderPrevalence({data,units,year,ownLabel}){
 const loaded=sites.filter(([key])=>data?.[key+'|'+year]?.province);
 const available=loaded.filter(([key])=>key==='ca_lung'||womenOnly(data,key,year));
 const missing=sites.filter(site=>!available.includes(site));
 const gap=missing.length?`<p class="notice" role="status">ยังไม่แสดง${e(missing.map(([,name])=>name).join(' และ '))} ปี ${e(year)} • ${missing.some(site=>loaded.includes(site))?'HDC ปีนี้ใช้ประชากรรวมสองเพศเป็นตัวหาร จึงเทียบกับปีที่ใช้ประชากรหญิงไม่ได้':'HDC ยังไม่มีข้อมูลที่ตรวจสอบได้'}</p>`:'';
 if(!available.length)return gap;
 const several=units.length>1;
 const charts=available.map(([key,name,base])=>{
  const s=data[key+'|'+year],row=(label,tuple,reference=false)=>({name:label,value:perHundredThousand(tuple),reference,title:tuple?`${label} ${n(tuple[0])} คน จาก${base} ${n(tuple[1])} คน`:label+' ไม่มีข้อมูล'});
  return `<section class="cancer-site"><h3>${e(name)}</h3>${rateBars([row(ownLabel,totalOf(units.map(u=>s.units[u.facility_code]))),row('อำเภอเมืองลำปาง',s.district,true),row('จังหวัดลำปาง',s.province,true)],name+' อัตราป่วยต่อแสนคน')}</section>`;
 }).join('');
 const heads=['อัตราต่อแสนคน',ownLabel,'อำเภอเมืองลำปาง','จังหวัดลำปาง',...(several?units.map(u=>u.short_name??u.facility_name):[])];
 const rows=available.map(([key,name,base])=>{
  const s=data[key+'|'+year];
  return [`${e(name)}<br><small>ต่อ${e(base)}</small>`,rateCell(totalOf(units.map(u=>s.units[u.facility_code]))),rateCell(s.district),rateCell(s.province),...(several?units.map(u=>rateCell(s.units[u.facility_code])):[])];
 });
 const lung=[year-1,year,year+1].map(y=>[y,data['ca_lung|'+y]?.province?.[0]]).filter(([,v])=>v>0);
 const values=lung.map(([,v])=>v);
 const jump=lung.length>1&&Math.max(...values)>3*Math.min(...values)?`<p class="notice" role="status">อย่าเทียบข้ามปี • จำนวนผู้ป่วยใน HDC แต่ละปีต่างกันมากจนน่าจะนับคนละวิธี เช่น มะเร็งปอดทั้งจังหวัด ${lung.map(([y,v])=>`ปี ${y} มี ${n(v)} คน`).join(' ')}</p>`:'';
 const latest=data[available[0][0]+'|'+year];
 return `${gap}<div class="cancer-sites">${charts}</div>${table(heads,rows)}${jump}${available.map(([key])=>stale(data[key+'|'+year])).join('')}<p class="subtle">ผู้ป่วยสะสมที่มีชื่ออยู่ในเขตรับผิดชอบ • ไม่ใช่ผู้ป่วยรายใหม่ และไม่ได้ปรับโครงสร้างอายุ • หน่วยที่มีประชากรน้อย ผู้ป่วยต่างกัน 1–2 คนทำให้อัตราเปลี่ยนมาก${until(latest)}</p>`;
}

export function renderHepatitis({data,units,year,ownLabel}){
 const several=units.length>1;
 const cell=tuple=>!tuple?muted('ไม่มีรายงานใน HDC'):`<strong>${n(tuple[2])}</strong> คน<br><small>ผลบวก ${n(tuple[0])}${tuple[0]+tuple[1]?` (${d1(tuple[0]*100/(tuple[0]+tuple[1]))}%)`:''}</small>`;
 const found=[['hepb','ไวรัสตับอักเสบ บี'],['hepc','ไวรัสตับอักเสบ ซี']].map(([key,name])=>[name,calendarDataset(data,key,year)]).filter(([,s])=>s);
 if(!found.length)return '<p>ยังไม่มีข้อมูลคัดกรองไวรัสตับอักเสบในปีที่เลือก</p>';
 const rows=found.map(([name,s])=>{
  const own=units.map(u=>s.units[u.facility_code]),reported=own.filter(Boolean).length;
  return [`${e(name)}<br><small>ปีปฏิทิน ${s.year}${until(s)}</small>`,cell(totalOf(own))+(several&&reported&&reported<units.length?`<br><small>มีรายงาน ${reported}/${units.length} หน่วย</small>`:''),cell(s.province),...(several?own.map(cell):[])];
 });
 const charts=several?found.map(([name,s])=>{const rows=units.map(u=>{const t=s.units[u.facility_code];return {name:u.short_name??u.facility_name,value:t?t[2]:null,text:t?n(t[2])+' คน':'ไม่มีรายงาน'};});return rows.some(r=>r.value!==null)?chartBlock('shield',name,`จำนวนคนที่ได้คัดกรอง ปีปฏิทิน ${s.year}`,bars(rows,'คัดกรอง'+name)):'';}).join(''):'';
 return (charts?`<div class="disease-charts">${charts}</div>`:'')+table(['การคัดกรอง',ownLabel,'จังหวัดลำปาง',...(several?units.map(u=>u.short_name??u.facility_name):[])],rows)+found.map(([,s])=>stale(s)).join('')+'<p class="subtle">HDC นับตามปีปฏิทิน ไม่ใช่ปีงบประมาณ • ร้อยละผลบวกคิดจากผู้ที่มีผลบวกหรือลบ • "ไม่มีรายงานใน HDC" ไม่ได้แปลว่าไม่ได้คัดกรอง อาจยังไม่เข้ารอบประมวลผล</p>';
}

export function renderLiver({data,year}){
 const cell=key=>{const s=calendarDataset(data,key,year);return s?`<strong>${n(s.province[0])}</strong> คน<br><small>ปีปฏิทิน ${s.year}${until(s)}</small>`:muted('ยังไม่มีข้อมูล');};
 return table(['ผู้ป่วยไวรัสตับอักเสบเรื้อรัง','พบมะเร็งตับรายใหม่','เสียชีวิตจากมะเร็งตับ'],[['ชนิด บี',cell('liver_b'),cell('liver_b_death')],['ชนิด ซี',cell('liver_c'),cell('liver_c_death')]])+'<p class="subtle">ยอดรวมจังหวัดลำปาง นับตามหน่วยบริการที่รายงาน ไม่ใช่ที่อยู่ผู้ป่วย</p>';
}
