import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url), {PGlite}=require('@electric-sql/pglite');
const {chromium}=require('playwright-core');
const db=new PGlite(), user='00000000-0000-0000-0000-000000000001';
const units=['06116','06117','06118','06119','06120','06121','06122','45030'];
const plan={annual:100,groups:[{id:'5',annual:100,rows:[{id:'r1',label:'ยอดที่ยังไม่ระบุ',input:true,annual:null},{id:'r2',label:'ยอดที่ระบุแล้ว',input:true,annual:100,months:[40,30]}]}]};
const migration=fs.readFileSync('supabase/migrations/20261221104410_hp_finance_provisional_drafts_2570.sql','utf8');
await db.exec(`
create role anon;create role authenticated;create role service_role;
create schema hp_private;create schema auth;
grant usage on schema hp_private,auth to authenticated;
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.actor',true),'')::uuid$$;
create function hp_private.spending_manager(text) returns boolean language sql as $$select current_setting('test.manager',true)=$1$$;
create table public.hp_transfer_base(facility_code text primary key,fiscal_year int,evidence text,plan jsonb,write_enabled boolean);
create table public.hp_transfer_events(facility_code text,status text);
grant select on public.hp_transfer_base,public.hp_transfer_events to authenticated;
`);
for(const code of units)await db.query('insert into public.hp_transfer_base values ($1,2570,$2,$3,$4)',[code,'pinned source',JSON.stringify(plan),['06116','06121'].includes(code)]);
await db.exec(migration);
await db.exec(`set role authenticated;set test.actor='${user}';set test.manager='06117'`);
const insert=(row)=>db.query('insert into hp_transfer_proposals (facility_code,fiscal_year,revision,changes) values ($1,$2,$3,$4) returning revision',[row.facility_code,row.fiscal_year,row.revision,JSON.stringify(row.changes)]);
const proposal=(changes={r1:['10',null],r2:[null,'10']},facility_code='06117',revision=1,fiscal_year=2570)=>({facility_code,fiscal_year,revision,changes});
await assert.rejects(insert(proposal(undefined,'06118')),/permission/);
await assert.rejects(insert(proposal(undefined,'06117',1,2569)),/permission/);
await assert.rejects(insert(proposal({r999:[1,1]})),/no rows/);
await assert.rejects(insert(proposal({r2:['100.01',null]})),/overdraw/);
await assert.rejects(insert(proposal({r2:['-1',null]})),/invalid proposal amount/);
await assert.rejects(insert(proposal({r2:[null,null]})),/empty proposal item/);
assert.deepEqual((await insert(proposal())).rows,[{revision:1}]);
await assert.rejects(insert(proposal()),/revision changed/);
assert.deepEqual((await insert(proposal({r1:['11',null]},'06117',2))).rows,[{revision:2}]);
await assert.rejects(db.exec("update hp_transfer_proposals set changes='{}'"),/permission denied/);
await assert.rejects(db.exec('delete from hp_transfer_proposals'),/permission denied/);
await assert.rejects(db.exec('select actor from hp_transfer_proposals'),/permission denied/);
await db.exec("set test.manager='06118'");
assert.deepEqual((await db.query('select revision from hp_transfer_proposals')).rows,[]);
await db.exec("set test.manager='06116'");
await assert.rejects(insert(proposal(undefined,'06116')),/use official workflow/);
await db.exec('reset role;set role anon');
await assert.rejects(db.exec('select revision from hp_transfer_proposals'),/permission denied/);
await db.exec('reset role');
assert.equal((await db.query('select count(*)::int AS n from public.hp_transfer_events')).rows[0].n,0);
assert.deepEqual((await db.query('select plan from public.hp_transfer_base order by facility_code limit 1')).rows[0].plan,plan);
console.log('Isolated SQL: scope, unknown values, append-only, reconciliation separation and no approvals PASS');

const executablePath=process.env.TEST_CHROMIUM || await require('@sparticuz/chromium').executablePath();
const browser=await chromium.launch({executablePath,args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
try{
 for(const [width,role,code] of [[1440,'STAFF','06117'],[390,'STAFF','06118'],[392,'MONITOR','06119']]){
  await db.exec(`set role authenticated;set test.actor='${user}';set test.manager='${role==='STAFF'?code:'viewer'}'`);
  const p=await browser.newPage({viewport:{width,height:950},serviceWorkers:'block'});
  p.setDefaultTimeout(8000);
  await p.addInitScript(id=>sessionStorage.setItem('khp-session',JSON.stringify({access_token:'fixture',expires_at:Date.now()/1000+3600,hp_started_at:Date.now(),hp_last_active_at:Date.now(),user:{id}})),user);
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url()),t=u.pathname.split('/').at(-1);
   if(u.hostname==='127.0.0.1'){
    const path=u.pathname.slice(1)||'index.html';return fs.existsSync(path)?r.fulfill({path}):r.abort();
   }
   if(!u.pathname.includes('/rest/v1/'))return r.abort();
   let json=[];
   if(t==='hp_facilities')json=JSON.parse(fs.readFileSync('src/config/facilities.json'));
   if(t==='hp_user_facilities')json=[{user_id:user,role,facility_code:role==='STAFF'?code:null}];
   if(t==='hp_transfer_base')json=(await db.query('select * from hp_transfer_base where facility_code=$1',[code])).rows;
   if(t==='hp_transfer_proposals')json=(r.request().method()==='POST'
    ?await insert(r.request().postDataJSON())
    :await db.query('select revision,changes,created_at from hp_transfer_proposals where facility_code=$1 order by revision desc limit 1',[code])).rows;
   return r.fulfill({json});
  });
  await p.goto('http://127.0.0.1/#unit/'+code+'/team');
  await p.waitForFunction(()=>document.querySelector('#refresh')?.disabled===false);
  if(width<400)await p.click('#menu-toggle');
  await p.locator('a[href="#finance"]').first().click();await p.selectOption('#year','2570');
  await p.locator('#transfers tbody').waitFor();
  const fields=p.locator('[data-transfer-proposal]'), button=p.locator('[data-save-proposal]');
  assert.match(await p.locator('#transfers tbody').innerText(),/ไม่ระบุ/);
  assert.equal(await p.locator('[data-save=submitted],[data-save=approved]').count(),0);
  if(role==='MONITOR'){assert.equal(await fields.count(),0);await p.close();continue}
  assert.equal(await fields.count(),4);
  await fields.first().fill('12.50');await fields.nth(3).fill('8.50');
  assert.match(await p.locator('#transfers [role=status]').innerText(),/ยังไม่สมดุล/);
  await button.click();
  await p.getByText(/บันทึกล่าสุด/).waitFor();
  assert.equal(await fields.first().inputValue(),'12.50');
  assert.equal(await fields.nth(3).inputValue(),'8.50');
  await p.close();
 }
 console.log('Actual finance page with synthetic accounts: PC/mobile draft save and read-only reviewer PASS');
}finally {await browser.close();await db.close()}
