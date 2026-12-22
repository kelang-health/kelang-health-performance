// DETAIL_QA=1 node scripts/check-parent.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
export async function exercise({db,bases,rpc,send,login,actor,originals,require}){
 const browser=await require('playwright').chromium.launch({channel:'msedge',headless:true});
 try{for(const base of bases){
 const code=base.facility_code,width=code==='06122'?390:1440;
 console.log('Testing',code);
 await db.exec('reset role');
 const plan=(await db.query('select hp_private.resolve_r81_2570(b) p from hp_transfer_base b where facility_code=$1',[code])).rows[0].p;
 assert.equal(base.plan.groups.length,11);
 const save=(rev,x)=>db.query('insert into hp_transfer_detail_drafts(facility_code,fiscal_year,revision,changes,advanced) values($1,2570,$2,$3,$4)',[code,rev,JSON.stringify(x.changes),JSON.stringify(x.advanced)]);
 const call=async x=>(await db.query('select hp_detail_review($1,$2,$3,$4,$5,$6,$7) r',[x.u,x.rev,x.prior,x.action_key,x.explanation_text,x.expected_pin,x.allocation_version])).rows[0].r;
 const read=rev=>call({u:code,rev,action_key:'read'});
 const draft={changes:{a:['100',null]},advanced:{new_items:[{id:'n1',group:'5',label:'รายการทดสอบ',amount:'100'}],edges:[{from:'a',to:'n1',amount:'100'}],allocations:[]}};
 await login(code);await save(1,draft);
 const s=await read(1);
 await login('viewer');assert.deepEqual(await call({u:code,action_key:'effective'}),{});
 await assert.rejects(read(1),/permission/);await login(code);
 assert(s.warnings.includes('a:above')&&s.warnings.includes('n1:missing'));
 const submit={u:code,rev:1,prior:0,action_key:'submit',expected_pin:s.pin,allocation_version:0};
 for(const unit of ['other','monitor']){
  await login(unit);await assert.rejects(call(submit),/permission/);
  await assert.rejects(save(2,draft),/permission/);
 }
 // The existing global administrator may assist with a draft but cannot approve it.
 await login('other',true);await db.exec('begin');
 await save(2,draft);
 const adminDraft=await read(2);
 const review={...submit,rev:2,expected_pin:adminDraft.pin};
 await login(code);await call(review);
 const approve={...review,action_key:'approve',prior:1,explanation_text:'reviewed'};
 await login('other',true);await db.exec('savepoint maker');await assert.rejects(call(approve),/segregation/);await db.exec('rollback to maker');
 await login('other','second');assert.equal((await call(approve)).phase,'approved');
 await db.exec('rollback');
 // An administrator submitting another author's draft is also a maker.
 await login('other',true);await db.exec('begin');
 assert.equal((await call(submit)).phase,'submitted');
 await assert.rejects(call({...submit,action_key:'approve',prior:1,explanation_text:'self'}),/segregation/);
 await db.exec('rollback');
 await login(code);await db.exec('begin');
 await send(code,100,100,'submitted',null,Object.fromEntries(plan.groups.flatMap(g=>g.rows.filter(r=>r.id.startsWith('blank')).map(r=>[r.id,[0,0]]))));await assert.rejects(call(submit),/standard active/);await db.exec('rollback');
 let p;
 async function enter(admin=false,effective=false,viewer=false){
  if(p)await p.close();
  await login(viewer?'viewer':code,admin);
  p=await browser.newPage({viewport:{width,height:950},serviceWorkers:'block'});
  p.setDefaultTimeout(4500);
  const writes=[];p.on('pageerror',e=>console.error(e.message));
  await p.addInitScript(id=>sessionStorage.setItem('khp-session',JSON.stringify({access_token:'fixture',expires_at:Date.now()/1000+3600,hp_started_at:Date.now(),hp_last_active_at:Date.now(),user:{id}})),admin?actor.slice(0,-1)+'2':actor);
  await p.route('**/*',async r=>{
   if(r.request().url().endsWith('/rpc/hp_year_allocation'))return r.fulfill({json:await rpc(r.request().postDataJSON())});
   const url=new URL(r.request().url()),t=url.pathname.split('/').at(-1);
   if(t==='hp_touch_session')return r.fulfill({json:true});
   if(t==='hp_detail_review')return r.fulfill({json:await call(r.request().postDataJSON())});
   if(t==='hp_transfer_detail_drafts'&&r.request().method()==='POST'){
    const x=r.request().postDataJSON();assert.equal(x.facility_code,code);
    await save(x.revision,x);return r.fulfill({json:[{revision:x.revision}]});
   }
   if(r.request().method()!=='GET'){writes.push(t);return r.abort()}
   if(url.hostname==='127.0.0.1'){
    const path=url.pathname.slice(1)||'index.html';
    return fs.existsSync(path)?r.fulfill({path}):r.abort();
   }
   if(!url.pathname.includes('/rest/v1/'))return r.abort();
   let json=[];
   if(t==='hp_facilities')json=JSON.parse(fs.readFileSync('src/config/facilities.json')).map(x=>({...x,short_name:x.short_name+' (ข้อมูลจำลอง)'}));
   if(t==='hp_user_facilities')json=[{user_id:admin?actor.slice(0,-1)+'2':actor,role:viewer?'MONITOR':admin?'ADMIN':'STAFF',facility_code:viewer?'other':code}];
   if(t==='hp_transfer_base'&&url.searchParams.get('facility_code')==='eq.'+code){
    json=[{...base,evidence:base.evidence+' · ข้อมูลสังเคราะห์สำหรับทดสอบเท่านั้น'}];
   }
   if(t==='hp_spending_reports'&&url.searchParams.get('select')?.includes('amounts:')){
    assert.equal(url.searchParams.get('facility_code'),'eq.'+code);
    assert.equal(url.searchParams.get('fiscal_year'),'eq.2570');
    const [plan_id,rev]=base.evidence.split(' rev ');
    json=[10,11].map(period=>({period,plan_id,plan_revision:rev.split(' ')[0],status:'confirmed',confirmed_at:'2026-12-01',facility_code:code,fiscal_year:2570,
     amounts:Object.fromEntries(base.plan.groups.flatMap(g=>g.rows.filter(r=>r.input).map(r=>[r.id,r.id==='b'?(period===10?20:30):0])))}));
   }
   if(t==='hp_transfer_detail_drafts')json=(await db.query('select revision,changes,advanced,created_at from hp_transfer_detail_drafts where facility_code=$1 order by revision desc limit 1',[code])).rows;
   return r.fulfill({json});
  });
  p.on('dialog',d=>d.accept());
  await p.goto('http://127.0.0.1/#unit/'+code+'/team');
  await p.waitForFunction(()=>document.querySelector('#refresh')?.disabled===false);
  if(width<400)await p.click('#menu-toggle');
  await p.locator('a[href="#finance"]').first().click();
  await p.click('[data-finance-tab=adjust]');await p.selectOption('#finance-adjust-unit',code);
  if(!effective)await p.click('[data-open-detail-transfer]');
  await p.locator('[data-detail-phase]').waitFor();
  assert.deepEqual(writes,[]);
 }
 async function action(key,phase){
  await p.click('[data-detail-action='+key+']');
  await p.locator('[data-detail-phase='+phase+']').waitFor();
 }
 await enter();await action('submit','submitted');
 await assert.rejects(call(submit),/stale/);await assert.rejects(save(2,draft),/locked/);
 await assert.rejects(send(code),/locked/);
 const decision={...submit,prior:1,action_key:'approve'};
 await assert.rejects(call(decision),/segregation/);
 await enter(true);await assert.rejects(call(decision),/reason/);
 await p.fill('[data-detail-phase] textarea','ตรวจใหม่');await action('return','returned');
 await enter();await p.click('[data-save-proposal]');await action('submit','submitted');
 await enter(true);await p.fill('[data-detail-phase] textarea','ตรวจครบ');await action('approve','approved');
 const sign={...submit,rev:2,prior:4,action_key:'certify',expected_pin:(await read(2)).pin};
 await assert.rejects(call(sign),/denied/);
 await enter(false,true);
 const spec={unit_code:code,fy_key:2570,mode_key:'detail',revision_key:2};
 let state=await rpc(spec);
 for(const line of [...plan.groups.flatMap(g=>g.rows.filter(r=>r.input&&r.annual)),{id:'n1',annual:100}]){
  const amount=100*(line.annual-(line.id==='a'?100:0));
  const months=line.months?.length===12&&line.months.reduce((a,b)=>a+b,0)===line.annual?line.months.map(n=>n*100):[amount,...Array(11).fill(0)];
  state=await rpc({...spec,expected:state.version,token:state.token,line_key:line.id,amounts:[amount,0,...months]});
 }
 assert(state.complete);
 await enter(true,true);await assert.rejects(call(sign),/stale/);
 await action('certify','certified');
 await enter(false,true);
 assert.equal((await read(2)).history.length,5);
 await assert.rejects(rpc({...spec,expected:state.version,token:state.token,line_key:'n1',amounts:state.cells.n1}),/locked/);
 await p.evaluate(()=>window.print=()=>{});
 await p.click('.budget-switch button:last-child');await p.click('[data-plan-print]');
 const form=p.locator('#khp-transfer-print');
 assert.match(await form.textContent(),/ฉบับประกาศ · รับรอง/);
 assert.match(await form.textContent(),/รายการทดสอบ/);
 assert.equal(await form.locator('table').first().locator('tbody tr').count(),11);
 await p.pdf({preferCSSPageSize:true,path:process.env.PDF_DIR?process.env.PDF_DIR+'/detail-certified-'+code+'.pdf':undefined});
 await enter(false,true,true);
 assert.equal(await p.locator('[data-detail-action]').count(),0);
 assert(await p.locator('[data-save-proposal]').isDisabled());
 const publicPlan=await call({u:code,action_key:'effective'});
 assert(!publicPlan.history&&!publicPlan.reason&&!publicPlan.proposal.actor);
 assert.equal(publicPlan.phase,'certified');
 await p.close();await db.exec('reset role');
 assert.deepEqual((await db.query('select raw_plan from hp_transfer_base where facility_code=$1',[code])).rows[0].raw_plan,originals[code]);
 assert.equal((await db.query('select count(*)::int n from hp_transfer_events')).rows[0].n,0);
 console.log('PASS',code);
 }}finally{await browser.close();await db.close()}
}
