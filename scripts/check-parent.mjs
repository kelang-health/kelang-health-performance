// Isolated PGlite only. No production connection or service credentials.
import {createRequire} from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {PGlite}=require('@electric-sql/pglite');
const db=new PGlite();
const read=name=>fs.readFileSync('supabase/migrations/'+name+'.sql','utf8').replaceAll('\r','');
const codes=['06116','06117','06118','06119','06120','06121','06122','45030'];
const targets=['06119','45030'];
const zero={'06119':{r22:'3',r23:'4',r52:'7',r54:'7',r55:'8',r58:'11'},'45030':{r120:'8'},'06116':{r58:'8'}};
const hierarchy={'06117':['r44',864000,1903690,[45000,9000,9000,9000]],'06122':['r51',837600,1560403,[30000,7800,8500,8500,9000,6000]]};
const originals={},pins={};
const actor='00000000-0000-0000-0000-000000000001';
await db.exec(`create role authenticated;create role anon;create schema hp_private;create schema auth;
create function auth.uid() returns uuid language sql as $$ select current_setting('test.actor')::uuid $$;
create view public.hp_user_facilities as select auth.uid() user_id,current_setting('test.role') role,current_setting('test.unit') facility_code;
create function hp_private.session_valid() returns boolean language sql as $$select auth.uid() is not null and current_setting('test.session',true)='valid'$$;
create function hp_private.spending_view(code text) returns boolean language sql as $$ SELECT hp_private.session_valid() AND EXISTS(SELECT 1 FROM public.hp_user_facilities p WHERE p.user_id=(SELECT auth.uid()) AND (p.role IN ('ADMIN','MONITOR') OR p.role='STAFF' AND p.facility_code=code)) $$;
create function hp_private.spending_manager(code text) returns boolean language sql as $$ SELECT hp_private.session_valid() AND EXISTS(SELECT 1 FROM public.hp_user_facilities p WHERE p.user_id=(SELECT auth.uid()) AND (p.role='ADMIN' OR p.role IN ('STAFF','MONITOR') AND p.facility_code=code)) $$;
create function hp_private.is_admin() returns boolean language sql security definer as $$select hp_private.session_valid() and exists(select 1 from public.hp_user_facilities p where p.user_id=(select auth.uid()) and p.role='ADMIN')$$;
set test.session='valid';
create table hp_spending_reports(id int,facility_code text,fiscal_year int default 2570,period int,revision bigint,status text,payload jsonb,confirmed_at timestamptz default now(),unique(facility_code,period));`);
for(const code of codes){
 const annual=({'06118':2395850,'06120':1784390,'06117':2900000,'06122':2357903,'06119':1486100,'45030':4928810,'06116':1818700})[code]??1000;
 const revision=code==='06116'?3:2;
 const groups=[{id:'1',annual,rows:[{id:'a',input:true,label:'จำลอง A',annual:500,months:[300,180]},{id:'b',input:true,label:'จำลอง B',annual:annual-500,months:[10,5]}]}];
 for(const [id,grp] of Object.entries(zero[code]??{})){
  let g=groups.find(g=>g.id===grp);
  if(!g){g={id:grp,annual:0,rows:[]};groups.push(g)}
  g.rows.push({id,input:true,label:'จำลอง '+id,annual:null,months:Array(12).fill(null)});
 }
 if(hierarchy[code]){
  const [id,total,group,monthly]=hierarchy[code],fon=code==='06117';
  groups[0].id='2';groups[0].annual-=group;groups[0].rows[1].annual-=group;
  groups.push({id:'6',annual:group,rows:[
   {id,input:false,label:'แม่ '+id,annual:total,source_cells:{[fon?'Q':'R']:total},months:Array(12).fill(fon?72000:null)},
   ...monthly.map((n,i)=>({id:'r'+((fon?45:52)+i),input:true,label:'ลูก '+i,annual:null,months:Array(12).fill(n)})),
   {id:'other',input:true,label:'อื่น',annual:group-total,months:[0,0]}]});
  if(fon)groups.push({id:'1',annual:0,rows:[{id:'r8',label:'ยา',annual:null,input:true,months:Array(12).fill(null)}]},
   {id:'11',annual:process.env.BAD_EMPTY?1:0,rows:[{id:'r62',main:true,annual:0,input:false,source_cells:{Q:0}}]});
 }
 if(code==='06120'){
  groups[0].annual-=613400;groups[0].rows[1].annual-=613400;
  groups.push({id:'5',annual:613400,rows:[
   {id:'r41',code:'5.10',source_row:41,input:true,label:'เครื่องพิมพ์จำลอง',annual:12000,source_cells:{Q:12000,K:10200},
    months:[null,null,null,null,null,null,10200,null,null,null,null,null]},
   {id:'rest',input:true,label:'อื่น',annual:603200,months:[0,0]}]},
   {id:'11',annual:0,rows:[{id:'r74',main:true,input:false,annual:0,source_cells:{Q:0}}]});
 }
 if(code==='06118'){
  groups[0].annual-=1341064;groups[0].rows[1].annual-=1341064;
  const rows=[];
  for(let n=79;n<=89;n++){
   const annual=n===79?771250:n===86?422434:null;
   const months=Array(12).fill(0);
   months[0]=annual??(n===81?0:n<86?122400:n===87?422434:0);
   if(n===81)months.splice(0,12,13000,13000,13000,13000,12350,13000,13650,13650,13650,12350,13650,13650);
   rows.push({id:'r'+n,label:'จำลอง '+n,input:annual===null,annual,months,source_row:n,
    code:n===81?'6.1.4.2':'',source_cells:n===81?{I:12350,N:12350}:{Q:annual}});
  }
  rows.push({id:'rest',input:true,label:'อื่น',annual:147380,months:[0,0]});
  groups.push({id:'6',annual:1341064,rows});
 }
 const amounts=Object.fromEntries(groups.flatMap(g=>g.rows.map(r=>[r.id,0])));
 if(code==='06122'){
   const g=groups[0];g.rows[0].label='วัสดุสำนักงาน (ตัวอย่าง)';g.rows[1].label='วัสดุทั่วไป (ตัวอย่าง)';
   for(let i=1;i<=11;i++)if(![2,6].includes(i)){
    const n=i===5?200000:i*1000;
    g.annual-=n;g.rows[1].annual-=n;
    groups.push({id:String(i),annual:n,rows:[{main:true,input:false,id:'head'+i,annual:n,months:[n,...Array(11).fill(0)]},{id:'x'+i,label:'ตัวอย่าง'+' (จำลอง)',annual:n,input:true,months:[n,...Array(11).fill(0)]}]});
   }
   for(let i=0;i<42;i++)groups.at(-1).rows.push({id:'extra'+i,input:true,annual:0,months:Array(12).fill(0),label:'รายการตัวอย่าง '+(i+1)+' สำหรับตรวจการขึ้นหน้าใหม่และการตัดบรรทัดเมื่อชื่อรายการภาษาไทยยาว'});
 }
 if(process.env.DETAIL_QA)for(let i=1;i<=11;i++)if(!groups.some(g=>g.id===String(i)))
  groups.push({id:String(i),annual:0,rows:[{id:'blank'+i,input:true,annual:0,months:Array(12).fill(0),label:'ตัวอย่าง'}]});
 originals[code]={annual,groups};
 for(const m of [0,10,11]){
  const payload=m?{amounts,plan_id:String(+code),plan_revision:revision}:originals[code];
  const row=await db.query("insert into hp_spending_reports(id,facility_code,period,revision,status,payload) values($1,$2,$3,$4,$5,$6) returning encode(sha256(convert_to(jsonb_build_array(id,revision,payload)::text,'UTF8')),'hex') pin",[+code+m,code,m,m?1:revision,m?'confirmed':'plan',JSON.stringify(payload)]);
  pins[code+'-'+m]=row.rows[0].pin;
 }
}
await db.exec(read('20261221073515_hp_finance_transfers_2570').replace(/\('(\d{5})','[a-f0-9]{64}'/g,(_,code)=>"('"+code+"','"+pins[code+'-0']+"'"));
await db.exec(read('20261221224500_hp_transfer_confirmations'));
const enable=code=>db.exec(read((code==='06119'?'20261221224501':'20261221224502')+'_confirm_zero_'+code).replace(/"(10|11)":"[a-f0-9]{64}"/g,(_,m)=>'"'+m+'":"'+pins[code+'-'+m]+'"'));
// Distinct synthetic subjects. ADMIN is global even when assigned elsewhere.
const login=async(code,admin=false)=>{
 const role=admin?'ADMIN':['viewer','monitor'].includes(code)?'MONITOR':'STAFF';
 const unit=code==='monitor'?'other':code;
 const id=actor.slice(0,-1)+(admin?(admin==='second'?'3':'2'):role==='MONITOR'?'4':'1');
 await db.exec("reset role;set test.unit='"+unit+"';set test.role='"+role+"';set test.actor='"+id+"';set role authenticated");
};
const send=(code,out=100,inc=100,status='submitted',reason=null,extra={})=>db.query("insert into hp_transfer_events(facility_code,fiscal_year,revision,status,reason,changes) values($1,2570,$2,$3,$4,$5) returning status,plan_warnings",[code,['approved','returned'].includes(status)?2:1,status,reason,JSON.stringify({...(code==='06118'?{r79:[0,0],r86:[0,0],rest:[0,0]}:{}),...(code==='06120'?{r41:[0,0],rest:[0,0]}:{}),...(hierarchy[code]?{[hierarchy[code][0]]:[0,0],other:[0,0]}:{}),...(code==='06117'?{r8:[0,0]}:{}),a:[out,0],b:[0,inc],...Object.fromEntries(Object.keys(zero[code]??{}).map(k=>[k,[0,0]])),...(code==='06122'?Object.fromEntries(originals[code].groups.flatMap(g=>g.rows.filter(r=>r.id.startsWith('x')||r.id.startsWith('extra')).map(r=>[r.id,[0,0]]))):{}),...extra})]);
await db.exec("update hp_spending_reports set revision=9 where facility_code='45030' and period=10");
await assert.rejects(enable('45030'),/monthly evidence/);
await enable('06119');
assert.deepEqual((await db.query("select facility_code from hp_transfer_base where write_enabled order by 1")).rows.map(r=>r.facility_code),['06116','06119','06121']);
await db.exec("update hp_spending_reports set revision=1 where facility_code='45030' and period=10");
await enable('45030');
await assert.rejects(db.exec("update hp_transfer_base set zero_confirmation=null where facility_code='45030'"),/immutable/);
await assert.rejects(db.exec("update hp_transfer_base set plan='{}' where facility_code='06119'"),/immutable/);
await db.exec(read('20261222090000_hp_parent_budget'));
const activate=code=>db.exec(read((code==='06117'?'20261222090001':'20261222090002')+'_confirm_parent_'+code).replace(/"(10|11)":"[a-f0-9]{64}"/g,(_,m)=>'"'+m+'":"'+pins[code+'-'+m]+'"'));
if(process.env.BAD_EMPTY){
 await assert.rejects(activate('06117'),/invalid empty group/);
 console.log('PASS nonzero empty group blocked');await db.close();process.exit(0);
}
await activate('06117');await activate('06122');
await assert.rejects(db.exec("update hp_transfer_base set parent_confirmation=null where facility_code='06117'"),/immutable/);
const correction=read('20261222100000_confirm_r41_06120');
await assert.rejects(db.exec(correction),/invalid r41 evidence/);
await db.exec(correction.replace(/"pin":"[a-f0-9]{64}"/g,'"pin":"'+pins['06120-0']+'"'));
await assert.rejects(db.exec("update hp_transfer_base set r41_confirmation=null where facility_code='06120'"),/immutable/);
const daily=read('20261222110000_confirm_r81_06118');
await assert.rejects(db.exec(daily),/invalid r81 evidence/);
await db.exec(daily.replace(/"pin":"[a-f0-9]{64}"/g,'"pin":"'+pins['06118-0']+'"'));
await assert.rejects(db.exec("update hp_transfer_base set r81_confirmation=null where facility_code='06118'"),/immutable/);
const projected=(await db.query("select hp_private.resolve_r81_2570(b) p from hp_transfer_base b where facility_code='06118'")).rows[0].p;
const detail=projected.groups[1].rows;
assert.deepEqual(detail.filter(r=>r.input).map(r=>r.id),['r79','r86','rest']);
assert.deepEqual(detail[2].months,originals['06118'].groups[1].rows[2].months.map((v,i)=>[4,9].includes(i)?13000:v));
await db.exec("reset role;create role service_role");
await db.exec(read('20261221133751_hp_finance_detailed_drafts_2570'));
await db.exec(read('20261222160000_year_allocations'));
const rpc=async x=>(await db.query('select hp_year_allocation($1,$2,$3,$4,$5,$6,$7,$8) as s',
 [x.unit_code,x.fy_key,x.mode_key,x.revision_key,x.expected,x.token,x.line_key,x.amounts?JSON.stringify(x.amounts):null])).rows[0].s;
await db.exec("grant usage on schema hp_private,auth to authenticated; grant select on public.hp_user_facilities to authenticated");
await login('06122',true);await db.exec("set test.session='expired'");
await assert.rejects(db.query("select hp_detail_review('06122',1,0,'read',null,null,null)"),/permission/);
await db.exec("reset role;set test.session='valid'");
const bases=(await db.query("select * from hp_transfer_base order by facility_code")).rows;
if(process.env.DETAIL_QA){
 await (await import('./check-detail.mjs')).exercise({db,bases,rpc,send,login,actor,originals,require});
}else{
for(const b of bases){
 const code=b.facility_code;
 assert.deepEqual(b.raw_plan,originals[code]);
 if(code!=='06116')assert.deepEqual(b.plan,b.raw_plan);
 await login('viewer');await assert.rejects(send(code),/permission/);
 await login(code==='06119'?'45030':'06119');await assert.rejects(send(code),/permission/);
 await login(code);
 if(code!=='06118'&&code!=='06120'&&!hierarchy[code]&&!targets.includes(code)&&!['06116','06121'].includes(code)){
  await assert.rejects(send(code),/read only/);console.log(code,'still blocked');continue;
 }
 if(targets.includes(code)){
  const key=Object.keys(zero[code])[0];
  await assert.rejects(send(code,100,101,'submitted',null,{[key]:[1,0]}),/overdraw/);
  await db.exec("reset role;update hp_spending_reports set revision=9 where facility_code='"+code+"' and period=11");
  await login(code);await assert.rejects(send(code),/monthly evidence/);
  await db.exec("reset role;update hp_spending_reports set revision=1 where facility_code='"+code+"' and period=11");
  await login(code);
 }
 if(hierarchy[code]){
  const [id,n]=hierarchy[code],child=code==='06117'?'r45':'r52';
  await assert.rejects(send(code,100,100,'submitted',null,{[child]:[1,0]}),/balance/);
  await assert.rejects(send(code,0,n+1,'submitted',null,{[id]:[n+1,0]}),/overdraw/);
  for(const inbound of [true,false]){
   await db.exec('begin');
   await send(code,inbound?100:0,inbound?0:100,'submitted',null,{[id]:inbound?[0,100]:[100,0]});
   await db.exec('rollback');
  }
 }
 if(code==='06120'){
  await assert.rejects(send(code,0,10201,'submitted',null,{r41:[10201,0]}),/overdraw/);
  await db.exec('begin');
  await send(code,0,10200,'submitted',null,{r41:[10200,0]});
  await db.exec('rollback');
 }
 if(code==='06118'){
  await assert.rejects(send(code,100,100,'submitted',null,{r81:[0,1]}),/balance/);
  for(const [id,n] of [['r79',771250],['r86',422434]]){
   await assert.rejects(send(code,0,n+1,'submitted',null,{[id]:[n+1,0]}),/overdraw/);
   await db.exec('begin');
   const tx=await send(code,0,n,'submitted',null,{[id]:[n,0]});
   assert(tx.rows[0].plan_warnings.includes('r79:schedule'));
   await db.exec('rollback');
  }
 }
 await assert.rejects(send(code,100,200),/balance/);
 await assert.rejects(send(code,501,501),/overdraw/);
 if(code==='06122'){
  await db.exec('begin');
  await send(code);
  await login(code,true);
  await send(code,100,100,'returned','review');
  await assert.rejects(rpc({unit_code:code,fy_key:2570,mode_key:'certify',revision_key:2}),/denied/);
  await db.exec('rollback');await login(code);await db.exec('begin');
  await send(code,100,100,'draft');
  const spec={unit_code:code,fy_key:2570,mode_key:'standard',revision_key:1};
  let state=await rpc(spec);
  assert.equal(state.complete,false);
  await db.exec("reset role");
  const plan=(await db.query("select hp_private.resolve_r81_2570(b) as p from hp_transfer_base b where facility_code='06122'")).rows[0].p;
  await login(code);assert.equal(plan.groups.length,11);
  let total=0;
  for(const g of plan.groups)for(const line of g.rows.filter(r=>r.input&&r.annual)){
   const amount=100*(line.annual+(line.id==='a'?-100:line.id==='b'?100:0));total+=amount;
   state=await rpc({...spec,expected:state.version,token:state.token,line_key:line.id,amounts:[amount,0,amount,...Array(11).fill(0)]});
  }
  assert.equal(total,b.plan.annual*100);assert.equal((await rpc(spec)).complete,true);
  await db.exec('rollback');
 }
 await login('other',true);await db.exec('begin');
 await send(code,100,100,'draft');await db.exec('rollback');
 await db.exec('begin');await send(code);
 await assert.rejects(send(code,100,100,'approved','self'),/workflow/);
 await db.exec('rollback');await login(code);
 const result=await send(code);assert(result.rows[0].plan_warnings.includes('a:above'));
 await assert.rejects(send(code,100,100,'approved','self'),/workflow/);
 await login(code,true);
 await assert.rejects(send(code,100,100,'approved'),/approval reason/);
 await send(code,100,100,'approved','synthetic');
 console.log(code,'PASS balanced, overdraw, reason, segregation, isolation');
}

await login('06122');
const example={changes:{other:['13000',null],x5:[null,'3000']},advanced:{new_items:[{id:'n1',group:'5',label:'ปรับปรุงห้องตัวอย่าง',amount:'10000'}],edges:[{from:'other',to:'x5',amount:'3000'},{from:'other',to:'n1',amount:'10000'}],allocations:[]}};
await db.query("insert into hp_transfer_detail_drafts(facility_code,fiscal_year,revision,changes,advanced) values('06122',2570,1,$1,$2)",[JSON.stringify(example.changes),JSON.stringify(example.advanced)]);
const params={unit_code:'06122',fy_key:2570,mode_key:'detail',revision_key:1};
const s=await rpc(params);
const request={...params,expected:0,token:s.token,line_key:'n1',amounts:[1000000,0,999000,...Array(11).fill(0)]};
await assert.rejects(rpc(request),/1000/);
await assert.rejects(rpc({...request,amounts:[1000000,0,999999.999,...Array(11).fill(0)]}),/invalid cells/);
await assert.rejects(rpc({...request,amounts:[1,0,1000000,...Array(11).fill(0)]}),/difference/);
await assert.rejects(rpc({...params,mode_key:'approved'}),/mode/);
await assert.rejects(rpc({...params,fy_key:2569}),/permission/);
await assert.rejects(db.query("select * from hp_private.year_allocations"),/permission/);
await login('missing');
await assert.rejects(rpc({...params,unit_code:'missing'}),/no rows/);
await login('06122');
await db.exec('begin');
await db.query("insert into hp_transfer_detail_drafts(facility_code,fiscal_year,revision,changes,advanced) values('06122',2570,2,$1,$2)",[JSON.stringify({other:['50',null]}),JSON.stringify({new_items:[],edges:[],allocations:[]})]);
await assert.rejects(rpc({...params,revision_key:2}),/annual balance/);
await db.exec('rollback');
await assert.rejects(rpc({...params,revision_key:2}),/revision/);
for(const amounts of [null,{},[null,...Array(13).fill(0)]])await assert.rejects(rpc({...request,amounts}),/invalid cells/);
await assert.rejects(rpc({...params,mode_key:'certify'}),/locked/);
await login('06119');await assert.rejects(rpc(request),/permission/);await login('06122');
// UI uses intercepted synthetic requests only.
const {chromium}=require('playwright');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 for(const base of bases){
  const code=base.facility_code,width=['06122','45030'].includes(code)?390:1440;
  const names=['ยาและเวชภัณฑ์','วัสดุ','ค่าตอบแทนทางการแพทย์','ค่าบริการทางการแพทย์','ครุภัณฑ์ ที่ดินและสิ่งก่อสร้าง','ค่าใช้สอย','สาธารณูปโภค','ค่าจ้างลูกจ้างชั่วคราว','ค่าตอบแทนนอกเวลา','ค่าใช้จ่ายอื่น','รายการเพิ่มเติม'];
  if(code==='06122')for(const group of base.plan.groups)group.label=names[+group.id-1];
  const p=await browser.newPage({viewport:{width,height:950},serviceWorkers:'block'});
  p.setDefaultTimeout(7500);
  let approved=false;
  const writes=[];p.on('pageerror',e=>console.error(e.message));
  await p.addInitScript(id=>sessionStorage.setItem('khp-session',JSON.stringify({access_token:'fixture',expires_at:Date.now()/1000+3600,hp_started_at:Date.now(),hp_last_active_at:Date.now(),user:{id}})),actor);
  await p.route('**/*',async r=>{
   if(r.request().url().endsWith('/rpc/hp_year_allocation'))return r.fulfill({json:await rpc(r.request().postDataJSON())});
   const url=new URL(r.request().url()),t=url.pathname.split('/').at(-1);
   if(t==='hp_detail_review')return r.fulfill({json:null});
   if(t==='hp_touch_session')return r.fulfill({json:true});
   if(r.request().method()!=='GET'){writes.push(t);return r.abort()}
   if(url.hostname==='127.0.0.1'){
    const path=url.pathname.slice(1)||'index.html';
    return fs.existsSync(path)?r.fulfill({path}):r.abort();
   }
   if(!url.pathname.includes('/rest/v1/'))return r.abort();
   let json=[];
   if(approved&&t==='hp_transfer_events')json=(await db.query("select revision,status,changes,created_at from hp_transfer_events where facility_code='06122' order by revision desc")).rows;
   if(t==='hp_facilities')json=JSON.parse(fs.readFileSync('src/config/facilities.json')).map(x=>({...x,short_name:x.short_name+' (ข้อมูลจำลอง)'}));
   if(t==='hp_user_facilities')json=[{user_id:actor,role:'STAFF',facility_code:code}];
   if(t==='hp_transfer_base'&&url.searchParams.get('facility_code')==='eq.'+code){
    if(targets.includes(code))assert(url.searchParams.get('select').includes('zero_confirmation'));
    json=[{...base,evidence:base.evidence+' · ข้อมูลสังเคราะห์สำหรับทดสอบเท่านั้น'}];
   }
   if(t==='hp_spending_reports'&&url.searchParams.get('select')?.includes('amounts:')){
    assert.equal(url.searchParams.get('facility_code'),'eq.'+code);
    assert.equal(url.searchParams.get('fiscal_year'),'eq.2570');
    const [plan_id,rev]=base.evidence.split(' rev ');
    json=[10,11].map(period=>({period,plan_id,plan_revision:rev.split(' ')[0],status:'confirmed',confirmed_at:'2026-12-01',facility_code:code,fiscal_year:2570,
     amounts:Object.fromEntries(base.plan.groups.flatMap(g=>g.rows.filter(r=>r.input).map(r=>[r.id,r.id==='b'?(period===10?2240:83103.37):0])))}));
   }
   if(t==='hp_transfer_detail_drafts'&&code==='06122')json=[{revision:1,baseline_evidence:base.evidence+' · ข้อมูลสังเคราะห์สำหรับทดสอบเท่านั้น',created_at:'2026-12-01T10:00:00Z',changes:{other:['13000',null],x5:[null,'3000']},advanced:{new_items:[{id:'n1',group:'5',label:'ปรับปรุงห้องตัวอย่าง',amount:'10000'}],edges:[{from:'other',to:'x5',amount:'3000'},{from:'other',to:'n1',amount:'10000'}],allocations:[]}}];
   return r.fulfill({json});
  });
  await p.goto('http://127.0.0.1/#unit/'+code+'/team');
  await p.waitForFunction(()=>document.querySelector('#refresh')?.disabled===false);
  if(width<400)await p.click('#menu-toggle');
  await p.locator('a[href="#finance"]').first().click();
  await p.click('[data-finance-tab=adjust]');await p.selectOption('#finance-adjust-unit',code);
  const send=p.locator('[data-save=submitted]');
  await p.locator('#transfers tbody').first().waitFor();
  if(base.write_enabled){
   const fields=p.locator('#transfers table input');
   await fields.first().fill('100');await fields.nth(3).fill('200');
   assert(await send.isDisabled());await fields.nth(3).fill('100');assert(await send.isEnabled());
   if(code==='06118'){
    const body=await p.locator('#transfers').innerText();
    assert.match(body,/12,350.*13,000.*159,250/);
    assert.match(body,/2,395,850/);
    assert.equal(await fields.count(),10);
    assert.equal(await p.locator('#transfers tbody tr').filter({hasText:'จำลอง 81'}).locator('input').count(),2);
    await fields.first().fill('0');await fields.nth(3).fill('771251');await fields.nth(4).fill('771251');
    assert(await send.isDisabled());
    await fields.nth(3).fill('771250');await fields.nth(4).fill('771250');assert(await send.isEnabled());
   }
   if(code==='06120'){
    assert.match(await p.locator('#transfers').innerText(),/Q41 12,000.*10,200/);
    const row=p.locator('#transfers tbody tr').filter({hasText:'เครื่องพิมพ์จำลอง'});
    assert.match(await row.innerText(),/10,200/);
    assert.match(await p.locator('#transfers').innerText(),/1,784,390/);
    await fields.first().fill('0');await fields.nth(3).fill('10201');await fields.nth(4).fill('10201');
    assert(await send.isDisabled());
    await fields.nth(3).fill('10200');await fields.nth(4).fill('10200');assert(await send.isEnabled());
   }
   if(hierarchy[code]){
    const [id,,,kids]=hierarchy[code];
    assert.equal(await fields.count(),code==='06117'?10:110);
    const row=p.locator('#transfers tbody tr').filter({hasText:'แม่ '+id});
    assert.equal(await row.locator('input').count(),2);
    assert((await row.innerText()).includes('ลูก '+(kids.length-1)));
    assert.match(await row.innerText(),/0.00/);
    await p.evaluate(()=>window.print=()=>{});
    await p.click('.transfer-print-button');
    const pdf=await p.pdf({preferCSSPageSize:true,path:process.env.PDF_DIR?process.env.PDF_DIR+'/'+code+'.pdf':undefined});
    assert(pdf.length>10000);
    await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
    assert.equal(await fields.first().inputValue(),'100');
   }
   if(targets.includes(code)){
    assert.match(await p.locator('#transfers').innerText(),/ยืนยันไม่ได้ตั้งงบ/);
    assert(await fields.nth(4).isDisabled());
    await p.click('[data-open-detail-transfer]');await p.locator('[data-save-proposal]').waitFor();
    assert.equal(await send.count(),0);await p.click('[data-back-transfer]');await send.waitFor();
   }
  }else{
   await p.locator('[data-save-proposal]').waitFor();assert.equal(await send.count(),0);
  }
  const totals=p.locator('#transfers .transfer-money-table:not([data-main]) tfoot');
  assert.match(await totals.innerText(),/85,343.37/);
  await p.click('.budget-switch button:first-child');
  assert.equal(await p.locator('[data-main] tbody tr').count(),base.plan.groups.length);
  assert.match(await p.locator('[data-main] tfoot').innerText(),/85,343.37/);
  await p.locator('[data-main] [data-group]').first().click();
  assert(await p.locator('.budget-navigation select').isVisible());
  if(code==='06122'){
   await p.click('[data-open-detail-transfer]');await p.locator('[data-save-proposal]').waitFor();
   assert.match(await p.locator('#transfers').innerText(),/จับคู่ครบ/);
   assert.match(await totals.innerText(),/2,272,559.63/);
   assert.match(await totals.innerText(),/2,357,903.00/);
   assert.equal(await send.count(),0);
   await p.locator('.transfer-money-table:not([data-main]) tfoot summary').click();
   assert.match(await totals.innerText(),/83,103.37/);
   await p.locator('.transfer-money-table:not([data-main]) tfoot summary').click();
   await p.evaluate(()=>window.print=()=>{});
   await p.click('[data-allocation]',{timeout:3000});
   assert.match(await p.locator('dialog[open]').innerText(),/รายละเอียด #1/);
   const allocation=p.locator('dialog[open] details').filter({hasText:'10,000.00'}).last();
   await allocation.locator('summary').click({timeout:3000});
   const fields=allocation.locator('input');
   await fields.evaluateAll(inputs=>inputs.forEach((el,i)=>{el.value=i===0?'10000':i===2?'9990':'0';el.dispatchEvent(new Event('input',{bubbles:true}))}));
   await allocation.locator('button').first().click();
   assert.match(await allocation.innerText(),/10.00.*ยังไม่รับค่า/);
   await fields.nth(2).fill('10000');await allocation.locator('button').first().click();
   assert.match(await allocation.innerText(),/ใช้ในตัวอย่างแล้ว/);
   await p.keyboard.press('Escape');
   await p.click('[data-allocation]');
   assert.equal(await fields.nth(2).inputValue(),'10000.00');
   await allocation.locator('summary').click();
   await allocation.locator('[data-save-allocation]').click();
   await allocation.getByText(/บันทึกแล้ว/).waitFor();
   await assert.rejects(rpc(request),/stale/);
   await p.setViewportSize({width,height:950});await p.goto('http://127.0.0.1/#unit/'+code+'/team');await p.reload();
  await p.waitForFunction(()=>document.querySelector('#refresh')?.disabled===false);
  if(width<400)await p.click('#menu-toggle');
  await p.locator('a[href="#finance"]').first().click();
  await p.click('[data-finance-tab=adjust]');await p.selectOption('#finance-adjust-unit',code);
   await p.click('[data-open-detail-transfer]');await p.locator('[data-save-proposal]').waitFor();
   await p.click('[data-allocation]');
   assert.equal(await fields.nth(2).inputValue(),'10000.00');
   await p.evaluate(()=>window.print=()=>{});
   await p.keyboard.press('Escape');
   for(const size of [390,1440]){
    await p.setViewportSize({width:size,height:1050});
    for(const view of ['main','detail']){
     await p.click('.budget-switch button:'+(view==='main'?'first':'last')+'-child');
     const loc=p.locator('#transfers .budget-navigation');
     await loc.evaluate(el=>el.scrollIntoView({block:'start'}));
     if(process.env.PDF_DIR){
      const box=await loc.boundingBox();
      await p.screenshot({path:process.env.PDF_DIR+'/'+view+size+'.png',clip:{x:box.x,y:box.y,width:box.width,height:Math.min(680,1040-box.y)}});
     }
     if(view==='main')assert.match(await p.locator('[data-main] tbody').innerText(),/213,000.00/);
     await p.click('.transfer-print-button');
     await p.locator('#khp-transfer-print').waitFor({state:'attached'});
     assert.match(await p.locator('#khp-transfer-print').textContent(),/2,272,559.63/);
     await p.pdf({preferCSSPageSize:true,path:process.env.PDF_DIR?process.env.PDF_DIR+'/'+view+size+'.pdf':undefined});
     await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
     await p.click('[data-plan-print]');
     const form=p.locator('#khp-transfer-print.government-plan');
     await form.waitFor({state:'attached'});
     assert.equal(await form.locator('table').count(),view==='main'?1:2);
     assert.equal(await form.locator('table').first().locator('tbody tr').count(),11);
     assert.match(await form.textContent(),/ยังไม่พร้อมเป็นฉบับประกาศ/);
     assert(!(await form.textContent()).includes('85,343.37'));
     await p.pdf({preferCSSPageSize:true,path:process.env.PDF_DIR?process.env.PDF_DIR+'/form-'+view+size+'.pdf':undefined});
     await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
    }
   }
   assert.equal(await p.locator('[data-draft-new-row] input').first().inputValue(),'ปรับปรุงห้องตัวอย่าง');
   approved=true;
   await p.click('[data-back-transfer]');
   await p.locator('[data-save-proposal]').waitFor({state:'detached'});
   await p.click('[data-plan-print]');
   const printed=p.locator('#khp-transfer-print');
   assert.match(await printed.textContent(),/อนุมัติแล้ว/);
   assert.match(await printed.textContent(),/ยังไม่พร้อมประกาศ/);
   assert.equal(await p.locator('[data-save-allocation]').count(),0);
   await p.pdf({preferCSSPageSize:true,path:process.env.PDF_DIR?process.env.PDF_DIR+'/approved-draft.pdf':undefined});
   await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
   const spec={unit_code:code,fy_key:2570,mode_key:'standard',revision_key:2};
   let state=await rpc(spec);
   const sign=()=>rpc({...spec,mode_key:'certify',expected:state.version,token:state.token});
   await login(code,true);await assert.rejects(sign(),/incomplete/);
   await db.exec('reset role');
  const plan=(await db.query("select hp_private.resolve_r81_2570(b) as p from hp_transfer_base b where facility_code='06122'")).rows[0].p;
  await login(code);assert.equal(plan.groups.length,11);
  let total=0;
  for(const g of plan.groups)for(const line of g.rows.filter(r=>r.input&&r.annual)){
   const amount=100*(line.annual+(line.id==='a'?-100:line.id==='b'?100:0));total+=amount;
   state=await rpc({...spec,expected:state.version,token:state.token,line_key:line.id,amounts:[amount,0,amount,...Array(11).fill(0)]});
  }
  assert.equal(total,base.plan.annual*100);assert.equal((await rpc(spec)).complete,true);
   await assert.rejects(sign(),/denied/);
   await login('06117');await assert.rejects(sign(),/permission/);
   await login('06117','second');await assert.rejects(sign(),/denied/);
   await login(code,true);
   await assert.rejects(rpc({...spec,mode_key:'certify',expected:0,token:state.token}),/stale/);
   await p.setViewportSize({width,height:950});await p.goto('http://127.0.0.1/#unit/'+code+'/team');await p.reload();

  await p.waitForFunction(()=>document.querySelector('#refresh')?.disabled===false);
  if(width<400)await p.click('#menu-toggle');
  await p.locator('a[href="#finance"]').first().click();
  await p.click('[data-finance-tab=adjust]');await p.selectOption('#finance-adjust-unit',code);

   await p.evaluate(()=>window.print=()=>{});
   p.once('dialog',d=>d.accept());
   await p.click('[data-certify]');
   await p.getByText(/รับรองแล้ว · พิมพ์ฉบับประกาศได้/).first().waitFor();
   assert.equal((await rpc(spec)).status,'certified');
   await assert.rejects(sign(),/denied/);
   await login(code);assert.equal((await rpc(spec)).status,'certified');await assert.rejects(rpc({...spec,line_key:'a',amounts:state.cells.a,expected:state.version,token:state.token}),/locked/);
   await p.click('[data-plan-print]');
   assert.match(await printed.textContent(),/ฉบับประกาศ · รับรอง/);
   assert.equal(await printed.locator('.watermark').count(),0);
   await p.pdf({preferCSSPageSize:true,path:process.env.PDF_DIR?process.env.PDF_DIR+'/official.pdf':undefined});
   await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
   assert.deepEqual((await db.query("select raw_plan from hp_transfer_base where facility_code='06122'")).rows[0].raw_plan,originals[code]);
  }
  assert.deepEqual(writes,[]);console.log('UI PASS',code,width);await p.close();
 }
}finally{await browser.close();await db.close()}


}
