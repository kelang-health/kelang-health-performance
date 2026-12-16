import {monitorGroup} from '../scripts/monitor-summary.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import fs from 'node:fs';
const ctx=vm.createContext({Utilities:{formatDate:()=> 'time'}});
vm.runInContext(fs.readFileSync(new URL('../ops/kelang-monitor.gs',import.meta.url),'utf8'),ctx);
const now=Date.parse('2026-12-16T02:00:00Z');
const read=url=>url.includes('/runs?')?{workflow_runs:[{event:'schedule',status:'completed',conclusion:'success',updated_at:new Date(now).toISOString()}]}:url.includes('api.github.com')?{state:'active'}:
 {version:1,snapshot:{fetchedMs:Array(87).fill(now),flagged:0},reports:{fetchedMs:Array(279).fill(now),flagged:0}};
test('build exports only numeric times, null and flag counts',()=>{
 const summary=monitorGroup({
   privateId:{fetched_at:new Date(now).toISOString(),rows:[{name:'private'}]},
   b:{error:'sensitive',stale:true}, c:{fetched_at:'bad'}, d:{fetched_at:null}
 });
 assert.deepEqual(summary,{fetchedMs:[now,null,null,null],flagged:1});
 assert.throws(()=>monitorGroup(null));
});
test('detect old reports without disclosing row data, suppress duplicates, recover once',()=>{
 const messages=[];let state;
 const props={getProperty:()=>state,setProperty:(_,v)=>state=v};
 const older=url=>{const data=read(url);if(url.endsWith('hdc-health.json')){data.reports.fetchedMs[0]=now-49*3600000;data.reports.flagged=1;}return data;};
 const run=(get,offset=0)=>ctx.runMonitor_(props,get,(_,msg)=>messages.push(msg),now+offset,false);
 run(read);assert.equal(messages.length,0);
 run(older);run(older,1000);assert.equal(messages.length,1);
 assert.match(messages[0],/รายงานเสริม.*48 ชั่วโมง.*1 ชุด/);
 assert.doesNotMatch(messages[0],/sensitive|private/);
 run(older,86400000);assert.equal(messages.length,2);
 run(read,86401000);run(read,86402000);assert.equal(messages.length,3);
 assert.match(messages[2],/กลับมาปกติ/);
});
test('disabled workflows, network errors and invalid fetch timestamps trigger alerts',()=>{
 const get=url=>{if(url.endsWith('pages.yml'))return {state:'disabled_inactivity'};
 const data=read(url);if(data.snapshot){data.snapshot.fetchedMs[0]=null;delete data.reports;}return data};
 assert.deepEqual(Array.from(ctx.evaluate_(get,now),i=>i.id),['disabled','snapshot-unknown','reports-read']);
 const withoutFile=url=>{if(url.endsWith('hdc-health.json'))throw Error('offline');return read(url)};
 assert.deepEqual(Array.from(ctx.evaluate_(withoutFile,now),i=>i.id),['health-read']);
});
test('clock advances without rebuilding and does not hide missing or future data',()=>{
 const checked=ctx.evaluate_(read,now+49*3600000);
 assert.deepEqual(Array.from(checked,i=>i.id),['late','snapshot-age','reports-age']);
 const partial=url=>{
   const data=read(url);
   if(data.snapshot){data.snapshot.fetchedMs=[now+3600000];data.reports.flagged=1;}
   return data;
 };
 assert.deepEqual(Array.from(ctx.evaluate_(partial,now),i=>i.id),['snapshot-count','snapshot-unknown','reports-cached']);
});
test('failed Telegram requests do not persist alert state or expose a token',()=>{
 const props={getProperty:key=>key.endsWith('TOKEN')?'1234:fake_test_value_no_real_secret':'1234',setProperty:()=>assert.fail()};
 ctx.UrlFetchApp={fetch:url=>{throw Error(url)}};
 assert.throws(()=>ctx.runMonitor_(props,()=>{throw Error()},ctx.deliver_,now,false),
  e=>e.message.includes('Telegram')&&!e.message.includes('fake'));
});
test('group chat IDs are rejected before any Telegram request',()=>{
 let sent=false;
 ctx.UrlFetchApp={fetch:()=>{sent=true}};
 assert.throws(()=>ctx.deliver_({getProperty:k=>k.endsWith('TOKEN')?'1234:fake_test_value_no_real_secret':'-1002222'},'test'),/ส่วนตัว/);
 assert.equal(sent,false);
});
test('private Telegram delivery uses POST, without forwarding the message or ID in the URL',()=>{
 const props={getProperty:k=>k.endsWith('TOKEN')?'1234:fake_test_value_no_real_secret':'11223344'};
 let payload;
 ctx.UrlFetchApp={fetch:(url,opts)=>{
  assert.equal(opts.method,'post');assert.equal(opts.followRedirects,false);
  assert.doesNotMatch(url,/11223344|status message/);payload=JSON.parse(opts.payload);
  return {getResponseCode:()=>200,getContentText:()=>'{"ok":true}'};
 }};
 ctx.deliver_(props,'status message');
 assert.equal(payload.chat_id,'11223344');
 assert.equal(payload.text,'status message');
});
test('only GitHub and the shared bot send endpoint, fixed Thai hours, safe reinstall',()=>{
 let list=[{getHandlerFunction:()=>'other'}],limit=Infinity;
 const calls=[];
 const props={getProperty:key=>key.endsWith('TOKEN')?'1234:fake_test_value_no_real_secret':key.endsWith('ID')?'1234':null};
 ctx.PropertiesService={getScriptProperties:()=>props};
 ctx.UrlFetchApp={fetch:(url,opts)=>{
   calls.push(url);
   assert.equal(opts.followRedirects,false);
   if(url.includes('telegram.org')){
     assert.match(JSON.parse(opts.payload).text,/^\[เขลางค์ Health\]/);
     return {getResponseCode:()=>200,getContentText:()=>'{"ok":true}'};
   }
   return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(read(url))};
 }};
 ctx.ScriptApp={
   getProjectTriggers:()=>list,
   deleteTrigger:t=>list=list.filter(x=>x!==t),
   newTrigger:name=>({
     getHandlerFunction:()=>name,
     timeBased(){return this},
     inTimezone(z){assert.equal(z,'Asia/Bangkok');return this},
     atHour(h){this.h=h;return this},
     nearMinute(m){assert.equal(m,30);return this},
     everyDays(d){assert.equal(d,1);return this},
     create(){if(list.length>=limit)throw Error('quota');list.push(this);return this}
   })
 };
 const workflow='https://api.github.com/repos/kelang-health/kelang-health-performance/actions/workflows/pages.yml';
 const checks=[workflow,workflow+'/runs?event=schedule&per_page=5','https://kelang-health.github.io/kelang-health-performance/data/hdc-health.json'];
 ctx.runMonitor_(props,ctx.fetchJson_,ctx.deliver_,now,false);
 assert.deepEqual(calls,checks);
 calls.length=0;
 ctx.installKelang();
 assert.deepEqual(calls,[...checks,'https://api.telegram.org/bot1234:fake_test_value_no_real_secret/sendMessage']);
 ctx.installKelang();
 assert.deepEqual(list.slice(1).map(t=>t.h),[4,10,16,22]);
 const installed=list.slice();
 limit=6;
 assert.throws(()=>ctx.installKelang(),/quota/);
 assert.deepEqual(list,installed);
 ctx.stopKelang();
 assert.equal(list.length,1);
 assert.equal(list[0].getHandlerFunction(),'other');
});
