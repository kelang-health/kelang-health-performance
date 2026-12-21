import {createRequire} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {PGlite}=require('@electric-sql/pglite'),{chromium}=require('playwright');
const db=new PGlite(), actor='00000000-0000-0000-0000-000000000001';
const plan={annual:1818700,groups:[{annual:1818700,rows:[{id:'a',label:'จำลอง A',annual:100,months:[65,30],input:true},{id:'b',label:'จำลอง B',annual:1818600,months:[0,null],input:true}]},{id:"8",annual:0,rows:[{id:"r58",label:"จำลอง C",annual:null,months:[0,0],input:true}]}]};
await db.exec(`create role authenticated; create role anon; create schema hp_private; create schema auth;
create function auth.uid() returns uuid language sql as $$select current_setting('test.actor')::uuid$$;
create function hp_private.spending_view(text) returns boolean language sql as $$select current_setting('test.unit') in ($1,'viewer')$$;
create function hp_private.spending_manager(text) returns boolean language sql as $$select current_setting('test.unit')=$1$$;
create function hp_private.is_admin() returns boolean language sql as $$select current_setting('test.admin')='yes'$$;
create table hp_spending_reports(facility_code text,fiscal_year int,period int,status text,payload jsonb);
insert into hp_spending_reports values ('06116',2570,0,'plan','${JSON.stringify(plan)}'),('06116',2570,10,'confirmed','{"amounts":{"a":20,"b":0,"r58":0}}');
alter table hp_spending_reports add id int default 1, add revision int default 3;
insert into hp_spending_reports select code,2570,0,'plan',case when code='06121' then jsonb_set(jsonb_set(payload,'{groups,1,rows,0,annual}','0'),'{groups,0,rows,0,months}','[7,8]') when code in ('06118','06119') then jsonb_set(jsonb_set(payload,'{groups,1,rows,0,annual}','0'),'{groups,0,rows,1,months}','[0,0]') else payload end,1,2 from hp_spending_reports cross join unnest(array['06117','06118','06119','06120','06121','06122','45030']) code where period=0;`);
const originals=(await db.query("select facility_code,payload,encode(sha256(convert_to(jsonb_build_array(id,revision,payload)::text,'UTF8')),'hex') pin from hp_spending_reports where period=0 order by facility_code")).rows;
await db.exec(fs.readFileSync('supabase/migrations/20261221073515_hp_finance_transfers_2570.sql','utf8').replace(/\('(\d{5})','[a-f0-9]{64}'/g,(_,code)=>"('"+code+"','"+originals.find(r=>r.facility_code===code).pin+"'"));
assert.equal((await db.query('select * from hp_private.original_2570')).rows.length,8);
assert.equal((await db.query('select * from hp_transfer_base')).rows.length,8);
await assert.rejects(db.exec("update hp_transfer_base set plan='{}'"),/immutable baseline/);
await db.exec(`set role authenticated;set test.actor='${actor}'; set test.unit='other';set test.admin='no';`);
const save=({revision=1,status='submitted',changes,reason=null,facility_code='06116'})=>db.query('insert into hp_transfer_events(revision,status,changes,facility_code,fiscal_year,reason) values($1,$2,$3,$4,2570,$5) returning revision',[revision,status,JSON.stringify(changes),facility_code,reason]);
const pair=(a,b)=>({a:[a,'0'],b:['0',b],r58:['0','0']});
await assert.rejects(save({changes:pair(1,1)}),/permission/);
await db.exec("set test.unit='06116'");
await assert.rejects(save({changes:pair(1,1),facility_code:'06121'}),/permission/);
const baseline=(await db.query('select * from hp_transfer_base')).rows[0];
assert.deepEqual(baseline.raw_plan,plan);
assert.equal(baseline.plan.groups[1].rows[0].annual,0);
assert.match(baseline.evidence,/เจ้าของงานยืนยัน/);
assert.equal(baseline.plan.groups.flatMap(g=>g.rows).reduce((s,r)=>s+r.annual,0),1818700);
await assert.rejects(save({changes:{...pair(0,1),r58:['1','0']}}),/overdraw/);
await db.exec("reset role;update hp_spending_reports set revision=4 where facility_code='06116' and period=0;set role authenticated");
await assert.rejects(save({changes:pair(1,1)}),/unverified/);
await db.exec("reset role;update hp_spending_reports set revision=3 where facility_code='06116' and period=0;set role authenticated");
for(const [a,b,total] of [[99,1818601,1818700],[100,1818600,1818701],[null,1818600,1818700]]){
 const modified=structuredClone(plan);
 modified.annual=total;modified.groups[0].rows[0].annual=a;modified.groups[0].rows[1].annual=b;
 await db.exec('reset role');
 await db.query("update hp_spending_reports set payload=$1 where period=0 and facility_code='06116'",[JSON.stringify(modified)]);
 assert.equal((await db.query('select * from hp_private.original_2570')).rows.length,7);
 await db.exec('set role authenticated');
 await assert.rejects(save({changes:pair(1,1)}),/unverified/);
 assert.deepEqual((await db.query('select raw_plan from hp_transfer_base')).rows[0].raw_plan,plan);
}
await db.exec("reset role;update hp_spending_reports set payload=(select raw_plan from hp_transfer_base where facility_code='06116') where period=0 and facility_code='06116';set role authenticated");
for(const [a,b,msg] of [[1,2,/balance/],[101,101,/overdraw/],[-1,-1,/amount/],[null,0,/amount/],[0.001,0,/amount/]])await assert.rejects(save({changes:pair(a,b)}),msg);
await save({status:'draft',changes:pair('1','0')});
await db.exec("set test.unit='other'");
assert.equal((await db.query('select * from hp_transfer_events')).rows.length,0);
await db.exec("set test.unit='06116'");
await assert.rejects(save({revision:1,changes:pair(1,1)}),/workflow/);
await db.exec("set test.unit='06117'");
await assert.rejects(save({facility_code:'06117',changes:pair(1,1)}),/read only/);
await db.exec("reset role");
assert.deepEqual((await db.query("select facility_code from hp_transfer_base where write_enabled order by 1")).rows.map(r=>r.facility_code),['06116','06121']);
// In-memory only. Exercise the annual checks and warning matrix with synthetic plans.
await db.exec("update hp_transfer_base set write_enabled=true where facility_code in ('06117','06118','06119');set role authenticated");
await assert.rejects(save({facility_code:'06117',changes:pair(1,1)}),/group balance/);
await db.exec("set test.unit='viewer'");
assert.equal((await db.query('select * from hp_transfer_base')).rows.length,8);
await assert.rejects(save({revision:2,changes:pair(1,1)}),/permission/);
console.log('SQL guards PASS');
const browser=await chromium.launch({headless:true,channel:'msedge'});
const reviewer=actor.slice(0,-1)+'2',second=actor.slice(0,-1)+'3';
try{
for(const width of [1440,390,391,392,393,1441,394,395,396]){
 const code=width===393?'06121':'06116';
 const role=width===392?'MONITOR':[1441,394,396].includes(width)?'ADMIN':'STAFF';
 const id=role==='ADMIN'?reviewer:code==='06121'?second:actor;
 await db.exec("set test.actor='"+id+"';set test.unit='"+(role==='MONITOR'?'viewer':code)+"';set test.admin='"+(role==='ADMIN'?'yes':'no')+"'");
 let dialogText='';

 const p=await browser.newPage({viewport:{width,height:980},serviceWorkers:'block'});
 p.setDefaultTimeout(8000);
 p.on('dialog',async d=>{dialogText=d.message();await d.accept(d.type()==='prompt'?'ทบทวนยอด':undefined)});
 p.on('pageerror',e=>console.error(e.message));
 await p.addInitScript(id=>sessionStorage.setItem('khp-session',JSON.stringify({access_token:'fixture',expires_at:Date.now()/1000+3600,hp_started_at:Date.now(),hp_last_active_at:Date.now(),user:{id}})),id);
 await p.route('**/*',async r=>{
  const u=new URL(r.request().url()),t=u.pathname.split('/').at(-1);
  if(u.hostname==='127.0.0.1'){
   const path=u.pathname.slice(1)||'index.html';
   return fs.existsSync(path)?r.fulfill({path}):r.abort();
  }
  if(!u.pathname.includes('/rest/v1/'))return r.abort();
  let json=[];
  if(t==='hp_facilities')json=JSON.parse(fs.readFileSync('src/config/facilities.json'));
  if(t==='hp_user_facilities')json=[{user_id:id,role,facility_code:role==='MONITOR'?null:code}];
  if(['hp_transfer_base','hp_transfer_events'].includes(t))json=(r.request().method()==='POST'?await save(r.request().postDataJSON()):await db.query('select * from '+t+" where facility_code='"+u.searchParams.get('facility_code').slice(3)+"'"+(t.endsWith('events')?' order by revision desc':''))).rows;
  if(width===391&&t==='hp_transfer_base'){
   json[0].plan.groups[0].rows[1].annual=null;
   json[0].plan.groups[0].rows[1].id='r59';
  }
  return r.fulfill({json});
 });
 await p.goto('http://127.0.0.1/#unit/'+code+'/team');
 const ready=()=>p.waitForFunction(()=>document.querySelector('#refresh')?.disabled===false);
 await ready();
 const link=p.locator('a[href="#finance"]').first();
 if(!await link.isVisible())console.log(await p.locator('button:visible').allTextContents().then(x=>x.slice(0,6)));
 if(width<400)await p.click('#menu-toggle');await link.click();
 await ready();
 await p.selectOption('#year','2570');await ready();
 console.log(width,p.url(),await p.inputValue('#facility'));
 const inputs=p.locator('#transfers input'),send=p.locator('[data-save=submitted]');
 if(width===391){
  await p.locator('#transfers tbody').waitFor();
  assert.match(await p.locator('#transfers tbody').innerText(),/r59.*ไม่ระบุ/s);
  assert.equal(await inputs.count(),0);
  assert.equal(await send.count(),0);
  console.log('Missing annual read only PASS');await p.close();continue;
 }
 await p.locator('#transfers tbody').waitFor();
 if(width===392){
  assert(await inputs.first().isDisabled());assert.equal(await send.count(),0);
  console.log('Viewer PASS');await p.close();continue;
 }
 if(role==='ADMIN'){
  assert(await inputs.first().isDisabled());assert.equal(await send.count(),0);
  const approve=p.locator('[data-save=approved]'),field=p.locator('[data-approval]');
  assert.match(await p.locator('[data-review]').innerText(),/สูงกว่ายอดหลังปรับ/);
  assert.match(await p.locator('[data-review]').innerText(),/ขาดแผน พ.ย./);
  assert(await approve.isDisabled());
  await field.fill('  \t\n\u00a0');assert(await approve.isDisabled());
  await field.fill('ตรวจแผนรายเดือนแล้ว');assert(await approve.isEnabled());
  if(width===1441){console.log('Desktop approval guards PASS');await p.close();continue}
  if(width===394){
   assert.equal(await p.locator('[data-save=approved]').count(),1);
   await assert.rejects(save({revision:3,status:'returned',changes:pair('10.01','10.01')}),/reason/);
   await p.click('[data-save=returned]');
   await p.locator('#transfers h3').filter({hasText:'ส่งคืนแก้ไข'}).waitFor();
  }else{
   const review={revision:5,status:'approved',changes:pair('9.99','9.99')};
   for(const reason of [null,'','  ','\t\n','\u200b\u00a0'])await assert.rejects(save({...review,reason}),/approval reason required/);
   await assert.rejects(save({...review,changes:pair('1','1'),reason:'ตรวจแล้ว'}),/workflow/);
   await db.exec("reset role;update hp_spending_reports set revision=4 where period=0 and facility_code='06116';set role authenticated");
   await assert.rejects(save({...review,reason:'ตรวจแล้ว'}),/unverified/);
   await db.exec("reset role;update hp_spending_reports set revision=3 where period=0 and facility_code='06116';set role authenticated");
   await p.click('[data-save=approved]');
   await p.locator('#transfers h3').filter({hasText:'อนุมัติแล้ว'}).waitFor();
   assert.match(await p.locator('#transfers').innerText(),/ตรวจแผนรายเดือนแล้ว/);
   assert.equal(await field.count(),0);
   await assert.rejects(db.exec("update hp_transfer_events set reason='changed' where revision=5"),/permission denied/);
  }
  console.log('Review PASS',width);await p.close();continue;
 }
 if(width===395)assert.match(await p.locator('#transfers').innerText(),/ทบทวนยอด/);
 assert(await inputs.nth(4).isDisabled());
 assert.match(await p.locator('#transfers tbody tr').last().innerText(),/0\.00/);
 const table=p.locator('#transfers table');
 const monthly=await table.locator('tbody tr').first().locator('td').allTextContents();
 assert.deepEqual(monthly.slice(-2),code==='06116'?['65.00','30.00']:['7.00','8.00']);
 assert.deepEqual((await table.locator('tbody tr').nth(1).locator('td').allTextContents()).slice(-2),['0.00','ไม่ระบุ']);
 assert.deepEqual((await table.locator('tfoot td').allTextContents()).slice(-2),[code==='06116'?'65.00':'7.00','ข้อมูลไม่ครบ']);
 await inputs.first().fill('100.01');assert(await send.isDisabled());
 await inputs.first().fill('-1');assert(await send.isDisabled());
 await inputs.first().fill('10.01');await inputs.nth(3).fill('0');assert(await send.isDisabled());
 await inputs.nth(3).fill('10.01');assert(await send.isEnabled());
 assert.equal((await table.innerText()).includes('⚠'),code==='06116');
 await inputs.first().fill('5');await inputs.nth(3).fill('5');
 assert(!(await table.innerText()).includes('⚠'));
 await inputs.first().fill('10.01');await inputs.nth(3).fill('10.01');
 assert.match(await p.locator('#transfers tfoot').innerText(),/1,818,700\.00.*1,818,700\.00/s);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if([390,393,395].includes(width)){
  if(width===395){await inputs.first().fill('9.99');await inputs.nth(3).fill('9.99')}
  await send.click();
  await p.locator('#transfers h3').filter({hasText:'รออนุมัติ'}).waitFor();
  assert(dialogText.includes(code)&&dialogText.includes('2570')&&dialogText.includes('ผลต่าง 0.00'));
  assert(await inputs.first().isDisabled());assert.equal(await send.count(),0);
  if(width===390){
   await assert.rejects(save({revision:2,changes:pair(1,1)}),/workflow/);
   await assert.rejects(save({revision:3,status:'draft',changes:pair(1,1)}),/workflow/);
   await db.exec("set test.admin='yes'");
   await assert.rejects(save({revision:3,status:'approved',changes:pair('10.01','10.01')}),/workflow/);
  }
 }
 await p.selectOption('#year','2569');await ready();assert.equal(await inputs.count(),0);
 console.log('PASS',width);await p.close();
}
}finally{await browser.close()}
await db.exec('reset role');
assert.deepEqual((await db.query('select payload from hp_spending_reports where period=0 order by facility_code')).rows.map(r=>r.payload),originals.map(r=>r.payload));
const events=(await db.query('select * from hp_transfer_events order by facility_code,revision')).rows;
assert.deepEqual(events.map(e=>e.status),['draft','submitted','returned','submitted','approved','submitted']);
assert.equal(events[5].facility_code,'06121');
assert.deepEqual(events[5].plan_warnings,['b:missing']);
assert.deepEqual(events[4].plan_warnings,['a:above','b:missing']);
assert.equal(events[5].actor,second);
assert.equal(events[4].actor,reviewer);
assert.equal(events[4].reason,'ตรวจแผนรายเดือนแล้ว');
assert.match(events[4].snapshot.evidence,/rev 3/);
assert.deepEqual(events[4].plan_warnings,events[3].plan_warnings);
assert.equal(events[3].actor,actor);
assert.equal(events[4].changes.a[0],'9.99');
assert(events.every(e=>e.created_at));
for(const [facility_code,value,expected] of [['06118',10,['a:above']],['06119',1,[]],['06121','10.01',['b:missing']]]){
 const changes=pair(value,value);
 await db.exec("set role authenticated;set test.unit='"+facility_code+"';set test.actor='"+actor+"';set test.admin='no'");
 if(facility_code!=='06121')await save({facility_code,changes});
 await db.exec("set test.actor='"+reviewer+"';set test.admin='yes'");
 const approval={facility_code,revision:2,status:'approved',changes};
 if(expected.length)await assert.rejects(save(approval),/approval reason required/);
 await save({...approval,reason:expected.length?'ตรวจแล้ว':null});
 const [event]=(await db.query("select * from hp_transfer_events where status='approved'")).rows;
 assert.deepEqual(event.plan_warnings,expected);
 assert.equal(event.reason,expected.length?'ตรวจแล้ว':null);
 assert.equal(event.actor,reviewer);assert(event.created_at);
 console.log('Approval PASS',facility_code,expected);
}
console.log('Independent units, return, resubmit, approval and originals PASS');
