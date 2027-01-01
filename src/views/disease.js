import {escapeHtml as e,formatSourceDate} from '../utils/core.js';
import {icon} from '../utils/ui-icons.js?v=1.196';
import {bars} from '../charts/report-bars.js?v=1.193';
import {diseaseReports,measure,neededForProvince,nextSteps,SMALL_BASE,topics,yearJump} from '../utils/disease.js?v=1.196';

const n=v=>v.toLocaleString('th-TH');
const d1=v=>v.toLocaleString('th-TH',{minimumFractionDigits:1,maximumFractionDigits:1});
const muted=text=>`<span class="subtle">${e(text)}</span>`;
const none=muted('ไม่มีข้อมูล'),withheld=muted('ไม่แสดง');
// undefined: HDC has no report. null: withheld because it would reveal a number below 5.
const val=v=>typeof v==='number'?n(v):v===undefined?none:v===null?withheld:e(v);
const unitOf=ind=>ind.per===1000?' ต่อพันคน':ind.times?' ครั้งต่อ 100 คน':'%';
const pairText=(m,ind)=>`${typeof m.a==='number'?n(m.a):m.a??'ไม่แสดง'} ${ind.times?'ครั้ง ในผู้ป่วย':'จาก'} ${typeof m.b==='number'?n(m.b):m.b??'ไม่แสดง'} คน`;
const unitName=u=>u.short_name??u.facility_name;
export const topicIcons={kidney:'kidney',stroke:'brain',mental:'mind',copd:'lungs',heart:'heart'};
export const reportUrl=name=>'https://hdc.moph.go.th/lpg/public/standard-report-detail/'+diseaseReports[name].report_id;

