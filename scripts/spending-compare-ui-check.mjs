// Mock REST only: every request leaving this computer is answered here or blocked.
import fs from 'node:fs';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('C:/Users/acer/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const url=process.env.TEST_URL??'http://127.0.0.1:4173',actor='00000000-0000-0000-0000-000000000001',now=Date.parse('2026-12-28T03:00:00Z');
const names=['ค่ายาและเวชภัณฑ์','ค่าวัสดุ','ค่าตอบแทนทางการแพทย์','ค่าบริการทางการแพทย์','ค่าครุภัณฑ์ ที่ดิน และสิ่งก่อสร้าง','ค่าใช้สอย','ค่าสาธารณูปโภค','ค่าจ้างลูกจ้างชั่วคราว','ค่าตอบแทนการปฏิบัติงานนอกเวลาราชการ','ค่าใช้จ่ายในการเดินทางไปราชการ','ค่าใช้จ่ายอื่นที่จำเป็นที่เกี่ยวข้องกับการสาธารณสุข'];
const codes=['06116','06117','06118','06119','06120','06121','06122','45030'],budget=[0,350000,0,0,1265780,2867330,120000,0,5000,20000,0],months=Array(12).fill(null);
const row=(facility_code,period,status,payload)=>({id:'r'+facility_code+period,facility_code,fiscal_year:2570,period,status,payload,revision:1});
const plan=code=>row(code,0,'plan',{annual:budget.reduce((a,b)=>a+b),source_file:'จำลอง.xlsx',source_sheet:'แผน',source_issues:[],groups:names.map((n,i)=>({id:String(i+1),label:code==='06119'&&i===4?'ค่าครุภัณฑ์':n,annual:budget[i],rows:[{id:'g'+(i+1),code:String(i+1),label:n,annual:budget[i],months,input:true,main:true}]}))});
const paid=(...x)=>({amounts:Object.fromEntries(names.map((_,i)=>['g'+(i+1),x[i]??0]))});
// 06117 overspends group 7, 45030 has confirmed one month only, 06122 has no plan yet.
const seed=codes.filter(c=>c!=='06122').flatMap(c=>[plan(c),row(c,10,'confirmed',paid(0,3500,0,0,0,100000)),...(c==='45030'?[row(c,11,'draft',paid(0,99999))]:[row(c,11,'confirmed',paid(0,0,0,0,0,20000,c==='06117'?130000:6000))])]);
const browser=await chromium.launch({headless:true,channel:'msedge'});fs.mkdirSync('test-results',{recursive:true});
async function open(role,facility_code,answer=rows=>rows){
 const page=await browser.newPage({viewport:{width:1366,height:900}}),seen={errors:[],writes:[],all:[],dialogs:0};page.setDefaultTimeout(12000);
 page.on('pageerror',e=>seen.errors.push(e.message));page.on('dialog',d=>{seen.dialogs++;return d.dismiss();});await page.clock.setFixedTime(new Date(now));
 await page.addInitScript(([id,t])=>sessionStorage.setItem('khp-session',JSON.stringify({access_token:'fixture',expires_at:t/1000+3600,hp_started_at:t,hp_last_active_at:t,user:{id}})),[actor,now]);
 await page.route(u=>!u.href.startsWith(url),async route=>{const req=route.request(),u=new URL(req.url());if(!u.pathname.includes('/rest/v1/'))return route.abort();
  const table=u.pathname.split('/').at(-1);let result=[],status=200;if(req.method()!=='GET'&&!u.pathname.includes('/rpc/'))seen.writes.push(table);
  if(table==='hp_facilities')result=JSON.parse(fs.readFileSync('src/config/facilities.json','utf8'));
  if(table==='hp_user_facilities')result=[{user_id:actor,role,facility_code}];
  if(table==='hp_spending_reports'){const f=u.searchParams.get('facility_code'),year=u.searchParams.get('fiscal_year');if(f.startsWith('in.')){seen.all.push(f);result=answer(year==='eq.2570'?seed.filter(r=>f.includes(r.facility_code)):[],seen.all.length);if(!result){status=400;result={message:'จำลองล้มเหลว'};}}else result=seed.filter(r=>f==='eq.'+r.facility_code&&year==='eq.2570');}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(result)});});
 await page.goto(url+'/#spending?year=2570&facility=06116');await page.waitForSelector('.spending-panel .spending-summary');return {page,seen};
}
const flat=list=>list.map(t=>t.replace(/\s+/g,' ').trim());
try{await Promise.all([
 (async()=>{const {page,seen}=await open('ADMIN','06116'),button=page.locator('[data-spending="compare"]'),line=n=>page.locator('.spending-compare tbody tr').nth(n).locator('td').allInnerTexts().then(flat);
  assert.equal(await button.innerText(),'เทียบ 8 หน่วย');assert.deepEqual(seen.all,[],'read only when asked');
  await page.locator('[data-spending-item="g2"]').evaluate(i=>{i.closest('details').open=true;});await page.locator('[data-spending-item="g2"]').fill('5');await button.click();assert.equal(seen.dialogs,1);assert.equal(await page.locator('.spending-compare').count(),0,'typed figures are kept');
  await page.locator('[data-spending="discard"]').click();await button.click();await page.waitForSelector('.spending-compare');
  assert.equal(seen.all.length,1);assert.equal(await page.locator('#spending-unit').count(),0);assert.equal(await page.locator('.spending-compare tbody tr').count(),12);
  const heads=flat(await page.locator('.spending-compare th').allInnerTexts());assert.equal(heads.length,10);assert.match(heads[2],/โทกหัวช้าง ยืนยัน 2\/3 เดือน/);assert.match(heads[8],/แม่กืย ยังไม่มีแผน/);assert.match(heads[9],/เขลางค์นคร ยืนยัน 1\/3 เดือน/);
  assert.match(await page.locator('.spending-panel').innerText(),/ยืนยันจำนวนเดือนไม่เท่ากัน/);
  let seven=await line(7);assert.equal(seven[0],'7. ค่าสาธารณูปโภค');assert.equal(seven[1],'19.0% 160,000.00');assert.equal(seven[2],'5.0% 6,000.00');assert.equal(seven[3],'108.3% 130,000.00 เกิน 10,000.00');assert.equal(seven[8],'—');assert.equal(seven[9],'0.0% 0.00');
  assert.equal((await line(2))[9],'1.0% 3,500.00','a draft is not counted');
  await page.locator('.spending-compare').scrollIntoViewIfNeeded();await page.screenshot({path:'test-results/compare-desktop.png'});
  await page.locator('#spending-metric').selectOption('left');assert.deepEqual((await line(7)).slice(1,4),['680,000.00','114,000.00','-10,000.00 เกิน 10,000.00']);
  await page.locator('#spending-metric').selectOption('annual');assert.equal((await line(0))[1],'32,396,770.00');
  await page.locator('#spending-metric').selectOption('spent');assert.equal((await line(6))[1],'820,000.00');
  await page.locator('#spending-month').selectOption('10');assert.equal((await line(6))[1],'700,000.00');assert.doesNotMatch(await page.locator('.spending-panel').innerText(),/ไม่เท่ากัน/);assert.equal(seen.all.length,1);
  await page.locator('#spending-month').selectOption('12');await page.locator('#spending-metric').selectOption('share');
  for(const width of [1366,768,390]){await page.setViewportSize({width,height:844});await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'overflow '+width);}
  await page.locator('.table-wrap:has(.spending-compare)').evaluate(w=>{w.scrollIntoView();w.scrollLeft=200;});const x=await page.locator('.spending-compare tbody td').first().evaluate(c=>c.getBoundingClientRect().left-c.closest('.table-wrap').getBoundingClientRect().left);assert.ok(Math.abs(x)<=2,'the group name stays in view: '+x);await page.screenshot({path:'test-results/compare-mobile.png'});
  await page.locator('#spending-year').selectOption('2571');await page.getByText('ยังไม่มีแผนรายละเอียดสำหรับปีนี้',{exact:true}).waitFor();assert.equal(seen.all.length,2);
  await page.locator('#spending-year').selectOption('2570');await page.waitForSelector('.spending-compare');await page.locator('[data-spending-open="06117"]').click();await page.waitForSelector('.spending-summary');
  assert.equal(await page.locator('#spending-unit').inputValue(),'06117');assert.match(page.url(),/facility=06117/);assert.deepEqual(seen.writes,[]);assert.deepEqual(seen.errors,[]);})(),
 (async()=>{const {page,seen}=await open('STAFF','06116');assert.equal(await page.locator('[data-spending="compare"]').count(),0,'one unit has nothing to compare');assert.deepEqual(seen.all,[]);assert.deepEqual(seen.errors,[]);})(),
 (async()=>{const {page,seen}=await open('MONITOR',null,(rows,n)=>n===1?null:rows);await page.locator('[data-spending="compare"]').click();await page.getByText(/โหลดข้อมูลเปรียบเทียบไม่สำเร็จ/).waitFor();await page.getByRole('button',{name:'ลองใหม่'}).click();await page.waitForSelector('.spending-compare');assert.equal(seen.all.length,2);assert.deepEqual(seen.writes,[]);assert.deepEqual(seen.errors,[]);})()
 ]);console.log('Spending comparison UI passed: 8 units by group, four figures, months, gaps, over budget, retry, one-unit accounts, phone.');
}finally{await browser.close();}
