import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';
import {mergeSnapshots,retainPublished} from '../scripts/retain-snapshots.mjs';
import {fetchSummary} from '../src/utils/snapshot-health.js';
import {budgetNotice} from '../src/views/finance-notice.js';

const dataset=(day,rows=[])=>({table:'supp',year:2569,fetched_at:'2026-12-'+day+'T00:00:00Z',rows});
const snap=data=>({'supp|2569':data});

test('an older deployment never replaces a recovered snapshot, even an empty successful response',()=>{
 const older=dataset('05',[{target:10}]), newer=dataset('15');
 assert.deepEqual(mergeSnapshots(snap(newer),snap(older)),snap(newer));
 assert.deepEqual(mergeSnapshots(snap(older),snap(newer)),snap(newer));
 assert.throws(()=>mergeSnapshots(snap(newer),{}));
 assert.throws(()=>mergeSnapshots(snap(newer),snap({...older,table:'other'})));
});

test('push persists deployed reports without an upstream refresh and fails closed on read errors',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'hdc-push-'));
 const env=process.env.HDC_SKIP_REFRESH;
 t.after(()=>{
  if(env===undefined)delete process.env.HDC_SKIP_REFRESH;else process.env.HDC_SKIP_REFRESH=env;
  fs.rmSync(root,{recursive:true,force:true});
 });
 process.env.HDC_SKIP_REFRESH='1';
 for(const dir of ['data','scripts','src/config','src/utils','src/api/hdc'])fs.mkdirSync(path.join(root,dir),{recursive:true});
 for(const dir of ['src/utils','src/config'])fs.cpSync(new URL('../'+dir,import.meta.url),path.join(root,dir),{recursive:true});
 for(const file of ['scripts/sync-hdc-reports.mjs','scripts/retain-snapshots.mjs'])
  fs.copyFileSync(new URL('../'+file,import.meta.url),path.join(root,file));
 const write=(file,data)=>fs.writeFileSync(path.join(root,file),JSON.stringify(data));
 write('package.json',{type:'module'});
 write('data/hdc-snapshot.json',{datasets:{'primary|2569':{}}});
 write('src/config/hdc-reports.json',[{table:'supp'},{table:'s_f20visit6mr',category:'สุขภาพจิตและสารเสพติด'}]);
 write('src/config/facilities.json',[]);
 write('data/hdc-reports.json',{datasets:snap(dataset('05'))});
 fs.writeFileSync(path.join(root,'src/api/hdc/client.js'),'export function fetchHdc(){throw Error("Unexpected refresh")}');
 // The deployed file may predate the masking rule (made-up numbers).
 const patients={...dataset('15',[{hospcode:'06116',target:30,result:3}]),table:'s_f20visit6mr'};
 const key='s_f20visit6mr|2569',latest={datasets:{...snap(dataset('15',[{target:0}])),[key]:patients}};
 const fetch=t.mock.method(globalThis,'fetch',async()=>Response.json(latest));
 await import(pathToFileURL(path.join(root,'scripts/sync-hdc-reports.mjs')).href);
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'data/hdc-reports.json'))),{datasets:{...latest.datasets,[key]:{...patients,masked:true,rows:[{hospcode:'06116',target:30,result:'<5'}]}}});
 fetch.mock.mockImplementation(async()=>new Response('',{status:503}));
 await assert.rejects(retainPublished('hdc-reports',{}),/Stopping before deployment/);
});

test('fetch warnings count outdated, missing and cached timestamps independently of build time',()=>{
 const result=fetchSummary([dataset('05'),dataset('14'),{...dataset('15'),stale:true},{}],Date.parse('2026-12-16T00:00:00Z'));
 assert.deepEqual(result,{overdue:1,current:1,cached:1,unknown:1});
});

test('only confirmed 2569 budgets have the inferred fiscal year notice, including real zero',()=>{
 for(const year of [2568,2570]){
  assert.doesNotMatch(budgetNotice({year,budget:123}),/2569|อนุมาน|รอตรวจสอบ/);
  assert.match(budgetNotice({year,budget:null}),/ยังไม่มี/);
 }
 assert.match(budgetNotice({year:2569,budget:0}),/อนุมานเป็นปี 2569/);
 assert.doesNotMatch(budgetNotice({year:2569,budget:null}),/อนุมาน/);
 assert.match(budgetNotice({year:2570,budget:100,pending:2}),/2 รายการรอตรวจสอบ/);
 assert.match(budgetNotice({year:2569,budget:null,failed:true}),/ไม่สำเร็จ/);
});