function cell(tuple,ind){
 const m=measure(tuple,ind);
 if(m.a===undefined)return none;
 const pair=`${val(m.a)}${ind.times&&m.a!==null?' ครั้ง':''} / ${val(m.b)}${ind.times&&m.b!==null?' คน':''}`;
 if(m.rate===null)return pair;
 return m.small?`${pair}<br><small>ฐานต่ำกว่า ${SMALL_BASE} คน</small>`:`<strong>${d1(m.rate)}${unitOf(ind)}</strong><br><small>${pair}</small>`;
}
const table=(heads,rows,own)=>`<div class="table-wrap province-table"><table><thead><tr>${heads.map(h=>`<th scope="col">${e(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(([name,...cells],i)=>`<tr${i===own?' class="province-own"':''}><th scope="row">${name}</th>${cells.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
// rows: {name,value,text,title,reference,quiet}. line: value of the province, drawn as a dashed mark on every row.
const card=(name,label,value,note='')=>`<div class="disease-card"><span class="disease-icon">${icon(name)}</span><div><span>${e(label)}</span><strong>${value}</strong>${note?`<small>${note}</small>`:''}</div></div>`;
const list=items=>`<ul class="disease-notes">${items.map(i=>`<li>${i}</li>`).join('')}</ul>`;

const methods={
 kidney:['ผู้ป่วยแยกระยะ นับคนไทยในเขตที่มีรหัสโรคไตจากการรับบริการในปีนั้นและมีค่า eGFR แบ่งระยะจากค่าครั้งสุดท้าย คนที่ยังไม่มีค่า eGFR ไม่อยู่ในยอดนี้','คัดกรองไต นับผู้ป่วยเบาหวานหรือความดันที่ยังไม่เคยวินิจฉัยโรคไต','ACEi/ARB และ eGFR นับตามโรงพยาบาลที่รักษา HDC จึงไม่มียอดของหน่วยเรา ค่า eGFR ระดับอำเภอมาจากโรงพยาบาลเพียงแห่งเดียว','เป้า HDC แสดงเพื่ออ้างอิง ไม่ใช้ตัดสินผ่านหรือไม่ผ่าน','ระยะโรครายหน่วยที่มี 1–4 คนแสดง <5 และซ่อนบางช่องเป็น "ไม่แสดง" เพื่อไม่ให้ลบย้อนหาได้'],
 stroke:['ผู้ป่วยสะสม นับรหัส I60–I69 ในเขตรับผิดชอบ รวมผู้ป่วยเก่า อัตราไม่ได้ปรับโครงสร้างอายุ','LDL นับเฉพาะสมองขาดเลือด (I63) ส่วนบุหรี่นับ I60–I69 ด้วยเกณฑ์อีกชุด จำนวนผู้ป่วยของแต่ละรายงานจึงไม่เท่ากันและนำมาลบกันไม่ได้','การเลิกบุหรี่ยังประเมินไม่ได้ เพราะสูตรของ HDC กำหนดให้วันเดียวกันอยู่ทั้งไตรมาส 1–2 และ 3–4 ผลจึงเป็น 0 ทุกแห่งแม้ครบปี','ผู้ป่วยแยกกลุ่มอายุแสดงเฉพาะยอดรวมทุกหน่วย เพราะบางหน่วยมีเพียง 1–4 คน'],
 mental:['ผลคัดกรอง 2Q, 9Q และ ST-5 ไม่ใช่การวินิจฉัยโรค','2Q ของผู้ป่วยโรคเรื้อรังอายุ 15–59 ปี HDC นับเฉพาะรหัส 1B130 และ 1B131 และไม่แยกฐานตามอายุ จึงแสดงเป็นจำนวนคน','ผู้ป่วยหนึ่งคนรักษาได้หลายแห่ง ยอดคนที่รักษาที่หน่วยจึงรวมข้ามหน่วยไม่ได้ ส่วนยอดที่อยู่ในเขตรวมได้','การรักษาต่อเนื่องนับผู้ที่มาครั้งแรกช่วงตุลาคมถึงกุมภาพันธ์ แล้วมีการรักษาซ้ำภายใน 6 เดือน ช่วงต้นปีงบจึงยังต่ำ','จำนวน 1–4 คนรายหน่วยแสดง <5 และซ่อนตัวเลขที่ใช้ลบย้อนหาได้เป็น "ไม่แสดง"'],
 copd:['ผู้ป่วยสะสม นับคนไทยในเขตรับผิดชอบที่มีรหัส J44 รวมผู้ป่วยเก่า อัตราไม่ได้ปรับโครงสร้างอายุ','การกำเริบ นับครั้งที่ไปโรงพยาบาลด้วยรหัส J440 หรือ J441 เป็นโรคหลัก หนึ่งคนกำเริบได้หลายครั้ง อัตราจึงเกิน 100 ได้','ฐานของการกำเริบ คือผู้ป่วยในเขตอายุ 40 ปีขึ้นไปที่มารักษาด้วยโรคนี้เป็นโรคหลักในปีนั้น เป็นคนละชุดกับผู้ป่วยสะสม หน่วยที่ไม่มีผู้ป่วยตามเกณฑ์จะไม่มีข้อมูลในรายงาน','หน้ารายงานของ HDC มียอดกำเริบสองชุด หน้านี้ใช้ชุดผู้ป่วยในเขตรับผิดชอบ ไม่ใช่ชุดที่นับตามโรงพยาบาลที่รักษา','การกำเริบสะสมตั้งแต่ต้นปีงบ ปีที่ยังไม่จบจึงเทียบกับปีเต็มไม่ได้','HDC ประมวลปีเก่าใหม่แล้วยอดผู้ป่วยสะสมเปลี่ยนได้มาก จึงไม่แสดงแนวโน้มข้ามปี','ยอดกำเริบรายหน่วยที่เป็น 1–4 แสดง <5 และผู้ป่วยแยกกลุ่มอายุแสดงเฉพาะยอดรวมทุกหน่วย'],
 heart:['ผู้ป่วยสะสม นับคนไทยในเขตรับผิดชอบที่มีรหัส I00–I09, I20–I28 หรือ I30–I52 รวมผู้ป่วยเก่า อัตราไม่ได้ปรับโครงสร้างอายุ','รหัสชุดนี้กว้างกว่าโรคหลอดเลือดหัวใจตีบ เพราะรวมโรคลิ้นหัวใจ หัวใจเต้นผิดจังหวะ และหัวใจล้มเหลวด้วย แต่ไม่รวมความดันโลหิตสูงและหลอดเลือดสมอง','รายงานนี้มีเฉพาะจำนวนผู้ป่วย จึงยังตอบไม่ได้ว่าผู้ป่วยได้รับการดูแลหรือควบคุมโรคได้เท่าไร','HDC ประมวลปีเก่าใหม่แล้วยอดผู้ป่วยสะสมเปลี่ยนได้มาก จึงไม่แสดงแนวโน้มข้ามปี','ผู้ป่วยแยกกลุ่มอายุแสดงเฉพาะยอดรวมทุกหน่วย เพราะบางหน่วยมีเพียง 1–4 คน']
};

// Returns the page as [title, html, description] panels.
export function diseaseView({data,topic,units,allUnits,year,ownLabel,inProgress,shown=()=>true}){
 const several=units.length>1,own=s=>s&&(several?s.own??undefined:s.units[units[0].facility_code]);
 const set=name=>shown(diseaseReports[name].table)?data?.[name+'|'+year]:undefined;
 const at=(name,i)=>own(set(name))?.[i];
 const indicators=topics[topic].indicators.filter(i=>shown(diseaseReports[i.report].table));
 if(!indicators.some(i=>set(i.report)))return [[topics[topic].label,'<p>ยังไม่มีข้อมูล HDC ของปีงบประมาณที่เลือก</p>']];
 const people=v=>typeof v==='number'?n(v)+' <small>คน</small>':val(v);
 const share=key=>{const ind=indicators.find(i=>i.key===key);if(!ind)return ['ไม่แสดง',''];const m=measure(own(set(ind.report)),ind);return m.rate===null||m.small?[m.a===undefined?none:`${val(m.a)} / ${val(m.b)}`,'']:[d1(m.rate)+unitOf(ind),`${n(m.a)} จาก ${n(m.b)} คน`];};

 const cards={
  kidney:()=>{const s=own(set('ckd_stage')),late=s&&(typeof s[3]==='number'&&typeof s[4]==='number'?s[3]+s[4]:null);
   return card('users','ผู้ป่วยไตเรื้อรังที่มีค่า eGFR',people(s?.[5]),'มารับบริการในปีนี้')+card('alert','ในจำนวนนี้ ระยะ 4–5',people(late))+card('kidney','คัดกรองไตแล้ว',...share('ckd_screen'))+card('info','คัดกรองแล้วพบผิดปกติ',...share('ckd_found'));},
  stroke:()=>card('users','ผู้ป่วยหลอดเลือดสมองสะสม',people(at('stroke',5)))+card('brain','อัตราป่วย',...share('stroke_rate'))+card('check','สมองขาดเลือด ได้ตรวจ LDL',...share('ldl_test'))+card('target','ตรวจแล้ว LDL ต่ำกว่า 100',...share('ldl_ok')),
  mental:()=>card('mind','ผู้สูงอายุได้คัดกรอง 2Q',...share('q2_old'))+card('info','ผล 2Q ผิดปกติ',people(at('q2_old',2)),'ไม่ใช่การวินิจฉัย')+card('users','ผู้ป่วยจิตเภทในเขต',people(at('f20',1)),'สะสม')+card('users','ผู้ป่วยซึมเศร้าในเขต',people(at('f3',1)),'สะสม'),
  copd:()=>card('users','ผู้ป่วยปอดอุดกั้นเรื้อรังสะสม',people(at('copd',5)))+card('lungs','อัตราป่วย',...share('copd_rate'))+card('clinic','มารักษาด้วยโรคนี้ในปีนี้',people(at('copd_ex',1)),'อายุ 40 ปีขึ้นไป')+card('alert','กำเริบจนไปโรงพยาบาล',typeof at('copd_ex',0)==='number'?n(at('copd_ex',0))+' <small>ครั้ง</small>':val(at('copd_ex',0)),'หนึ่งคนมีได้หลายครั้ง'),
  heart:()=>card('heart','ผู้ป่วยโรคหัวใจและหลอดเลือดสะสม',people(at('heart',5)))+card('info','อัตราป่วย',...share('heart_rate'))+(several?card('users','ในจำนวนนี้ อายุ 60 ปีขึ้นไป',people(at('heart',4))):'')
 }[topic]();

 const jumps={kidney:[['ckd_stage',5,'ผู้ป่วยไต']],stroke:[['stroke',5,'ผู้ป่วยหลอดเลือดสมอง']],mental:[['f20',1,'ผู้ป่วยจิตเภทในเขต'],['f3',1,'ผู้ป่วยซึมเศร้าในเขต']],copd:[['copd',5,'ผู้ป่วยปอดอุดกั้นเรื้อรัง']],heart:[['heart',5,'ผู้ป่วยโรคหัวใจและหลอดเลือด']]}[topic]
  .filter(([name])=>set(name)).map(([name,i,label])=>[label,yearJump(data,name,i,year,own)]).filter(([,j])=>j)
  .map(([label,j])=>`<p class="notice" role="status">อย่าเทียบข้ามปี • ${e(label)} ${j.map(([y,v])=>`ปี ${y} มี ${n(v)} คน`).join(' ')} ${topic==='kidney'?'เพราะ HDC นับจากผู้ที่มารับบริการในปีนั้น ปีที่ยังไม่จบจึงต่ำกว่าเสมอ':'ต่างกันเกิน 2 เท่า อาจเกิดจากการประมวลผลใหม่'}</p>`).join('');
 const stale=[...new Set(Object.keys(diseaseReports).filter(k=>indicators.some(i=>i.report===k)&&set(k)?.error))].length?'<p class="notice" role="status">บางรายงานดึงรอบล่าสุดไม่สำเร็จ จึงใช้ข้อมูลเดิม ดูวันที่ในตาราง</p>':'';
 const watched=indicators.some(i=>i.watch);
 const steps=nextSteps({data,topic,units,year,inProgress,shown:i=>shown(diseaseReports[i.report].table)});
 const todo=steps.length?`<ol class="disease-steps">${steps.map(s=>`<li>${icon(s.startsWith('ควรตรวจสอบ')?'info':'near')}<span>${e(s)}</span></li>`).join('')}</ol>`:`<p>${watched?'ไม่มีรายการที่ต้องตรวจสอบในข้อมูลชุดนี้':'ไม่มีตัวชี้วัดที่ต่ำกว่าจังหวัดในข้อมูลชุดนี้'}</p>`;

 const rows=indicators.map(ind=>{
  const s=set(ind.report),mine=own(s),m=measure(mine,ind),pv=measure(s?.province,ind);
  const reported=s?units.filter(u=>s.units[u.facility_code]).length:0;
  const abnormal=ind.key==='q9_old'?units.map(u=>set('q2_old')?.units[u.facility_code]?.[2]):null;
  const noOne=abnormal?.length&&abnormal.every((v,i)=>v===0||s?.units[units[i].facility_code]);
  let mineCell=ind.wide?muted('ไม่มีรายงานระดับหน่วย'):cell(mine,ind);
  if(!ind.wide&&s&&noOne&&!reported)mineCell=muted('ไม่มีผู้ที่ต้องประเมิน');
  else if(!ind.wide&&several&&reported&&reported<units.length)mineCell+=`<br><small>มีข้อมูล ${reported}/${units.length} หน่วย${noOne?' ที่เหลือไม่มีผู้ที่ต้องประเมิน':''}</small>`;
  const diff=m.rate!==null&&!m.small&&pv.rate!==null?Math.round((m.rate-pv.rate)*10)/10+0:null;
  return [`${e(ind.label)}${ind.goal?`<br><small>เป้า HDC ${ind.goal}%</small>`:''}${ind.note?`<br><small>${e(ind.note)}</small>`:''}`,mineCell,cell(s?.district??undefined,ind),cell(s?.province??undefined,ind),
   diff===null?'—':(diff>0?'+':'')+d1(diff)+(ind.per===1000||ind.times?unitOf(ind):' จุด'),
   s?`${e(formatSourceDate(s.source_date))}<br><a href="${reportUrl(ind.report)}" target="_blank" rel="noopener">รายงาน HDC</a>`:'—'];
 });
 const indicatorTable=table(['ตัวชี้วัด',ownLabel,'อำเภอเมืองลำปาง','จังหวัดลำปาง','ต่างจากจังหวัด','ประมวลผล'],rows)+'<p class="subtle">ผลงาน / ฐาน เป็นจำนวนคน'+(indicators.some(i=>i.times)?' ยกเว้นการกำเริบที่นับเป็นครั้ง':'')+' • ยอดรวมหน่วยคิดจากผลรวมผลงานหารผลรวมฐาน • ยอดอำเภอรวมหน่วยของเทศบาลด้วย</p>';

 const charts=indicators.filter(i=>i.chart&&set(i.report)&&(!i.times||allUnits.some(u=>{const m=measure(set(i.report).units[u.facility_code],i);return m.rate!==null&&!m.small;}))).map(ind=>{
  const s=set(ind.report),pv=measure(s.province,ind);
  const row=(name,tuple,reference)=>{const m=measure(tuple,ind),plain=m.a===undefined?'ไม่มีข้อมูล':pairText(m,ind);
   return {name,value:m.small?null:m.rate,text:m.rate===null||m.small?plain:d1(m.rate)+(ind.per===1000||ind.times?'':'%'),title:name+' '+plain,reference,quiet:m.small};};
  return `<section class="cancer-site"><h3>${e(ind.label)}</h3><p class="subtle">${ind.per===1000?'คนต่อประชากรพันคน':ind.times?'ครั้งต่อผู้ป่วย 100 คน':'ร้อยละ'} • เส้นประคือจังหวัด • ฐานต่ำกว่า ${SMALL_BASE} คนแสดงเฉพาะจำนวน</p>${bars([...allUnits.map(u=>row(unitName(u)+(several||u.facility_code!==units[0].facility_code?'':' (ที่เลือก)'),s.units[u.facility_code])),row('จังหวัดลำปาง',s.province,true)],ind.label,pv.rate)}</section>`;
 }).join('');
 const perUnit=indicators.filter(i=>!i.wide);
 const unitRows=allUnits.map(u=>[e(unitName(u)),...perUnit.map(ind=>{
  const s=set(ind.report),t=s?.units[u.facility_code],m=measure(t,ind);
  if(ind.key==='q9_old'&&!t&&set('q2_old')?.units[u.facility_code]?.[2]===0)return muted('ไม่มีผู้ที่ต้องประเมิน');
  const need=ind.work&&!m.small?neededForProvince(m,measure(s?.province,ind)):null;
  return cell(t,ind)+(need===null?'':need?`<br><small class="disease-need">เพิ่มอีก ${n(need)} คน</small>`:'<br><small>ไม่ต่ำกว่าจังหวัด</small>');
 })]);
 const compare=`<div class="disease-charts">${charts}</div>${table(['หน่วยบริการ',...perUnit.map(i=>i.label)],unitRows,several?-1:allUnits.findIndex(u=>u.facility_code===units[0].facility_code))}<p class="subtle">${watched?'':'"เพิ่มอีก" คือจำนวนคนที่ต้องทำเพิ่มเพื่อให้ได้สัดส่วนเท่าจังหวัดในข้อมูลชุดนี้ ไม่ใช่เป้าหมายทางการ • '}ฐานต่ำกว่า ${SMALL_BASE} คนไม่นำมาเทียบ</p>`;

 const byAge=(report,disease)=>{const s=set(report),t=s?.own,all='รวม '+allUnits.length+' หน่วย';if(!t)return [];
   const ages=['ต่ำกว่า 15 ปี','15–39 ปี','40–49 ปี','50–59 ปี','60 ปีขึ้นไป'],rate=(x,i)=>measure(x,{a:i,b:6+i,per:1000});
   const chart=bars(ages.flatMap((name,i)=>[[all,t,false],['จังหวัด',s.province,true]].map(([who,x,reference])=>{const m=rate(x,i);return {name:name+' • '+who,value:m.rate,text:m.rate===null?(m.a??'ไม่แสดง')+(m.a==='<5'?' คน':''):d1(m.rate),reference};})),'ผู้ป่วย'+disease+'ต่อประชากรพันคน ตามกลุ่มอายุ');
   const c=(x,i)=>{const m=rate(x,i);return m.rate===null?`${val(m.a)} / ${val(m.b)}`:`<strong>${d1(m.rate)}</strong><br><small>${n(m.a)} / ${n(m.b)}</small>`;};
   return [['อัตราป่วย'+disease+'ตามกลุ่มอายุ',`<p class="subtle">ผู้ป่วยต่อประชากรพันคนในกลุ่มอายุเดียวกัน • ${all}</p>${chart}${table(['กลุ่มอายุ',all,'อำเภอเมืองลำปาง','จังหวัดลำปาง'],ages.map((name,i)=>[name,c(t,i),c(s.district,i),c(s.province,i)]))}`]];};
 const extra={
  kidney(){const s=set('ckd_stage'),t=own(s);if(!s)return [];
   const names=[1,2,3,4,5].map(i=>'ระยะ '+i);
   const chart=t?bars(names.map((name,i)=>({name,value:typeof t[i]==='number'?t[i]:null,text:typeof t[i]==='number'?n(t[i])+' คน':t[i]??'ไม่แสดง'})),'ผู้ป่วยไตแยกระยะ'):'<p>ไม่มีข้อมูล</p>';
   return [['ผู้ป่วยไตเรื้อรังแยกระยะ',`<p class="subtle">${e(ownLabel)} • ยิ่งระยะสูง ไตยิ่งทำงานได้น้อย</p>${chart}${table(['พื้นที่',...names,'รวม'],[...allUnits.map(u=>[e(unitName(u)),...[0,1,2,3,4,5].map(i=>val(s.units[u.facility_code]?.[i]))]),['รวม '+allUnits.length+' หน่วย',...[0,1,2,3,4,5].map(i=>val(s.own?.[i]))],['อำเภอเมืองลำปาง',...[0,1,2,3,4,5].map(i=>val(s.district?.[i]))],['จังหวัดลำปาง',...[0,1,2,3,4,5].map(i=>val(s.province?.[i]))]])}<p class="subtle">ประมวลผล ${e(formatSourceDate(s.source_date))} • <a href="${reportUrl('ckd_stage')}" target="_blank" rel="noopener">รายงาน HDC</a></p>`]];},
  stroke:()=>byAge('stroke','หลอดเลือดสมอง'),
  copd:()=>byAge('copd','ปอดอุดกั้นเรื้อรัง'),
  heart:()=>byAge('heart','โรคหัวใจและหลอดเลือด'),
  mental(){const out=[],old=own(set('q2_old')),nine=own(set('q9_old')),chronic=own(set('q2_chronic'));
   if(old){
    const arrow=`<span class="disease-arrow">${icon('next')}</span>`,box=(ic,label,value,note)=>`<div class="cycle-box"><span>${icon(ic)} ${label}</span><strong>${value}</strong>${note?`<small>${note}</small>`:''}</div>`;
    const found=old[2],after=nine?val(nine[0]):found===0?muted('ไม่มีผู้ที่ต้องประเมิน'):none;
    out.push(['เส้นทางคัดกรองซึมเศร้าผู้สูงอายุ',`<div class="disease-flow">${box('mind','คัดกรอง 2Q',val(old[0]),'จากผู้สูงอายุ '+n(old[1])+' คน')}${arrow}${box('info','ผล 2Q ผิดปกติ',val(found),'ผลคัดกรอง ไม่ใช่การวินิจฉัย')}${arrow}${box('check','ได้ประเมิน 9Q',after,nine?'จากผู้ที่ต้องประเมิน '+val(nine[1])+' คน':'')}</div>`]);
   }
   if(chronic)out.push(['2Q ในผู้ป่วยโรคเรื้อรัง แยกอายุ',table(['กลุ่มอายุ',ownLabel,'อำเภอเมืองลำปาง','จังหวัดลำปาง'],[['15–59 ปี<br><small>ควรตรวจสอบการลงรหัส</small>',...[chronic,set('q2_chronic').district,set('q2_chronic').province].map(t=>val(t?.[2])+' คน')],['60 ปีขึ้นไป',...[chronic,set('q2_chronic').district,set('q2_chronic').province].map(t=>(t?n(t[0]-t[2]):none)+' คน')]])]);
   for(const [name,label] of [['f20','ผู้ป่วยจิตเภท'],['f3','ผู้ป่วยซึมเศร้า']]){
    const s=set(name);if(!s)continue;
    const line=(title,t,joined)=>[title,...[1,0,2,3].map(i=>joined&&(i===0||i===2)?muted('รวมไม่ได้'):val(t?.[i]))];
    out.push([label,table(['พื้นที่','อยู่ในเขต สะสม (คน)','รักษาที่หน่วย สะสม (คน)','รักษาที่หน่วย ปีนี้ (คน)','รักษาปีนี้ (ครั้ง)'],[...allUnits.map(u=>line(e(unitName(u)),s.units[u.facility_code])),line('รวม '+allUnits.length+' หน่วย',s.own,true),line('อำเภอเมืองลำปาง',s.district,true),line('จังหวัดลำปาง',s.province,true)],several?-1:allUnits.findIndex(u=>u.facility_code===units[0].facility_code))+`<p class="subtle">ประมวลผล ${e(formatSourceDate(s.source_date))} • <a href="${reportUrl(name)}" target="_blank" rel="noopener">รายงาน HDC</a></p>`]);
   }
   return out;}
 }[topic]();
 return [
  [topics[topic].label,`<div class="disease-cards">${cards}</div>${jumps}${stale}`,`${ownLabel} • ปีงบประมาณ ${year}${inProgress?' • ยอดสะสมระหว่างปี':''} • ไม่ขึ้นกับตัวกรองช่วงเวลา`],
  ['ควรทำต่อ',todo,watched?'HDC ไม่มีผลงานรายหน่วยของโรคนี้ จึงแสดงสิ่งที่ควรตรวจสอบและติดตาม':'เรียงตามจำนวนคนที่ยังขาดเมื่อเทียบจังหวัด'],
  ['ตัวชี้วัดเทียบอำเภอและจังหวัด',indicatorTable],
  ...extra,
  ['เทียบ '+allUnits.length+' หน่วยบริการ',compare],
  ['วิธีนับและข้อจำกัด',list(methods[topic].map(e))]
 ];
}
