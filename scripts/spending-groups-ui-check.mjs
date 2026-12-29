// Mock REST only: every request leaving this computer is answered here or blocked.
import fs from 'node:fs';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('C:/Users/acer/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const url=process.env.TEST_URL??'http://127.0.0.1:4173',actor='00000000-0000-0000-0000-000000000001';
const months=Array(12).fill(null),leaf=(id,code,label,annual)=>({id,code,label:(code?code+' ':'')+label,annual,months,input:true,main:false});
const head=(id,code,label,annual,main=false)=>({id,code,label:main||!code?label:code+' '+label,annual,months,input:false,main});
const plan={annual:101000,source_file:'จำลอง.xlsx',source_sheet:'แผน',groups:[
 {id:'1',label:'ค่ายา',annual:0,rows:[{id:'z',code:'1',label:'ค่ายา',annual:null,months,input:true,main:true}]},
 {id:'6',label:'ค่าใช้สอย',annual:101000,rows:[head('m','6','ค่าใช้สอย',0,true),leaf('a','6.1','รายการทั่วไปที่มีชื่อยาวเพื่อทดสอบการตัดบรรทัดบนจอโทรศัพท์',41000),
  head('p','6.2','ค่าจ้างเหมาบริการ จำนวน 2 ราย',60000),leaf('s1','6.2.1','ผู้รับจ้าง ก',null),leaf('s2','6.2.2','ผู้รับจ้าง ข',null),
  leaf('b','6.3','โครงการ',0),head('d','','(1) รายละเอียดโครงการ',null)]}],
 source_issues:[{group:'1',message:'ไม่ได้แจกแจง'},{group:'6',message:'ไม่ได้แจกแจง'}]};
const row=(period,status,payload)=>({id:'r'+period,facility_code:'06116',fiscal_year:2570,period,status,payload,revision:1});
const seed=[row(0,'plan',plan),row(10,'confirmed',{amounts:{z:0,a:1000,s1:20000,s2:10000,b:0}}),row(11,'confirmed',{amounts:{z:0,a:500,s1:15000,s2:5000,b:0}})];
const browser=await chromium.launch({headless:true,channel:'msedge'});fs.mkdirSync('test-results',{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}});page.setDefaultTimeout(12000);const errors=[],writes=[];let dialogText='',accept=false;
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{dialogText=d.message();return accept?d.accept():d.dismiss();});
 await page.clock.setFixedTime(new Date('2026-12-28T03:00:00Z'));
 const now=Date.parse('2026-12-28T03:00:00Z');
 await page.addInitScript(([id,t])=>sessionStorage.setItem('khp-session',JSON.stringify({access_token:'fixture',expires_at:t/1000+3600,hp_started_at:t,hp_last_active_at:t,user:{id}})),[actor,now]);
 await page.route(u=>!u.href.startsWith(url),async route=>{const req=route.request(),u=new URL(req.url());if(!u.pathname.includes('/rest/v1/'))return route.abort();
  const table=u.pathname.split('/').at(-1);let result=[];if(req.method()!=='GET'&&!u.pathname.includes('/rpc/'))writes.push({table,method:req.method(),body:req.postDataJSON()});
  if(table==='hp_facilities')result=JSON.parse(fs.readFileSync('src/config/facilities.json','utf8'));
  if(table==='hp_user_facilities')result=[{user_id:actor,role:'ADMIN',facility_code:'06116'}];
  if(table==='hp_spending_reports'&&req.method()==='GET'&&u.searchParams.get('facility_code')==='eq.06116')result=seed;
  if(table==='hp_spending_reports'&&req.method()!=='GET')result=[{...row(12,'draft',{}),...req.postDataJSON()}];
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(result)});});
 await page.goto(url+'/#spending?year=2570&facility=06116');await page.waitForSelector('[data-spending-item]',{state:'attached'});
 // Notes: the zero-budget group is silent and the other names the limit in use.
 const note=page.locator('.spending-panel details.notice');assert.match(await note.locator('summary').innerText(),/1 หมวด/);
 await note.locator('summary').click();assert.match(await note.innerText(),/วงเงินกลุ่ม 6\.2 \(60,000\.00 บาท\)/);assert.doesNotMatch(await note.innerText(),/หมวด 1 /);
 await page.locator('[data-spending="expand"]').click();
 const cells=id=>page.locator('tr:has(#spending-limit-month-'+id+') td').allInnerTexts();
 assert.deepEqual((await cells('p')).slice(1),['60,000.00','—','0.00','50,000.00','10,000.00','83.3%']);
 // Summary by group: budget, spent, left and share, without opening any group.
 const summary=page.locator('.spending-summary'),sumRow=n=>summary.locator('tbody tr').nth(n).locator('td').allInnerTexts();
 assert.deepEqual((await sumRow(0)).map(x=>x.trim()),['รวมทุกหมวด','101,000.00','51,500.00','49,500.00','51.0%']);
 assert.deepEqual((await sumRow(1)).map(x=>x.trim()),['1. ค่ายา','0.00','0.00','0.00','—']);
 assert.deepEqual((await sumRow(2)).map(x=>x.trim()),['6. ค่าใช้สอย','101,000.00','51,500.00','49,500.00','51.0%']);
 assert.match(await summary.locator('summary').innerText(),/2 เดือน: ต\.ค\. 2569, พ\.ย\. 2569 · ยังไม่รวม ธ\.ค\. 2569/);
 await summary.scrollIntoViewIfNeeded();await page.screenshot({path:'test-results/summary-desktop.png'});
 await summary.locator('summary').click();await page.locator('[data-spending-month="10"]').click();assert.equal(await summary.getAttribute('open'),null,'stays folded');
 await summary.locator('summary').click();assert.equal((await sumRow(0))[2],'31,000.00');
 await page.setViewportSize({width:390,height:844});await summary.evaluate(x=>x.scrollIntoView());await page.waitForTimeout(300);await page.screenshot({path:'test-results/summary-mobile.png'});
 assert.equal(await summary.locator('.table-wrap').evaluate(x=>x.scrollWidth>x.clientWidth+1),false,'summary fits a phone');
 await page.setViewportSize({width:1366,height:768});await page.locator('[data-spending-month="12"]').click();
 const main=await page.locator('details[data-spending-group="6"] tbody tr').first().locator('td').allInnerTexts();
 assert.equal(main[1],'101,000.00');assert.equal(main[5],'49,500.00');
 assert.match(await page.locator('tr:has-text("(1) รายละเอียดโครงการ")').innerText(),/รวมอยู่ในรายการแม่/);
 // Typing over the shared limit warns on the heading and in the confirmation, which is then dismissed.
 await page.locator('[data-spending-item="s1"]').fill('9000');await page.locator('[data-spending-item="s2"]').fill('1000.50');
 assert.equal(await page.locator('#spending-over-p').innerText(),'เกินแผนทั้งปี 0.50 บาท');assert.equal(await page.locator('#spending-over-group-6').innerText(),'');
 await page.locator('[data-spending="zero"]').click();await page.locator('[data-spending="confirm"]').click();
 assert.match(dialogText,/เกินแผนทั้งปี 1 รายการ[\s\S]*6\.2/);assert.deepEqual(writes,[]);
 await page.locator('[data-spending="discard"]').click();
 await page.locator('details[data-spending-group="6"]').scrollIntoViewIfNeeded();await page.screenshot({path:'test-results/groups-desktop.png'});
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(500);await page.locator('tr:has(#spending-limit-month-p)').evaluate(r=>r.previousElementSibling.scrollIntoView());
 assert.equal(await page.locator('tr:has(#spending-limit-month-p) td').nth(5).isVisible(),true);await page.screenshot({path:'test-results/groups-mobile.png'});
 await page.locator('[data-spending-month="1"]').click();assert.match(await page.locator('.spending-panel .stats + p').innerText(),/ม\.ค\. 2570 · ยังไม่ถึง/);
 // Year table: totals right after the plan, and the shared limit as its own row.
 await page.locator('[data-spending="overview"]').click();assert.deepEqual((await page.locator('.spending-year th').allInnerTexts()).slice(0,4),['รายการ','แผนทั้งปี','รวมยืนยัน','ต.ค.']);
 assert.deepEqual((await page.locator('.spending-year .spending-limit td').allInnerTexts()).slice(1,5),['60,000.00','50,000.00','30,000.00','20,000.00']);
 assert.deepEqual((await page.locator('.spending-year .spending-grand td').allInnerTexts()).slice(1,5),['101,000.00','51,500.00','31,000.00','20,500.00']);
 await page.locator('.spending-year').scrollIntoViewIfNeeded();
 const sumRight=await page.locator('.spending-year th').nth(2).evaluate(c=>c.getBoundingClientRect().right),wrapRight=await page.locator('.table-wrap:has(.spending-year)').evaluate(c=>c.getBoundingClientRect().right);
 await page.locator('.spending-year').evaluate(t=>t.scrollIntoView());await page.screenshot({path:'test-results/groups-year-mobile.png'});
 assert.ok(sumRight<=wrapRight+1,'the confirmed total needs sideways scrolling: '+sumRight+' > '+wrapRight);
 await page.waitForTimeout(400);for(const width of [390,768,1366]){await page.setViewportSize({width,height:768});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'overflow '+width);}
 // Another menu starts at the top; a filter change on the same page keeps the place.
 for(const route of ['area','kpi-admin','finance','overview','spending']){await page.evaluate(()=>scrollTo(0,600));await page.locator('nav a[href="#'+route+'"]').click();await page.waitForFunction(r=>document.body.dataset.route===r,route);await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>scrollY),0,route);}
 await page.setViewportSize({width:390,height:844});await page.goto(url+'/#kpi-admin');await page.waitForSelector('[data-publish-kpi]');await page.waitForTimeout(500);
 const toggle=page.locator('[data-publish-kpi]').first(),box=await toggle.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=390);
 assert.equal(await page.evaluate(()=>{const t=document.querySelector('.stack-table').parentElement;return t.scrollWidth>t.clientWidth+1;}),false);
 await page.locator('.stack-table tr').nth(1).evaluate(r=>r.scrollIntoView());await page.screenshot({path:'test-results/kpi-admin-mobile.png'});
 await page.goto(url+'/#area');await page.waitForFunction(()=>document.querySelector('#refresh')?.disabled===false);
 const quarters=page.locator('section:has(h2:text-is("โภชนาการเด็ก 0–5 ปี รายไตรมาส")) tbody tr').first();if(await quarters.count())assert.deepEqual((await quarters.locator('td').allInnerTexts()).slice(3),['ยังไม่ถึง','ยังไม่ถึง','ยังไม่ถึง']);else console.log('Quarter table not shown with this fixture.');
 await page.setViewportSize({width:1366,height:768});await page.goto(url+'/#kpi-admin');await page.waitForSelector('[data-publish-kpi]');await page.locator('.stack-table').evaluate(t=>t.scrollIntoView());await page.screenshot({path:'test-results/kpi-admin-desktop.png'});
 assert.deepEqual(writes,[],'looking around must not write');
 // The saved figures are exactly those typed; the switch still reaches its setting.
 const id=await toggle.getAttribute('data-publish-kpi');await toggle.uncheck();await page.waitForFunction(()=>document.querySelector('#view').textContent.includes('บันทึกการแสดงผลแล้ว'));
 assert.equal(writes.length,1);assert.ok(JSON.stringify(writes[0].body).includes(id));
 await page.goto(url+'/#spending?year=2570&facility=06116');await page.waitForSelector('.spending-year');await page.locator('[data-spending="overview"]').click();await page.locator('[data-spending-month="12"]').click();
 await page.locator('[data-spending-item="s1"]').evaluate(i=>{i.closest('details').open=true;});
 await page.locator('[data-spending-item="s1"]').fill('9000');await page.locator('[data-spending-item="s2"]').fill('1500');await page.locator('[data-spending="draft"]').click();await page.getByText('บันทึกร่างแล้ว',{exact:true}).waitFor();
 assert.equal(writes[1].body.status,'draft');assert.equal(writes[1].body.period,12);assert.deepEqual(writes[1].body.payload.amounts,{s1:9000,s2:1500});
 accept=true;await page.locator('[data-spending="zero"]').click();await page.locator('[data-spending="confirm"]').click();await page.getByText('ยืนยันรายงานประจำเดือนแล้ว',{exact:true}).waitFor();
 assert.match(dialogText,/6\.2 .* เกิน 500\.00 บาท/);assert.deepEqual(writes[2].body.payload.amounts,{s1:9000,s2:1500,z:0,a:0,b:0});
 assert.equal(await page.locator('[data-spending-item]:not([disabled])').count(),0);assert.equal(writes.length,3);
 // A group spent past its budget says by how much; the bar stops at full while the share does not.
 seed[1].payload.amounts.a=90000;await page.reload();await page.waitForSelector('.spending-summary');
 const past=summary.locator('tbody tr').nth(2);assert.match(await past.innerText(),/140,500\.00[\s\S]*-39,500\.00[\s\S]*เกินวงเงิน 39,500\.00 บาท[\s\S]*139\.1%/);assert.equal(await past.locator('progress').evaluate(p=>p.value),100);
 await summary.evaluate(x=>x.scrollIntoView());await page.screenshot({path:'test-results/summary-over.png'});assert.equal(writes.length,3);
 assert.deepEqual(errors,[]);console.log('Spending groups UI passed: limits, notes, year table, scroll reset, KPI cards, draft and confirm against mock data.');
}finally{await browser.close();}
