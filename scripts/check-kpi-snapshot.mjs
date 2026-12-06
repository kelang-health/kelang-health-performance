import {appendFileSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {facilityResults} from '../src/utils/core.js';
import {min_denominator} from '../src/config/kpi-policy.js';

// Review thresholds, not performance targets. Compare only the same fiscal year and facility.
export const snapshotWarningThresholds={ratePoints:20,countFraction:0.5,countChange:30};

export function snapshotWarnings(current,prior,kpis,facilities){
 const warnings=[];
 for(const kpi of kpis){
  for(const [key,dataset] of Object.entries(current.datasets)){
   if(key.split('|')[0]!==kpi.table || dataset.error || dataset.stale)continue;
   const old=prior.datasets[key];
   if(!old || old.error || old.stale)continue;
   const previous=facilityResults(old.rows??[],kpi,facilities);
   const latest=facilityResults(dataset.rows??[],kpi,facilities);
   latest.forEach((record,index)=>{
    const before=previous[index];
    if(record.value==null || before.value==null)return;
    const change=Math.abs(record.value-before.value);
    const rate=kpi.unit==='%';
    const {ratePoints,countFraction,countChange}=snapshotWarningThresholds;
    const exceeds=rate
     ? Math.min(record.denominator,before.denominator)>=min_denominator && change>=ratePoints
     : change>=countChange && change>=Math.abs(before.value)*countFraction;
    if(exceeds)warnings.push({key,kpi_id:kpi.kpi_id,unit:record.facility.facility_code,
     before:before.value,current:record.value});
   });
  }
 }
 return warnings;
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const [, , currentPath,priorPath]=process.argv;
 const read=file=>JSON.parse(readFileSync(file,'utf8'));
 const warnings=snapshotWarnings(read(currentPath),read(priorPath),
  read(new URL('../src/config/kpi-master.json',import.meta.url)),
  read(new URL('../src/config/facilities.json',import.meta.url)));
 for(const w of warnings){
  const message=`${w.kpi_id} ${w.key} หน่วย ${w.unit} เปลี่ยนจาก ${w.before} เป็น ${w.current}`;
  console.warn(process.env.GITHUB_ACTIONS?'::warning::'+message:message);
 }
 const summary=`KPI snapshot comparison: ${warnings.length} warning(s)`;
 console.log(summary);
 if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,
  summary+'\n'+warnings.map(w=>`- ${w.kpi_id} · ${w.key} · ${w.unit} · ${w.before} → ${w.current}`).join('\n')+'\n');
}
