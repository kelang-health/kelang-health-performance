import {fetchSummary,maxFetchHours} from '../src/utils/snapshot-health.js';

export function mergeSnapshots(local,deployed){
 if(!deployed || !Object.keys(deployed).length)throw new Error('Empty published snapshot');
 const result={...local};
 for(const [key,item] of Object.entries(deployed)){
  if(!Array.isArray(item?.rows)||key!==item.table+'|'+item.year)throw new Error('Invalid published dataset '+key);
  const current=local[key];
  const a=Date.parse(current?.fetched_at), b=Date.parse(item.fetched_at);
  // An empty successful response is distinct from a failed request. Keep its timestamp.
  if(!current || (Number.isFinite(b)&&(!Number.isFinite(a)||b>=a)))result[key]=item;
 }
 return result;
}

export async function retainPublished(name,local){
 try{
  const url='https://kelang-health.github.io/kelang-health-performance/data/'+name+'.json';
  const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const deployed=(await response.json()).datasets;
  return mergeSnapshots(local,deployed);
 }catch(error){
  // A push skips upstream fetches. Never replace a live snapshot with an unverified older copy.
  if(process.env.HDC_SKIP_REFRESH==='1'||process.env.GITHUB_ACTIONS==='true'){
   throw new Error('Cannot verify published '+name+'. Stopping before deployment.',{cause:error});
  }
  console.warn('No published '+name+' available for local refresh.');
  return local;
 }
}

export function auditSnapshot(name,datasets){
 const totals=fetchSummary(datasets);
 const summary=name+' (limit '+maxFetchHours+' h) '+JSON.stringify(totals);
 if(totals.overdue||totals.unknown||totals.cached)console.warn('::warning::'+summary);
 else console.log(summary);
}
