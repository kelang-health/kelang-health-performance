import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import fs from 'node:fs';
const ctx=vm.createContext({Utilities:{formatDate:()=> 'time'}});
vm.runInContext(fs.readFileSync(new URL('../ops/kelang-monitor.gs',import.meta.url),'utf8'),ctx);
const now=Date.parse('2026-12-16T02:00:00Z');
const read=url=>url.includes('/runs?')?{workflow_runs:[{event:'schedule',status:'completed',conclusion:'success',updated_at:new Date(now).toISOString()}]}:url.includes('api.github.com')?{state:'active'}:
 {datasets:Object.fromEntries(Array.from({length:url.endsWith('hdc-reports.json')?279:87},(_,n)=>[n,{fetched_at:new Date(now).toISOString()}]))};
test('detect old reports without disclosing row data, suppress duplicates, recover once',()=>{
 const messages=[];let state;
 const props={getProperty:()=>state,setProperty:(_,v)=>state=v};
 const older=url=>{const data=read(url);if(url.endsWith('hdc-reports.json'))data.datasets[0]={fetched_at:'2026-11-05',error:'sensitive',rows:[{name:'private'}]};return data;};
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
 if(url.endsWith('hdc-reports.json'))throw Error('offline');
 const data=read(url);if(data.datasets) data.datasets[0].fetched_at=null;return data};
 assert.deepEqual(Array.from(ctx.evaluate_(get,now),i=>i.id),['disabled','hdc-snapshot-unknown','hdc-reports-read']);
});
test('failed Telegram requests do not persist alert state or expose a token',()=>{
 const props={getProperty:key=>key.endsWith('TOKEN')?'1234:fake_test_value_no_real_secret':'1234',setProperty:()=>assert.fail()};
 ctx.UrlFetchApp={fetch:url=>{throw Error(url)}};
 assert.throws(()=>ctx.runMonitor_(props,()=>{throw Error()},ctx.deliver_,now,false),
  e=>e.message.includes('Telegram')&&!e.message.includes('fake'));
});
test('pairing rejects ambiguous chats and ignores expired codes, does not send messages',()=>{
 const code='example_pair_code_987',values=new Map([['KELANG_PAIR_CODE',code],['KELANG_TELEGRAM_BOT_TOKEN','1234:fake_test_value_no_real_secret']]);
 ctx.PropertiesService={getScriptProperties:()=>({getProperty:k=>values.get(k),setProperty:(k,v)=>values.set(k,v),deleteProperty:k=>values.delete(k)})};
 const make=(id,age=0)=>({message:{chat:{id,type:id>0?'private':'group'},from:{id,is_bot:false},date:Math.floor(Date.now()/1000)-age,text:'/kelang '+code}});
 let updates=[make(101),make(102)];
 ctx.UrlFetchApp={fetch:url=>{assert.match(url,/getUpdates/);return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:true,result:updates})}}};
 assert.throws(()=>ctx.pairKelang(),/5 นาที/);
 updates=[make(101),make(102,500),make(-103)];
 ctx.pairKelang();
 assert.equal(values.get('KELANG_TELEGRAM_CHAT_ID'),'101');
 assert.equal(values.has('KELANG_PAIR_CODE'),false);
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
