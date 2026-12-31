import {escapeHtml as e,formatSourceDate} from '../utils/core.js';
import {totalOf} from '../utils/ncd-cycle.js?v=1.191';
import {icon} from '../utils/ui-icons.js?v=1.192';
import {bars,chartBlock} from '../charts/report-bars.js?v=1.193';

const n=value=>value.toLocaleString('th-TH');
const pct=(part,base)=>base>0?(part*100/base).toLocaleString('th-TH',{minimumFractionDigits:1,maximumFractionDigits:1})+'%':'—';
export const needed=(goal,done,target)=>Math.max(0,Math.ceil(goal*target/100-1e-9)-done);

// Goals are the ones J-Report uses for this report. result/target are the first two numbers of each measure.
export const cycleIndicators=[
 {key:'dm_screen',label:'คัดกรองเบาหวาน อายุ 35 ปีขึ้นไป',short:'คัดกรอง DM',goal:90},
 {key:'ht_screen',label:'คัดกรองความดันโลหิตสูง อายุ 35 ปีขึ้นไป',short:'คัดกรอง HT',goal:90},
 {key:'predm',label:'กลุ่มเสี่ยงเบาหวานปีก่อน ได้ตรวจน้ำตาลซ้ำ',short:'ตรวจซ้ำกลุ่มเสี่ยง'},
 {key:'dm_confirm',label:'สงสัยป่วยเบาหวาน ได้ตรวจยืนยัน',short:'ยืนยัน DM',goal:70},
 {key:'ht_confirm',label:'สงสัยป่วยความดัน ได้ติดตามยืนยัน',short:'ยืนยัน HT',goal:80},
 {key:'dm_visit',label:'ผู้ป่วยเบาหวานมารักษาต่อเนื่อง',short:'DM รักษาต่อเนื่อง',goal:90},
 {key:'dm_control',label:'เบาหวานคุมน้ำตาลได้ดี',short:'DM คุมได้',goal:40},
 {key:'ht_control',label:'ความดันโลหิตคุมได้ดี',short:'HT คุมได้',goal:60},
 {key:'a1c',label:'เบาหวาน ตรวจ HbA1c',short:'HbA1c'},
 {key:'ldl',label:'เบาหวาน ตรวจไขมัน LDL',short:'LDL',goal:65},
 {key:'kidney',label:'เบาหวาน ตรวจไต',short:'ไต'},
 {key:'eye',label:'เบาหวาน ตรวจจอตา',short:'จอตา'},
 {key:'foot',label:'เบาหวาน ตรวจเท้า',short:'เท้า'}
];

const none='<span class="subtle">ไม่มีข้อมูล</span>';
const toneIcons={good:'check',warn:'info',bad:'alert'};
function box(label,value,{tone='',note=''}={}){
 return `<div class="cycle-box${tone?' '+tone:''}"><span>${tone?icon(toneIcons[tone]):''}${e(label)}</span><strong>${value===null||value===undefined?none:n(value)}</strong>${note?`<small>${e(note)}</small>`:''}</div>`;
}
const flow=(...boxes)=>`<div class="cycle-flow">${boxes.join('')}</div>`;

