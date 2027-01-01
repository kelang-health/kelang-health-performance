import fs from 'node:fs';
import {fetchRows,needsRefresh} from './sync-cancer.mjs';
import {cycleReports,summarizeCycle} from '../src/utils/ncd-cycle.js';

const site='https://kelang-health.github.io/kelang-health-performance/data/';
export async function loadPublished(name){
 const response=await fetch(site+name,{cache:'no-store',signal:AbortSignal.timeout(20000)});
 // 404 is expected only before the first release that contains this file.
 if(!response.ok&&response.status!==404)throw new Error('Cannot verify published '+name);
 return response.ok?response.json():{};
}

// Runs last and at most weekly per report, so it never uses up the HDC allowance that the KPIs need.
// The first HTTP 429 ends the round (returns true); the remaining reports wait for the next day.
export async function syncReports({reports,summarize,file,prior,facilities,years,delay=5000,fetcher=fetchRows,finish=data=>data}){
 const data=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};
 for(const [key,item] of Object.entries(await prior()))if(!data[key]||Date.parse(item.fetched_at)>=Date.parse(data[key].fetched_at))data[key]=item;
 const codes=facilities.filter(f=>f.active&&f.area_unit).map(f=>f.facility_code);
 let limited=false;
 round:for(const year of [...years].sort((a,b)=>b-a))for(const [name,{table}] of Object.entries(reports)){
  const key=name+'|'+year;
  if(!needsRefresh(data[key]))continue;
  try{
   data[key]={...summarize(await fetcher(table,year),name,year,codes),fetched_at:new Date().toISOString(),error:null};
  }catch(error){
   console.warn(key+': '+error.message);
   if(error.status===429){limited=true;break round;}
   if(data[key])data[key]={...data[key],error:error.message};
  }
  await new Promise(resolve=>setTimeout(resolve,delay));
 }
 fs.writeFileSync(file,JSON.stringify(finish(data)));
 return limited;
}
export const syncNcdCycle=(facilities,years,options={})=>syncReports({reports:cycleReports,summarize:summarizeCycle,file:new URL('../data/ncd-cycle.json',import.meta.url),prior:()=>loadPublished('ncd-cycle.json'),facilities,years,...options});
