import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {analyzeTransferDraft} from '../src/views/transfer-detail-core.js';
const require=createRequire(import.meta.url),{PGlite}=require('@electric-sql/pglite'),{chromium}=require('playwright-core');
const db=new PGlite(),uid='00000000-0000-0000-0000-000000000001';
const plan={annual:2100,source_issues:['fixture'],groups:[
 {id:'a',label:'ฝ่าย A',annual:500,rows:[{id:'a1',label:'แหล่งเงิน A',annual:500,input:true}]},
 {id:'b',label:'ฝ่าย B',annual:1500,rows:[{id:'hb',label:'หัวหมวดย่อย B',input:false},{id:'b1',label:'ของเดิม B',annual:1500,input:true}]},
 {id:'c',label:'ฝ่าย C',annual:100,rows:[{id:'c1',label:'ยังไม่ระบุ C',annual:null,input:true}]}
]};
const original=JSON.stringify(plan);
const one={changes:{a1:['120',null]},advanced:{new_items:[{id:'n1',group:'b',heading:'hb',label:'จัดสรรเข้าหัวหมวด',amount:'120'}],allocations:[{line:'n1',source:'b1',origin:'อุปกรณ์เดิม',original:'230',items:[{label:'ปลายทาง A',amount:'190'},{label:'ปลายทาง B',amount:'160'}]}],edges:[{from:'a1',to:'n1',amount:'120'}]}};
const two={changes:{a1:['180',null],c1:[null,'40']},advanced:{new_items:[{id:'n1',group:'b',label:'ปรับพื้นที่จำลอง',amount:'140'}],allocations:[],edges:[{from:'a1',to:'n1',amount:'140'},{from:'a1',to:'c1',amount:'40'}]}};
for(const [draft,delta,internal] of [[one,12000,35000],[two,18000,0]]){
 const report=analyzeTransferDraft(plan,draft.changes,draft.advanced);
 assert.equal(report.out,delta);assert.equal(report.inc,delta);assert.equal(report.allocated,internal);assert.equal(report.paired,true);
 assert.deepEqual(analyzeTransferDraft(plan,draft.changes,report.advanced),report);
}
assert.deepEqual(analyzeTransferDraft(plan,two.changes,two.advanced).unknown,['c1']);
assert.throws(()=>analyzeTransferDraft(plan,one.changes,{...one.advanced,allocations:[]}),/ผูก/);
assert.throws(()=>analyzeTransferDraft(plan,one.changes,{...one.advanced,allocations:[...one.advanced.allocations,...one.advanced.allocations]}),/ซ้ำ/);
assert.equal(JSON.stringify(plan),original);

const file=fs.readdirSync('supabase/migrations').find(name=>name.endsWith('_hp_finance_detailed_drafts_2570.sql'));
if(!file)throw new Error('Staging migration filename not present');
await db.exec(`create role anon;create role authenticated;create role service_role;
create schema auth;create schema hp_private;grant usage on schema auth,hp_private to authenticated;
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.actor',true),'')::uuid$$;
create function hp_private.spending_manager(text) returns boolean language sql as $$select current_setting('test.unit',true)=$1$$;
create table public.hp_transfer_base(facility_code text primary key,fiscal_year integer,evidence text,plan jsonb,write_enabled boolean);
create table public.hp_transfer_events(facility_code text,status text);
grant select on public.hp_transfer_base,public.hp_transfer_events to authenticated;`);
for(const code of ['06117','06118','06120'])await db.query('insert into public.hp_transfer_base values($1,2570,$2,$3,false)',[code,'pinned synthetic',original]);
await db.exec(fs.readFileSync('supabase/migrations/'+file,'utf8'));
const setUnit=async code=>db.exec(`set role authenticated;set test.actor='${uid}';set test.unit='${code}'`);
const append=({facility_code,fiscal_year=2570,revision=1,changes,advanced})=>db.query(
 'insert into hp_transfer_detail_drafts (facility_code,fiscal_year,revision,changes,advanced) values($1,$2,$3,$4,$5) returning revision',
 [facility_code,fiscal_year,revision,JSON.stringify(changes),JSON.stringify(advanced)]);
