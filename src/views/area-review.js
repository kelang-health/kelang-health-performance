import {escapeHtml as e} from '../utils/core.js';
import {reviewArea} from '../utils/area-review.js';
import {areaHash} from '../utils/hdc-report-navigation.js';

const names={all:'ทั้งหมด',pass:'ผ่านเกณฑ์',fail:'ยังไม่ผ่าน',wait:'ยังประเมินไม่ได้'};
const fmt=n=>n.toLocaleString('th-TH');
const ratio=n=>n.toLocaleString('th-TH',{minimumFractionDigits:1,maximumFractionDigits:2})+'%';
export function areaReviewHash(state,open){
 const params=new URLSearchParams(areaHash(state).split('?')[1]);
 if(open)params.set('view','review');
 if(state.category&&state.category!=='all')params.set('category',state.category);
 return '#area?'+params;
}
export function reviewNav(state,open){
 return '<nav class="ar-nav" aria-label="มุมมองผลงานพื้นที่">'+[false,true].map(v=>
  '<a '+(open===v?'aria-current="page" ':'')+'href="'+e(areaReviewHash(state,v))+'">'+(v?'ตรวจ KPI กับ J-Report':'สรุปผลงานพื้นที่')+'</a>').join('')+'</nav>';
}
const preciseNames={
 s_child:'ทารกแรกเกิดน้ำหนักต่ำกว่า 2,500 กรัม',
 s_kpi_food:'เด็กอายุต่ำกว่า 6 เดือนกินนมแม่อย่างเดียว',
 s_obesity05:'เด็ก 0–5 ปี มีภาวะเริ่มอ้วนและอ้วน',
 s_kpi_childdev1:'คัดกรองพัฒนาการเด็กอายุ 9, 18, 30, 42 และ 60 เดือน',
 s_kpi_childdev2:'เด็กสงสัยพัฒนาการล่าช้าในกลุ่มที่คัดกรองแล้ว',
 s_kpi_childdev3:'ติดตามเด็กสงสัยพัฒนาการล่าช้าภายใน 30 วัน',
 s_ferrous6_5:'เด็ก 6 เดือน–5 ปี ได้รับยาน้ำเสริมธาตุเหล็ก',
 s_ht_screen_follow:'ติดตามยืนยันกลุ่มสงสัยความดันโลหิตสูงภายใน 1–90 วัน'
};
function reviewRow(r){
 const {k,status,reason,gap,n,d,value,fields,source,small}=r;
 const counts=d?fmt(n)+' / '+fmt(d):'';
 const target=Number(r.goal.slice(1,-1));
 const caution=d&&value!==target&&ratio(value)===ratio(target)?' • ค่าที่แสดงปัดเศษ':'';
 const note=reason||(gap.amount?(gap.reason==='excess'?'เกินเพดาน ':'ขาดอีก ')+fmt(gap.amount)+' ราย เมื่อฐานคงเดิม':'ถึงเกณฑ์แล้ว');
 const track=d?'<span class="ar-track" aria-hidden="true"><i style="width:'+value+'%"></i><b style="left:'+target+'%"></b></span>':'';
 return `<details class="ar-item" data-state="${status}">
 <summary><span class="ar-title">${e(preciseNames[k.table]??k.name)}<small>${e(k.category)} · ${e(r.cycle||'รอเทียบรอบ')}</small></span>
 <span class="ar-value">${d?ratio(value):'—'}<small>${counts}</small></span>
 <span class="ar-goal">${e(r.goal)}${track}</span>
 <span class="ar-effect"><b>${names[status]}</b><small>${e(note)}${small?' · ข้อมูลน้อย':''}${d&&r.pendingDefinition?' · นิยาม HDC รอยืนยัน':''}${d&&k.table==='s_postnatal'?' · เกณฑ์รอบ 12 เดือน':''}${caution}</small></span>
 <span class="ar-chevron" aria-hidden="true">⌄</span></summary>
 <div class="ar-extra"><div><strong>วิธีอ่านผล</strong><p>${e(fields||reason)}${fields&&!reason?' × 100':''}</p>
 ${d?'<p>รวมตัวตั้งและตัวหารจาก '+r.complete+' หน่วยก่อนคิดร้อยละ'+(source?' · วันที่ต้นทาง '+e(source):'')+'</p>':''}
 ${k.table==='s_ht_screen_follow'&&fields?'<p>รายงานเดียวกันมีทั้งสูตร F1 และ F5 จึงพักผลนี้ไว้จนยืนยันประชากรเป้าหมาย</p>':''}
 ${/^s_epi/.test(k.table)&&fields?'<p>รวมเด็กตามเดือนที่ครบอายุในรอบที่เลือก (MM คือเดือน)</p>':''}
 ${k.table==='s_postnatal'&&fields?'<p>รวมยอดรายเดือนในรอบที่เลือก (MM คือเดือน) เกณฑ์ 85% กำหนดสำหรับรอบ 12 เดือน ผลรายไตรมาสใช้ติดตามความก้าวหน้า</p>':''}
 </div><div><strong>แหล่งอ้างอิง</strong><p>J-Report 4.57.0 · ${e(k.table)}</p><code>${e(k.report_id)}</code></div></div>
 </details>`;
}
export function renderReview(kpis,state,context){
 if(+state.year!==2570)return '<div class="ar-box">หน้านี้เทียบเกณฑ์ปี 2570 เท่านั้น กรุณาเลือกปีงบประมาณ 2570 หรือกลับไปดูสรุปผลงานพื้นที่</div>';
 if(!/^(all|q[1-4])$/.test(state.period))return '<div class="ar-box">เลือกรอบสะสมปีงบประมาณหรือไตรมาส 1–4 เพื่อเทียบกับ J-Report</div>';
 const items=reviewArea(kpis,state),totals={all:items.length,pass:0,fail:0,wait:0};
 for(const item of items)totals[item.status]++;
 const assessed=totals.pass+totals.fail;
 const rate=assessed?100*totals.pass/assessed:0;
 const cards=Object.keys(names).map(key=>`<button type="button" class="ar-card" data-ar="${key}" aria-pressed="${key==='all'}"><i aria-hidden="true"></i><span>${names[key]}<strong>${totals[key]}</strong></span></button>`).join('');
 const order={fail:0,pass:1,wait:2};
 return `<section class="ar" aria-label="เทียบผลงานกับ J-Report">
 <div class="ar-top"><div><h2>ผลประเมินตามเกณฑ์ J-Report</h2><p>${e(context)}</p></div>
 <div class="ar-rate"><div><strong>${assessed?ratio(rate):'—'}</strong> ${assessed?'ผ่าน '+totals.pass+' จาก '+assessed+' ตัวที่ประเมินได้':'ยังไม่มีตัวชี้วัดที่ประเมินได้ในรอบนี้'}</div>
 <div aria-hidden="true"><i style="width:${rate}%"></i></div></div></div>
 <div class="ar-cards" role="group" aria-label="กรองตามสถานะ">${cards}</div>
 <div class="ar-box"><div class="ar-controls"><h3 aria-live="polite">ตัวชี้วัดทั้งหมด · ${items.length}</h3>
 <label>ค้นหา KPI <input type="search" placeholder="ชื่อหรือหมวดงาน" autocomplete="off"></label></div>
 <div class="ar-head" aria-hidden="true"><span>ตัวชี้วัด / รอบประเมิน</span><span>ผลงาน / ฐาน</span><span>เกณฑ์</span><span>สถานะและส่วนต่าง</span></div>
 ${items.sort((a,b)=>order[a.status]-order[b.status]).map(reviewRow).join('')}
 <p class="ar-empty" ${items.length?'hidden':''}>ไม่พบตัวชี้วัดที่ตรงกับตัวกรอง</p></div>
 <p class="ar-foot">ผลสะสมตามข้อมูลที่มี ยังไม่ใช่ข้อสรุปสิ้นปี · เลือกแถวเพื่อดูสูตร · เส้นดำแสดงเกณฑ์ · ใช้ค่าก่อนปัดเศษ · ตัวหารต่ำกว่า 30 แสดงคำเตือน<br>คำนวณจากข้อมูล HDC ใน KHP โดยอ้างอิงเกณฑ์และรอบของ J-Report 4.57.0 เฉพาะรายการที่เทียบได้</p></section>`;
}
export function filterReview(event){
 const root=event.target.closest('.ar');
 if(!root)return;
 const button=event.target.closest('[data-ar]');
 if(event.type==='click'?!button:!event.target.matches('input[type=search]'))return;
 if(button)root.querySelectorAll('[data-ar]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
 const key=root.querySelector('[aria-pressed=true]').dataset.ar;
 const query=root.querySelector('input').value.trim().toLowerCase();
 let count=0;
 for(const row of root.querySelectorAll('.ar-item')){
  row.hidden=!(key==='all'||row.dataset.state===key)||!row.querySelector('.ar-title').textContent.toLowerCase().includes(query);
  if(!row.hidden)count++;
 }
 root.querySelector('h3').textContent='ตัวชี้วัด'+names[key]+' · '+count;
 root.querySelector('.ar-empty').hidden=count!==0;
}
