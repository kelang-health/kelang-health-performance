// This measures fetch freshness. HDC source dates are reported separately.
export const maxFetchHours=48;
export function fetchStatus(dataset,now=Date.now()){
 const time=Date.parse(dataset?.fetched_at);
 if(!Number.isFinite(time)||time>now+600000)return 'unknown';
 if(now-time>maxFetchHours*3600000)return 'overdue';
 return dataset.stale||dataset.error?'cached':'current';
}
export function fetchSummary(datasets,now=Date.now()){
 const totals={current:0,cached:0,overdue:0,unknown:0};
 for(const dataset of Object.values(datasets))totals[fetchStatus(dataset,now)]++;
 return totals;
}