// published(table) is false when staff have hidden the KPI built on that report.
export function cycleView({model,units,year,ownLabel,inProgress,published=()=>true,tables}){
 const measures={...model,a1c:{...model.dm_control,units:Object.fromEntries(Object.entries(model.dm_control.units).map(([code,t])=>[code,[t[2],t[1]]]))}};
 const shown=key=>published(tables[key==='a1c'?'dm_control':key]);
 const tuple=(key,code)=>shown(key)?measures[key].units[code]??null:null;
 const total=key=>totalOf(units.map(u=>tuple(key,u.facility_code)));
 const reported=key=>units.filter(u=>tuple(key,u.facility_code)).length;
 const gap=(...keys)=>{const short=keys.filter(k=>{const r=reported(k);return r>0&&r<units.length;});return short.length?`<p class="notice" role="status">บางหน่วยไม่มีข้อมูล ยอดรวมจึงนับเฉพาะหน่วยที่มีรายงาน</p>`:'';};
 const pair=(key,done,todo)=>{const t=total(key);return [box(todo,t?t[1]-t[0]:null,{tone:'bad',note:t?'จาก '+n(t[1])+' คน':''}),box(done,t?.[0],{tone:'good',note:t?pct(t[0],t[1]):''})];};

 const pop=total('pop'),all=pop&&pop.reduce((s,v)=>s+v,0);
 const age=index=>[pop?.[index],{note:pop?pct(pop[index],all):''}];
 const screening=(key,name)=>{
  const t=total(key),rest=t?t[0]-t[2]-t[3]-t[4]:0;
  return `<h4>${name}</h4>`+flow(
   box('ยังไม่คัดกรอง',t?t[1]-t[0]:null,{tone:'bad',note:t?'จากเป้าหมาย '+n(t[1])+' คน':''}),
   box('คัดกรองแล้ว ปกติ',t?.[2],{tone:'good'}),box('กลุ่มเสี่ยง',t?.[3],{tone:'warn'}),box('สงสัยป่วย',t?.[4],{tone:'bad'}))
   +(rest>0?`<p class="subtle">คัดกรองแล้วแต่ HDC ไม่ระบุผลอีก ${n(rest)} คน</p>`:'');
 };
 const control=(key,name,missing)=>{
  const t=total(key);
  return `<h4>${name}</h4>`+flow(box(missing,t?t[1]-t[2]:null,{tone:'bad',note:t?'จากผู้ป่วย '+n(t[1])+' คน':''}),
   box('มีผลตรวจ คุมได้',t?.[0],{tone:'good',note:t?pct(t[0],t[2])+' ของผู้มีผลตรวจ':''}),box('มีผลตรวจ คุมไม่ได้',t?t[2]-t[0]:null,{tone:'warn'}));
 };
 const checks=['a1c','ldl','kidney','eye','foot'].map(key=>{const {label}=cycleIndicators.find(i=>i.key===key);return `<div class="cycle-pair"><h4>${e(label.replace('เบาหวาน ',''))}</h4>${flow(...pair(key,'ตรวจแล้ว','ยังไม่พบผลตรวจ'))}</div>`;}).join('');
 const section=(title,note,body)=>`<section class="cycle-step"><h3>${e(title)}</h3><p class="subtle">${e(note)}</p>${body}</section>`;

 const steps=section('1. ประชากรเป้าหมาย','คนในเขตรับผิดชอบ อายุ 15 ปีขึ้นไป • แบ่งช่วงอายุตามรายงาน HDC',
   flow(box('รวม 15 ปีขึ้นไป',all),box('15–39 ปี',...age(0)),box('40–59 ปี',...age(1)),box('60 ปีขึ้นไป',...age(2)))+gap('pop'))
  +section('2–3. คัดกรองและจำแนกกลุ่มเสี่ยง','ผู้ที่ยังไม่ป่วย อายุ 35 ปีขึ้นไป • แยกนับแต่ละโรค',screening('dm_screen','เบาหวาน')+screening('ht_screen','ความดันโลหิตสูง')+gap('dm_screen','ht_screen'))
  +section('4. ติดตามกลุ่มเสี่ยงและกลุ่มสงสัยป่วย','ยังไม่ติดตาม เทียบกับติดตามแล้ว',
   `<div class="cycle-pairs"><div class="cycle-pair"><h4>กลุ่มเสี่ยงเบาหวานปีก่อน</h4>${flow(...pair('predm','ตรวจซ้ำแล้ว','ยังไม่ตรวจซ้ำ'))}</div><div class="cycle-pair"><h4>สงสัยป่วยเบาหวาน</h4>${flow(...pair('dm_confirm','ยืนยันแล้ว','ยังไม่ยืนยัน'))}</div><div class="cycle-pair"><h4>สงสัยป่วยความดัน</h4>${flow(...pair('ht_confirm','ยืนยันแล้ว','ยังไม่ยืนยัน'))}</div></div>`+gap('predm','dm_confirm','ht_confirm'))
  +section('5–6. ผู้ป่วยในเขตและผู้ป่วยรายใหม่','ผู้ที่เป็นทั้งสองโรคนับอยู่ในทั้งสองช่อง จึงห้ามบวกกัน',
   flow(box('ผู้ป่วยเบาหวาน',total('dm_control')?.[1]),box('ผู้ป่วยความดัน',total('ht_control')?.[1]),box('เบาหวานรายใหม่',total('dm_new')?.[0],{tone:'warn'}),box('ความดันรายใหม่',total('ht_new')?.[0],{tone:'warn'}))+gap('dm_control','ht_control','dm_new','ht_new'))
  +section('7. การรักษาและควบคุมโรค','ผู้ป่วยในเขต ไม่ว่ารักษาที่ใด',control('dm_control','เบาหวาน','ยังไม่มีผล HbA1c')+control('ht_control','ความดันโลหิตสูง','ยังไม่มีผลวัดตามเกณฑ์')
   +`<div class="cycle-pair"><h4>เบาหวาน มารักษาต่อเนื่อง</h4>${flow(...pair('dm_visit','ต่อเนื่อง','ยังไม่ครบเกณฑ์'))}</div>`+gap('dm_control','ht_control','dm_visit'))
  +section('8. การตรวจประจำปีของผู้ป่วยเบาหวาน','ยังไม่พบผลตรวจ หมายถึงยังไม่มีผลใน HDC บางคนอาจตรวจแล้วแต่ยังไม่ส่งข้อมูล',`<div class="cycle-pairs">${checks}</div>`+gap('a1c','ldl','kidney','eye','foot'));

 const rows=cycleIndicators.filter(i=>shown(i.key)).map(({key,label,goal})=>{
  const t=total(key),m=measures[key],more=t&&goal?needed(goal,t[0],t[1]):null;
  return `<tr><th scope="row">${e(label)}</th><td>${goal?goal+'%':'—'}</td><td>${t?n(t[0])+' / '+n(t[1]):none}</td><td><strong>${t?pct(t[0],t[1]):'—'}</strong></td><td>${more===null?'—':more?n(more):'<span class="badge pass">ถึงเป้า</span>'}</td><td>${m.date?e(formatSourceDate(m.date))+(m.stale?'<br><small>ข้อมูลล่าสุดที่มี</small>':''):'—'}</td></tr>`;
 }).join('');
 const charted=cycleIndicators.filter(i=>shown(i.key)).map(({key,label,goal})=>{const t=total(key),rate=t&&t[1]>0?t[0]*100/t[1]:null;return {name:label,value:rate,goal,text:rate===null?'ไม่มีข้อมูล':pct(t[0],t[1]),title:t?`${label} ${n(t[0])} จาก ${n(t[1])} คน${goal?` เป้า ${goal}%`:''}`:undefined};});
 const chart=charted.some(r=>r.value!==null)?chartBlock('target','ผลงานเทียบเป้า','ร้อยละ • เส้นประคือเป้าของแต่ละรายการ รายการที่ไม่มีเส้นคือไม่มีเป้า',bars(charted,'ผลงาน NCD เทียบเป้า',null,{max:Math.max(100,...charted.map(r=>r.value??0))})):'';
 const unitRows=units.length>1?`<h3>เทียบรายหน่วยบริการ (ร้อยละ)</h3><div class="table-wrap province-table"><table><thead><tr><th scope="col">หน่วยบริการ</th>${cycleIndicators.filter(i=>shown(i.key)).map(i=>`<th scope="col">${e(i.short)}</th>`).join('')}</tr></thead><tbody>${units.map(u=>`<tr><th scope="row">${e(u.short_name??u.facility_name)}</th>${cycleIndicators.filter(i=>shown(i.key)).map(i=>{const t=tuple(i.key,u.facility_code);return `<td>${t?`<strong>${pct(t[0],t[1])}</strong><br><small>${n(t[0])} / ${n(t[1])}</small>`:'—'}</td>`;}).join('')}</tr>`).join('')}</tbody></table></div>`:'';
 return {
  steps:`<p class="subtle">${e(ownLabel)} • ปีงบประมาณ ${e(year)}${inProgress?' • ยอดสะสมระหว่างปี':''} • ไม่ขึ้นกับตัวกรองช่วงเวลา</p>${steps}`,
  table:`${chart}<div class="table-wrap province-table"><table><thead><tr><th scope="col">ตัวชี้วัด</th><th scope="col">เป้า</th><th scope="col">ผลงาน / เป้าหมาย (คน)</th><th scope="col">ร้อยละ</th><th scope="col">ต้องได้เพิ่ม (คน)</th><th scope="col">ข้อมูล ณ</th></tr></thead><tbody>${rows}</tbody></table></div><p class="subtle">เป้าเป็นชุดเดียวกับรายงาน NCD ครบวงจรของ J-Report ใช้วางแผนงาน ไม่ใช่ผลตัดสิน KPI${inProgress?' • ยอด LDL ช่วงต้นปีงบอาจสูงกว่าการตรวจอื่นมาก ควรตรวจสอบก่อนใช้สรุปผล':''}</p>${unitRows}`
 };
}
