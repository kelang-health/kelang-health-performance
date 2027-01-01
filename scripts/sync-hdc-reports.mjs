import {auditSnapshot,retainPublished} from './retain-snapshots.mjs';
import fs from 'node:fs';
import {fetchHdc} from '../src/api/hdc/client.js';
import {reportRows} from '../src/utils/hdc-report-fields.js';
import {maskMental} from '../src/utils/mental-privacy.js';

const read = path => JSON.parse(fs.readFileSync(new URL('../'+path, import.meta.url)));
const reports = read('src/config/hdc-reports.json');
const facilities = read('src/config/facilities.json');
const primary = read('data/hdc-snapshot.json').datasets;
const file = new URL('../data/hdc-reports.json', import.meta.url);
const local = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)).datasets : {};
const datasets = await retainPublished('hdc-reports',local);
const years = [...new Set(Object.keys(primary).map(key=>Number(key.split('|')[1])))].sort();

for(const year of years){
 const pending = reports.filter(r => !primary[r.table+'|'+year] && (process.env.HDC_RETRY_ERRORS==='1' ? datasets[r.table+'|'+year]?.error : process.env.HDC_SKIP_REFRESH !== '1' || !datasets[r.table+'|'+year]));
 for(const r of pending){
  let response = await fetchHdc(r,year,facilities,true,true,true);
  if(/throttl|429|too many requests/i.test(response.error??'')){
   await new Promise(resolve=>setTimeout(resolve,30000));
   response = await fetchHdc(r,year,facilities,true,true,true);
  }
  const key = r.table+'|'+year;
  if(response.error && datasets[key]?.rows.length){
   datasets[key] = {...datasets[key], stale:true, error:response.error};
  }else{
   datasets[key] = {...response, rows:reportRows(response.rows,r.table)};
  }
  await new Promise(resolve=>setTimeout(resolve,1600));
 }
 console.log('FY'+year, Object.entries(datasets).filter(([key,value])=>key.endsWith('|'+year) && value.rows.length).length+' supplementary reports with rows');
}

// Persist the merge even on a push when there were no upstream calls.
// Mental-health counts of 1–4 people per unit never reach the file, including rows carried forward from an older file.
auditSnapshot('hdc-reports',datasets);
fs.writeFileSync(file,JSON.stringify({datasets:maskMental(datasets,reports)}));
