// Mock REST only: the owner-confirmed amounts of 06120 item 5.10 and 06118 item 6.1.4.2, and the source
// plan when they cannot be read.
import fs from 'node:fs';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('C:/Users/acer/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const url=process.env.TEST_URL??'http://127.0.0.1:4173',actor='00000000-0000-0000-0000-000000000001',now=Date.parse('2026-12-28T03:00:00Z');
const months=Array(12).fill(null),apr=months.map((v,i)=>i===6?10200:v);
const plan={annual:613400,source_file:'จำลอง.xlsx',source_sheet:'แผน',groups:[{id:'5',label:'ค่าครุภัณฑ์',annual:613400,rows:[
 {id:'r31',code:'5',label:'ค่าครุภัณฑ์',annual:613400,months,input:false,main:true},{id:'r40',code:'5.9',label:'5.9 รายการอื่น',annual:603200,months,input:true,main:false},
 {id:'r41',code:'5.10',label:'5.10 เครื่องพิมพ์ จำนวน 3 ตัวๆละ 3,400 บาท',annual:12000,months:apr,input:true,main:false,source_cells:{Q:12000,K:10200}}]}],
 source_issues:[{group:'5',kind:'difference',message:'ผลรวมวงเงินรายการย่อยต่างจากแผนสรุปต้นฉบับ',difference:1800}]};
const proof={unit:'06120',year:2570,revision:2,line:'r41',source:12000,verified:10200};
const daily=[13000,13650,13000,13000,12350,14950,11700,12350,13650,12350,13650,14300],line=(id,code,label,annual,values,input)=>({id,code,label:code+' '+label,annual,months:values,input,main:false});
const monthPlan={annual:339250,source_file:'จำลอง.xlsx',source_sheet:'แผน',groups:[{id:'6',label:'ค่าใช้สอย',annual:339250,rows:[line('r79','6.1.4','ค่าจ้างเหมา',339250,Array(12).fill(28000),false),
 line('r80','6.1.4.1','นักวิชาการ',null,Array(12).fill(15000),true),line('r81','6.1.4.2','วันละ 650 บาท',null,daily,true)]}],source_issues:[{group:'6',kind:'unallocated',message:'ไม่แจกแจง'}]};
const monthProof={unit:'06118',year:2570,revision:2,line:'r81',slots:[5,10],source:12350,verified:13000,old_sum:157950,new_sum:159250};
const row=(code,period,status,payload)=>({id:'r'+code+period,facility_code:code,fiscal_year:2570,period,status,payload,revision:period?1:2});
const browser=await chromium.launch({headless:true,channel:'msedge'});fs.mkdirSync('test-results',{recursive:true});
async function open(code,role,answer,source=plan,amounts={r40:0,r41:200}){
 const context=await browser.newContext({viewport:{width:1366,height:768}}),page=await context.newPage(),seen={errors:[],writes:[],proofs:[],loads:0,dialog:''};page.setDefaultTimeout(12000);
 page.on('pageerror',e=>seen.errors.push(e.message));page.on('dialog',d=>{seen.dialog=d.message();return d.accept();});await page.clock.setFixedTime(new Date(now));
 await page.addInitScript(([id,t])=>sessionStorage.setItem('khp-session',JSON.stringify({access_token:'fixture',expires_at:t/1000+3600,hp_started_at:t,hp_last_active_at:t,user:{id}})),[actor,now]);
 await page.route(u=>!u.href.startsWith(url),async route=>{const req=route.request(),u=new URL(req.url());if(!u.pathname.includes('/rest/v1/'))return route.abort();
  const table=u.pathname.split('/').at(-1);let result=[],status=200;
  if(table==='hp_facilities')result=JSON.parse(fs.readFileSync('src/config/facilities.json','utf8'));
  if(table==='hp_user_facilities')result=[{user_id:actor,role,facility_code:code}];
  if(table==='hp_transfer_base'){seen.proofs.push(u.search);if(answer)result=[{[u.searchParams.get('select')]:answer}];else{status=500;result={message:'mock failure'};}}
  if(table==='hp_spending_reports'){if(req.method()==='GET')seen.loads++;if(req.method()==='GET')result=[row(code,0,'plan',source),row(code,10,'confirmed',{amounts}),row(code,11,'confirmed',{amounts:Object.fromEntries(Object.keys(amounts).map(k=>[k,0]))})];
   else{seen.writes.push(req.postDataJSON());result=[{...row(code,12,'draft',{}),...req.postDataJSON()}];}}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(result)});});
 await page.goto(url+'/#spending?year=2570&facility='+code);await page.waitForSelector('[data-spending-item]',{state:'attached'});await page.locator('[data-spending="expand"]').click();
 return {page,seen,cells:()=>page.locator('tr:has([data-spending-item="r41"]) td').allInnerTexts()};
}
// On a phone the amount and its source must end inside their own cell.
const aligned=async page=>{const gaps=await page.locator('.spending-entry .spending-source').evaluateAll(list=>list.map(x=>{const cell=x.closest('td').getBoundingClientRect(),own=x.parentElement.getBoundingClientRect();return [own.right-cell.right,x.scrollWidth-x.clientWidth];}));assert.ok(gaps.length&&gaps.every(g=>Math.abs(g[0])<=1&&g[1]<=1),'misaligned '+JSON.stringify(gaps));};
const flat=list=>list.map(t=>t.replace(/\s+/g,' ').trim());
try{await Promise.all([
 (async()=>{for(const role of ['ADMIN','STAFF']){
  const {page,seen,cells}=await open('06120',role,proof);
  assert.deepEqual(flat(await cells()).slice(1),['10,200.00ต้นฉบับ 12,000.00','—','','200.00','10,000.00','2.0%'].map((v,i)=>i?v:'10,200.00 ต้นฉบับ 12,000.00'));
  assert.equal(await page.locator('.spending-panel details.notice').count(),0);assert.match(await page.locator('.money-stats').innerText(),/613,400\.00/);
  assert.equal(seen.proofs.length,seen.loads,'one request per load: '+seen.proofs.length+'/'+seen.loads);assert.match(seen.proofs[0],/select=r41_confirmation&facility_code=eq\.06120&fiscal_year=eq\.2570/);
  if(role==='STAFF'){assert.deepEqual(seen.errors,[]);continue;}
  await page.locator('details[data-spending-group="5"]').scrollIntoViewIfNeeded();await page.screenshot({path:'test-results/confirmed-desktop.png'});
  await page.locator('[data-spending-item="r41"]').fill('10000');assert.equal(await page.locator('#spending-over-r41').innerText(),'');
  await page.locator('[data-spending-item="r41"]').fill('10000.50');assert.equal(await page.locator('#spending-over-r41').innerText(),'เกินแผนทั้งปี 0.50 บาท');
  await page.locator('[data-spending-item="r40"]').fill('0');await page.locator('[data-spending="confirm"]').click();await page.getByText('ยืนยันรายงานประจำเดือนแล้ว',{exact:true}).waitFor();
  assert.match(seen.dialog,/5\.10 .* เกิน 0\.50 บาท/);assert.equal(seen.writes.length,1);
  assert.deepEqual(seen.writes[0].payload,{amounts:{r40:0,r41:10000.5},note:'',plan_id:'r061200',plan_revision:2});
  assert.match(flat(await cells())[1],/^10,200\.00/,'still shown after saving');
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(500);await page.locator('tr:has([data-spending-item="r40"])').evaluate(r=>r.scrollIntoView());await page.screenshot({path:'test-results/confirmed-mobile.png'});await aligned(page);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.locator('[data-spending="overview"]').click();const year=page.locator('.spending-year tr:has-text("5.10")');
  assert.match(flat(await year.locator('td').allInnerTexts())[1],/^10,200\.00 ?ต้นฉบับ 12,000\.00$/);
  const sum=await page.locator('.spending-year th').nth(2).evaluate(c=>c.getBoundingClientRect().right-c.closest('.table-wrap').getBoundingClientRect().right);assert.ok(sum<=1,'confirmed total off screen '+sum);
  await page.locator('.spending-year').evaluate(t=>t.scrollIntoView());await page.screenshot({path:'test-results/confirmed-year-mobile.png'});assert.deepEqual(seen.errors,[]);
 }})(),
 ...[null,{...proof,revision:3}].map(async answer=>{const {page,seen,cells}=await open('06120','ADMIN',answer);
  assert.deepEqual(flat(await cells()).slice(1),['12,000.00','—','','200.00','11,800.00','1.7%']);
  assert.match(await page.locator('.spending-panel details.notice').textContent(),/1,800\.00 บาท/);assert.equal(seen.proofs.length,answer?1:2,'a failed read is retried once by the REST client');assert.deepEqual(seen.errors,[]);}),
 (async()=>{const {seen,cells}=await open('06117','ADMIN',proof);assert.equal(flat(await cells())[1],'12,000.00');assert.equal(seen.loads,1);assert.deepEqual(seen.proofs,[],'other units do not ask');assert.deepEqual(seen.errors,[]);})(),
 // Months of 06118: February and July only; the heading, the other months and what is saved stay as they are.
 ...[monthProof,null].map(async answer=>{const {page,seen}=await open('06118','STAFF',answer,monthPlan,{r80:15000,r81:13000});
  const planned=async m=>{await page.locator('[data-spending-month="'+m+'"]').click();return flat(await page.locator('.spending-entry tbody tr td:nth-child(3)').allInnerTexts());};
  const changed=answer?'13,000.00 ต้นฉบับ 12,350.00':'12,350.00';
  assert.deepEqual(await planned(2),['28,000.00','15,000.00',changed]);assert.deepEqual(await planned(7),['28,000.00','15,000.00',changed]);
  assert.deepEqual(await planned(5),['28,000.00','15,000.00','12,350.00']);assert.deepEqual(await planned(1),['28,000.00','15,000.00','13,000.00']);
  assert.match(await page.locator('.spending-panel details.notice').textContent(),/วงเงินกลุ่ม 6\.1\.4 \(339,250\.00 บาท\)/);
  assert.match(seen.proofs[0],/select=r81_confirmation&facility_code=eq\.06118&fiscal_year=eq\.2570/);assert.deepEqual(seen.writes,[]);assert.deepEqual(seen.errors,[]);if(!answer)return;
  await planned(2);await page.locator('.spending-entry').scrollIntoViewIfNeeded();await page.screenshot({path:'test-results/confirmed-months-desktop.png'});
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(500);await page.locator('.spending-limit').evaluate(r=>r.scrollIntoView());await page.screenshot({path:'test-results/confirmed-months-mobile.png'});await aligned(page);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await planned(12);await page.locator('[data-spending-item="r81"]').fill('13000');await page.locator('[data-spending="draft"]').click();await page.getByText('บันทึกร่างแล้ว',{exact:true}).waitFor();
  assert.deepEqual(seen.writes[0].payload,{amounts:{r81:13000},note:'',plan_id:'r061180',plan_revision:2});assert.equal((await planned(7))[2],changed);
 })
]);console.log('Confirmed amounts UI passed: 5.10 and its warning, February and July of 6.1.4.2, saved against the source plan, fallback, other units unchanged.');}finally{await browser.close();}
