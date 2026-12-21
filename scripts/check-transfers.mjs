import {createRequire} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {PGlite}=require('@electric-sql/pglite'),{chromium}=require('playwright');
const db=new PGlite(), actor='00000000-0000-0000-0000-000000000001';
const plan={annual:150,groups:[{rows:[{id:'a',label:'จำลอง A',annual:100,input:true},{id:'b',label:'จำลอง B',annual:50,input:true}]}]};
await db.exec(`create role authenticated; create role anon; create schema hp_private; create schema auth;
create function auth.uid() returns uuid language sql as $$select current_setting('test.actor')::uuid$$;
create function hp_private.spending_manager(text) returns boolean language sql as $$select current_setting('test.unit')=$1$$;
create function hp_private.is_admin() returns boolean language sql as $$select current_setting('test.admin')='yes'$$;
create table hp_spending_reports(facility_code text,fiscal_year int,period int,status text,payload jsonb);
insert into hp_spending_reports values ('06116',2570,0,'plan','${JSON.stringify(plan)}'),('06116',2570,10,'confirmed','{"amounts":{"a":20,"b":0}}');
alter table hp_spending_reports add id int default 1, add revision int default 3;
insert into hp_spending_reports select code,2570,0,'plan',payload,1,3 from hp_spending_reports cross join unnest(array['06117','06118','06119','06120','06121','06122','45030']) code where period=0;`);
const fingerprint=(await db.query("select encode(sha256(convert_to(jsonb_build_array(id,revision,payload)::text,'UTF8')),'hex') pin from hp_spending_reports where period=0")).rows[0].pin;
await db.exec(fs.readFileSync('supabase/staging_transfers.sql','utf8').replace(/[a-f0-9]{64}/g,fingerprint));
assert.equal((await db.query('select * from hp_private.original_2570')).rows.length,8);
assert.equal((await db.query('select * from hp_transfer_base')).rows.length,1);
await assert.rejects(db.exec("update hp_transfer_base set plan='{}'"),/immutable baseline/);
await db.exec(`update hp_transfer_base set protected_amounts='{"a":30,"b":0}',verified_until=now()+interval '1 hour';
set role authenticated;set test.actor='${actor}'; set test.unit='other';set test.admin='no';`);
const save=({revision=1,status='submitted',changes,facility_code='06116'})=>db.query('insert into hp_transfer_events(revision,status,changes,facility_code,fiscal_year) values($1,$2,$3,$4,2570) returning revision',[revision,status,JSON.stringify(changes),facility_code]);
const pair=(a,b)=>({a:[a,'0'],b:['0',b]});
await assert.rejects(save({changes:pair(1,1)}),/permission/);
await db.exec("set test.unit='06116'");
await assert.rejects(save({changes:pair(1,1),facility_code:'other'}),/permission/);
for(const [a,b,total] of [[99,51,150],[100,50,151],[null,50,150]]){
 const modified=structuredClone(plan);
 modified.annual=total;modified.groups[0].rows[0].annual=a;modified.groups[0].rows[1].annual=b;
 await db.exec('reset role');
 await db.query("update hp_spending_reports set payload=$1 where period=0 and facility_code='06116'",[JSON.stringify(modified)]);
 assert.equal((await db.query('select * from hp_private.original_2570')).rows.length,7);
 await db.exec('set role authenticated');
 await assert.rejects(save({changes:pair(1,1)}),/unverified/);
 assert.deepEqual((await db.query('select plan from hp_transfer_base')).rows[0].plan,plan);
}
await db.exec("reset role;update hp_spending_reports set payload=(select plan from hp_transfer_base) where period=0 and facility_code='06116';set role authenticated");
for(const [a,b,msg] of [[1,2,/balance/],[71,71,/protected/],[-1,-1,/amount/],[null,0,/amount/],[0.001,0,/amount/]])await assert.rejects(save({changes:pair(a,b)}),msg);
await save({status:'draft',changes:pair('1','0')});
await db.exec("set test.unit='other'");
assert.equal((await db.query('select * from hp_transfer_events')).rows.length,0);
await db.exec("set test.unit='06116';reset role;update hp_transfer_base set protected_amounts=protected_amounts-'a';set role authenticated");
await assert.rejects(save({revision:2,changes:pair(1,1)}),/amount/);
await db.exec(`reset role;update hp_transfer_base set protected_amounts='{"a":30,"b":0}';set role authenticated`);
console.log('SQL guards PASS');
const browser=await chromium.launch({headless:true,channel:'msedge'});
try{
for(const width of [1440,390,391]){
 const p=await browser.newPage({viewport:{width,height:980},serviceWorkers:'block'});
 p.setDefaultTimeout(5000);
 p.on('pageerror',e=>console.error(e.message));
 await p.addInitScript(id=>sessionStorage.setItem('khp-session',JSON.stringify({access_token:'fixture',expires_at:Date.now()/1000+3600,hp_started_at:Date.now(),hp_last_active_at:Date.now(),user:{id}})),actor);
 await p.route('**/*',async r=>{
  const u=new URL(r.request().url()),t=u.pathname.split('/').at(-1);
  if(u.hostname==='127.0.0.1'){
   const path=u.pathname.slice(1)||'index.html';
   return fs.existsSync(path)?r.fulfill({path}):r.abort();
  }
  if(!u.pathname.includes('/rest/v1/'))return r.abort();
  let json=[];
  if(t==='hp_facilities')json=JSON.parse(fs.readFileSync('src/config/facilities.json'));
  if(t==='hp_user_facilities')json=[{user_id:actor,role:'STAFF',facility_code:'06116'}];
  if(['hp_transfer_base','hp_transfer_events'].includes(t))json=(r.request().method()==='POST'?await save(r.request().postDataJSON()):await db.query('select * from '+t+(t.endsWith('events')?' order by revision desc':''))).rows;
  if(width===391&&t==='hp_transfer_base'){
   json[0].plan.groups[0].rows[1].annual=null;
   json[0].plan.groups[0].rows[1].id='r58';
  }
  return r.fulfill({json});
 });
 await p.goto('http://127.0.0.1/#unit/06116/team');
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
  assert.match(await p.locator('#transfers tbody').innerText(),/r58.*ไม่ระบุ/s);
  assert.equal(await inputs.count(),0);
  assert.equal(await send.count(),0);
  console.log('Missing annual read only PASS');await p.close();continue;
 }
 await inputs.first().fill('70.01');assert(await send.isDisabled());
 await inputs.first().fill('-1');assert(await send.isDisabled());
 await inputs.first().fill('10.01');await inputs.nth(3).fill('0');assert(await send.isDisabled());
 await inputs.nth(3).fill('10.01');assert(await send.isEnabled());
 assert.match(await p.locator('#transfers tfoot').innerText(),/150.00.*150.00/s);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(width===390){await send.click();await p.locator('#transfers h3').filter({hasText:'รออนุมัติ'}).waitFor()}
 await p.selectOption('#year','2569');await ready();assert.equal(await inputs.count(),0);
 console.log('PASS',width);await p.close();
}
}finally{await browser.close()}
const approval={revision:3,status:'approved',changes:pair('10.01','10.01')};
await assert.rejects(save(approval),/workflow/);
await db.exec("set test.actor='00000000-0000-0000-0000-000000000002';set test.admin='yes'");
await save(approval);
await db.exec('reset role');
assert.deepEqual((await db.query('select payload from hp_spending_reports where period=0')).rows.map(r=>r.payload),Array(8).fill(plan));
console.log('Approval and original PASS');
