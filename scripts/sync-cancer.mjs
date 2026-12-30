import fs from 'node:fs';
import {request} from '../src/api/request.js';
import {runtime} from '../src/config/runtime.js';
import {cancerReports,summarizeCervix,summarizeFit} from '../src/utils/cancer.js';
import {situationReports,summarizeSituation} from '../src/utils/cancer-situation.js';

const path=new URL('../data/cancer.json',import.meta.url);
const published='https://kelang-health.github.io/kelang-health-performance/data/cancer.json';

export async function fetchRows(table,year){
 const payload={tableName:table,year:String(year),province:runtime.province,type:'json',limit:10000,offset:0};
 const response=await request(runtime.hdcUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)},1);
 const rows=Array.isArray(response)?response:response.data;
 if(!Array.isArray(rows)||Number(response.total??rows.length)>rows.length)throw new Error('ข้อมูล HDC ไม่ครบ');
 return rows;
}

export async function syncCancer(facilities,years){
 const local=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):{};
 const response=await fetch(published,{cache:'no-store',signal:AbortSignal.timeout(20000)});
 // 404 is expected only before the first release that contains this file.
 if(!response.ok&&response.status!==404)throw new Error('Cannot verify published cancer snapshot');
 const prior=response.ok?await response.json():{};
 const data={...local};
 for(const [key,item] of Object.entries(prior))if(!data[key]||Date.parse(item.fetched_at)>=Date.parse(data[key].fetched_at))data[key]=item;
 const codes=facilities.filter(f=>f.active).map(f=>f.facility_code);
 for(const year of years)for(const [name,{table}] of Object.entries(cancerReports)){
  const key=name+'|'+year;
  try{
   const rows=await fetchRows(table,year);
   if(!rows.length&&data[key])throw new Error('HDC ส่งข้อมูลว่าง');
   const summary=name==='fit'?summarizeFit(rows,year,codes):summarizeCervix(rows,year);
   data[key]={...summary,fetched_at:new Date().toISOString(),error:null};
  }catch(error){
   console.warn('Cancer '+key+': '+error.message);
   if(data[key])data[key]={...data[key],error:error.message};
  }
  await new Promise(resolve=>setTimeout(resolve,1600));
 }
 fs.writeFileSync(path,JSON.stringify(data));
}

const weekMs=7*86400000;
export const needsRefresh=(item,now=Date.now())=>!item||!!item.error||!(now-Date.parse(item.fetched_at)<weekMs);

// Runs after the KPI sync so these reports never use up the HDC request allowance that the KPIs need.
// HDC limits bursts: the first HTTP 429 ends the round and the remaining reports wait for the next day.
export async function syncSituation(facilities,years,{delay=5000,fetcher=fetchRows,file=path}={}){
 const data=JSON.parse(fs.readFileSync(file)),codes=facilities.filter(f=>f.active).map(f=>f.facility_code);
 round:for(const year of [...years].sort((a,b)=>b-a))for(const [name,{table}] of Object.entries(situationReports)){
  const key=name+'|'+year;
  if(!needsRefresh(data[key]))continue;
  try{
   const rows=await fetcher(table,year);
   if(rows.length)data[key]={...summarizeSituation(rows,name,year,codes),fetched_at:new Date().toISOString(),error:null};
   else if(data[key])throw new Error('HDC ส่งข้อมูลว่าง');
  }catch(error){
   console.warn('Cancer '+key+': '+error.message);
   if(error.status===429)break round;
   if(data[key])data[key]={...data[key],error:error.message};
  }
  await new Promise(resolve=>setTimeout(resolve,delay));
 }
 fs.writeFileSync(file,JSON.stringify(data));
}
