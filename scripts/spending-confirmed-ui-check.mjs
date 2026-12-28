// Mock REST only: the owner-confirmed amount of item 5.10, and the source plan when it cannot be read.
import fs from 'node:fs';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('C:/Users/acer/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const url=process.env.TEST_URL??'http://127.0.0.1:4173',actor='00000000-0000-0000-0000-000000000001',now=Date.parse('2026-12-28T03:00:00Z');
const months=Array(12).fill(null),apr=months.map((v,i)=>i===6?10200:v);
const plan={annual:613400,source_file:'จำลอง.xlsx',source_sheet:'แผน',groups:[{id:'5',label:'ค่าครุภัณฑ์',annual:613400,rows:[
 {id:'r31',code:'5',label:'ค่าครุภัณฑ์',annual:613400,months,input:false,main:true},{id:'r40',code:'5.9',label:'5.9 รายการอื่น',annual:603200,months,input:true,main:false},
 {id:'r41',code:'5.10',label:'5.10 เครื่องพิมพ์ จำนวน 3 ตัวๆละ 3,400 บาท',annual:12000,months:apr,input:true,main:false,source_cells:{Q:12000,K:10200}}]}],
 source_issues:[{group:'5',kind:'difference',message:'ผลรวมวงเงินรายการย่อยต่างจากแผนสรุปต้นฉบับ',difference:1800}]};
const proof={unit:'06120',year:2570,revision:2,line:'r41',source:12000,verified:10200};
const row=(code,period,status,payload)=>({id:'r'+code+period,facility_code:code,fiscal_year:2570,period,status,payload,revision:period?1:2});
const browser=await chromium.launch({headless:true,channel:'msedge'});fs.mkdirSync('test-results',{recursive:true});
async function open(code,role,answer){
 const context=await browser.newContext({viewport:{width:1366,height:768}}),page=await context.newPage(),seen={errors:[],writes:[],proofs:[],loads:0,dialog:''};page.setDefaultTimeout(12000);
 page.on('pageerror',e=>seen.errors.push(e.message));page.on('dialog',d=>{seen.dialog=d.message();return d.accept();});await page.clock.setFixedTime(new Date(now));
 await page.addInitScript(([id,t])=>sessionStorage.setItem('khp-session',JSON.stringify({access_token:'fixture',expires_at:t/1000+3600,hp_started_at:t,hp_last_active_at:t,user:{id}})),[actor,now]);
 await page.route(u=>!u.href.startsWith(url),async route=>{const req=route.request(),u=new URL(req.url());if(!u.pathname.includes('/rest/v1/'))return route.abort();
  const table=u.pathname.split('/').at(-1);let result=[],status=200;
  if(table==='hp_facilities')result=JSON.parse(fs.readFileSync('src/config/facilities.json','utf8'));
  if(table==='hp_user_facilities')result=[{user_id:actor,role,facility_code:code}];
  if(table==='hp_transfer_base'){seen.proofs.push(u.search);if(answer)result=[{r41_confirmation:answer}];else{status=500;result={message:'mock failure'};}}
  if(table==='hp_spending_reports'){if(req.method()==='GET')seen.loads++;if(req.method()==='GET')result=[row(code,0,'plan',plan),row(code,10,'confirmed',{amounts:{r40:0,r41:200}}),row(code,11,'confirmed',{amounts:{r40:0,r41:0}})];
   else{seen.writes.push(req.postDataJSON());result=[{...row(code,12,'draft',{}),...req.postDataJSON()}];}}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(result)});});
 await page.goto(url+'/#spending?year=2570&facility='+code);await page.waitForSelector('[data-spending-item]',{state:'attached'});await page.locator('[data-spending="expand"]').click();
 return {page,seen,cells:()=>page.locator('tr:has([data-spending-item="r41"]) td').allInnerTexts()};
}
const flat=list=>list.map(t=>t.replace(/\s+/g,' ').trim());
try{await Promise.all([
 (async()=>{for(const role of ['ADMIN','STAFF']){
  const {page,seen,cells}=await open('06120',role,proof);
  assert.deepEqual(flat(await cells()).slice(1),['10,200.00ต้นฉบับ 12,000.00','—','','200.00','10,000.00'].map((v,i)=>i?v:'10,200.00 ต้นฉบับ 12,000.00'));
  assert.equal(await page.locator('.spending-panel details.notice').count(),0);assert.match(await page.locator('.money-stats').innerText(),/613,400\.00/);
  assert.equal(seen.proofs.length,seen.loads,'one request per load: '+seen.proofs.length+'/'+seen.loads);assert.match(seen.proofs[0],/facility_code=eq\.06120&fiscal_year=eq\.2570/);
  if(role==='STAFF'){assert.deepEqual(seen.errors,[]);continue;}
  await page.locator('details[data-spending-group="5"]').scrollIntoViewIfNeeded();await page.screenshot({path:'test-results/confirmed-desktop.png'});
  await page.locator('[data-spending-item="r41"]').fill('10000');assert.equal(await page.locator('#spending-over-r41').innerText(),'');
  await page.locator('[data-spending-item="r41"]').fill('10000.50');assert.equal(await page.locator('#spending-over-r41').innerText(),'เกินแผนทั้งปี 0.50 บาท');
  await page.locator('[data-spending-item="r40"]').fill('0');await page.locator('[data-spending="confirm"]').click();await page.getByText('ยืนยันรายงานประจำเดือนแล้ว',{exact:true}).waitFor();
  assert.match(seen.dialog,/5\.10 .* เกิน 0\.50 บาท/);assert.equal(seen.writes.length,1);
  assert.deepEqual(seen.writes[0].payload,{amounts:{r40:0,r41:10000.5},note:'',plan_id:'r061200',plan_revision:2});
  assert.match(flat(await cells())[1],/^10,200\.00/,'still shown after saving');
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(500);await page.locator('tr:has([data-spending-item="r40"])').evaluate(r=>r.scrollIntoView());await page.screenshot({path:'test-results/confirmed-mobile.png'});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.locator('[data-spending="overview"]').click();const year=page.locator('.spending-year tr:has-text("5.10")');
  assert.match(flat(await year.locator('td').allInnerTexts())[1],/^10,200\.00 ?ต้นฉบับ 12,000\.00$/);
  const sum=await page.locator('.spending-year th').nth(2).evaluate(c=>c.getBoundingClientRect().right-c.closest('.table-wrap').getBoundingClientRect().right);assert.ok(sum<=1,'confirmed total off screen '+sum);
  await page.locator('.spending-year').evaluate(t=>t.scrollIntoView());await page.screenshot({path:'test-results/confirmed-year-mobile.png'});assert.deepEqual(seen.errors,[]);
 }})(),
 ...[null,{...proof,revision:3}].map(async answer=>{const {page,seen,cells}=await open('06120','ADMIN',answer);
  assert.deepEqual(flat(await cells()).slice(1),['12,000.00','—','','200.00','11,800.00']);
  assert.match(await page.locator('.spending-panel details.notice').textContent(),/1,800\.00 บาท/);assert.equal(seen.proofs.length,answer?1:2,'a failed read is retried once by the REST client');assert.deepEqual(seen.errors,[]);}),
 (async()=>{const {seen,cells}=await open('06118','ADMIN',proof);assert.equal(flat(await cells())[1],'12,000.00');assert.equal(seen.loads,1);assert.deepEqual(seen.proofs,[],'other units do not ask');assert.deepEqual(seen.errors,[]);})()
]);console.log('Confirmed amount UI passed: shown, warned at 10,200, saved against the source plan, fallback and other units unchanged.');}finally{await browser.close();}