const select=code=>db.query('select revision,changes,advanced from hp_transfer_detail_drafts where facility_code=$1 order by revision desc',[code]);
await setUnit('06117');
await assert.rejects(append({facility_code:'06118',...one}),/permission/);
await assert.rejects(append({facility_code:'06117',...one,advanced:{...one.advanced,allocations:[]}}),/heading without allocation/);
await assert.rejects(append({facility_code:'06117',...one,advanced:{...one.advanced,allocations:[{...one.advanced.allocations[0],source:'a1'}]}}),/wrong heading source/);
await assert.rejects(append({facility_code:'06117',...one,advanced:{...one.advanced,edges:[{from:'a1',to:'n1',amount:'121'}]}}),/funding link total/);
await assert.rejects(append({facility_code:'06117',...one,advanced:{...one.advanced,allocations:[{...one.advanced.allocations[0],original:'240'}]}}),/internal allocation balance/);
await assert.rejects(append({facility_code:'06117',...one,advanced:{...one.advanced,allocations:[...one.advanced.allocations,...one.advanced.allocations]}}),/invalid internal allocation/);
assert.deepEqual((await append({facility_code:'06117',...one})).rows,[{revision:1}]);
const first=(await select('06117')).rows[0];assert.deepEqual(first.advanced,one.advanced);assert.deepEqual(first.changes,one.changes);
await setUnit('06118');
assert.deepEqual((await select('06117')).rows,[]);
assert.deepEqual((await append({facility_code:'06118',...two})).rows,[{revision:1}]);
assert.deepEqual((await select('06118')).rows[0].advanced,two.advanced);
await assert.rejects(db.exec('update hp_transfer_detail_drafts set fiscal_year=2569'),/permission denied/);
await assert.rejects(db.exec('select actor from hp_transfer_detail_drafts'),/permission denied/);
await db.exec('reset role;set role anon');
await assert.rejects(db.exec('select revision from hp_transfer_detail_drafts'),/permission denied/);
await db.exec('reset role');
assert.equal((await db.query('select count(*)::int n from hp_transfer_events')).rows[0].n,0);
assert.deepEqual((await db.query('select plan from hp_transfer_base')).rows.map(r=>r.plan),[plan,plan,plan]);
console.log('Static calculation + exact PGlite: both patterns, scoped readback, write-guards and unchanged official workflow PASS');

const executablePath=process.env.TEST_CHROMIUM||await require('@sparticuz/chromium').executablePath();
const browser=await chromium.launch({executablePath,env:{...process.env,...(process.env.TEST_FONTCONFIG?{FONTCONFIG_FILE:process.env.TEST_FONTCONFIG}:{})},args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
try{
 for(const [width,code,own] of [[1440,'06117',true],[390,'06118',true],[392,'06120',false]]){
  await setUnit(own?code:'other');
  const page=await browser.newPage({viewport:{width,height:950},serviceWorkers:'block'});
  page.setDefaultTimeout(9000);
  await page.addInitScript(id=>sessionStorage.setItem('khp-session',JSON.stringify({access_token:'fixture',expires_at:Date.now()/1000+3600,hp_started_at:Date.now(),hp_last_active_at:Date.now(),user:{id}})),uid);
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url()), table=url.pathname.split('/').at(-1);
   if(url.hostname==='127.0.0.1'){
    const path=url.pathname.slice(1)||'index.html';return fs.existsSync(path)?route.fulfill({path}):route.abort();
   }
   if(!url.pathname.includes('/rest/v1/'))return route.abort();
   let json=[];
   if(table==='hp_facilities')json=JSON.parse(fs.readFileSync('src/config/facilities.json'));
   if(table==='hp_user_facilities')json=[{user_id:uid,role:own?'STAFF':'MONITOR',facility_code:own?code:null}];
   if(table==='hp_transfer_base')json=(await db.query('select * from hp_transfer_base where facility_code=$1',[code])).rows;
   if(table==='hp_transfer_detail_drafts'){
    if(route.request().method()==='POST')assert.equal(url.searchParams.get('select'),'revision');
    json=(route.request().method()==='POST'?await append(route.request().postDataJSON()):await select(code)).rows.slice(0,1);
   }
   return route.fulfill({json});
  });
  async function openFinance(){
   await page.goto('http://127.0.0.1/#unit/'+code+'/team');
   await page.waitForFunction(()=>document.querySelector('#refresh')?.disabled===false);
   if(width<400)await page.click('#menu-toggle');
   await page.locator('a[href="#finance"]').first().click();
   await page.selectOption('#year','2570');
   await page.locator('#transfers tbody').first().waitFor();
  }
  await openFinance();
  assert.equal(await page.locator('[data-save=submitted],[data-save=approved]').count(),0);
  if(own){
   await page.locator('[data-finance-corrections]').waitFor();
   assert.match(await page.locator('[data-finance-corrections]').innerText(),/ตรวจยอดแผนอนุมัติรายปี/);
   assert.match(await page.locator('#transfers [role=status]').innerText(),/(120|180)\.00.*(120|180)\.00/);
   await page.locator('[data-draft-new-row] [data-draft-label]').fill('ชื่อแก้ไข');
   const response=page.waitForResponse(r=>r.url().includes('/rest/v1/hp_transfer_detail_drafts')&&r.request().method()==='POST');
   await page.locator('[data-save-proposal]').click();
   assert.equal((await response).status(),200);
   await page.locator('#transfers').getByText(/บันทึกล่าสุด/).waitFor();
   assert.equal(await page.locator('[data-draft-new-row] [data-draft-label]').inputValue(),'ชื่อแก้ไข');
   await page.goto('about:blank');
   await openFinance();
   assert.equal(await page.locator('[data-draft-new-row] [data-draft-label]').inputValue(),'ชื่อแก้ไข');
  }else assert.equal(await page.locator('[data-save-proposal],[data-finance-corrections]').count(),0);
  await page.close();
 }
 console.log('Actual Finance navigation PC/mobile: edit, POST, reread, item heading warnings, and viewer read-only PASS');
}finally{await browser.close();await db.close()}
