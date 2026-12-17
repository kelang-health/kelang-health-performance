import fs from 'node:fs';
import {fetchHdc} from '../src/api/hdc/client.js';
export async function syncMmr(master,facilities,years){
 const path=new URL('../data/mmr1.json',import.meta.url);
 const data=JSON.parse(fs.readFileSync(path));
 const k=master.find(k=>k.mmr?.kpi_id==='mmr1').mmr;
 const units=facilities.filter(f=>f.active&&f.area_unit);
 const url='https://kelang-health.github.io/kelang-health-performance/data/mmr1.json';
 const res=await fetch(url,{signal:AbortSignal.timeout(20000)});
 if(!res.ok&&res.status!==404)throw Error('Cannot verify published MMR snapshot');
 const prior=res.ok?await res.json():{};
 for(const year of k.years){
  if(Date.parse(prior[year]?.fetched_at)>=Date.parse(data[year].fetched_at))data[year]=prior[year];
  if(years.includes(year)){
   const result=await fetchHdc(k,year,units,true);
   if(result.error){data[year].stale=true;continue;}
   data[year]=result;
  }
  data[year].rows=data[year].rows.map(row=>Object.fromEntries(Object.entries(row)
   .filter(([key])=>/^(id|hospcode|date_com|b_year|(mmr_|target)\d{2})$/.test(key))));
 }
 fs.writeFileSync(path,JSON.stringify(data));
}
