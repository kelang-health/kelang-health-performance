import {normalizeCode,sourceDate} from './core.js';
import {count,districtCode} from './cancer.js?v=1.198';

const groups=prefix=>[1,2,3,4,5].map(i=>prefix+i);
const months=Array.from({length:12},(_,i)=>'a_'+String(i+1).padStart(2,'0'));

// fields: each inner list is summed into one number of the stored tuple. calendar reports use the calendar year.
export const situationReports={
 ca_breast:{table:'s_ca_breast_pop_age',report_id:'825c7fbfdbde936cf821a9b16dc4189b',fields:[groups('result_group'),groups('pop_group')]},
 ca_cervix:{table:'s_ca_cervix_pop_age',report_id:'f3a9cabcd1b83af2ad8d8db6d9b6735c',fields:[groups('result_group'),groups('pop_group')]},
 ca_lung:{table:'s_ca_lung_pop_age',report_id:'cc87b3c4d8148e441447a387c3e070af',fields:[groups('result_group'),groups('pop_group')]},
 hepb:{table:'s_hepb_screen',report_id:'s_hepb_screen',calendar:true,fields:[['a_total'],['b_total'],['c_total']]},
 hepc:{table:'s_hepc_screen',report_id:'s_hepc_screen',calendar:true,fields:[['a_total'],['b_total'],['c_total']]},
 liver_b:{table:'s_hepatitis_b_ca',report_id:'meinh9z4u4Z1cJp',calendar:true,provinceOnly:true,fields:[months]},
 liver_c:{table:'s_hepatitis_c_ca',report_id:'d66c39bdcb0743569d12eb95ac400867',calendar:true,provinceOnly:true,fields:[months]},
 liver_b_death:{table:'s_hepatitis_b_death',report_id:'9d18697edf96471e846a2b72e7c59f3c',calendar:true,provinceOnly:true,fields:[['b']]},
 liver_c_death:{table:'s_hepatitis_c_death',report_id:'5c24968b81ff4eafb5c65b0f5ffc8f39',calendar:true,provinceOnly:true,fields:[['b']]}
};

const add=(a,b)=>a?a.map((v,i)=>v+b[i]):b;

// Keeps one tuple per local unit plus the district and province totals; the full provincial rows are never stored.
export function summarizeSituation(rows,name,year,facilityCodes){
 const {report_id,fields,provinceOnly}=situationReports[name];
 if(rows.some(r=>r.id!==report_id||Number(r.b_year)!==Number(year)))throw new Error('รหัสรายงานหรือปีข้อมูลไม่ตรงกัน');
 const seen=new Set(),units={};
 let district=null,province=null;
 for(const row of rows){
  const code=normalizeCode(row.hospcode),area=String(row.areacode),key=code+'|'+area;
  if(seen.has(key))throw new Error('HDC มีแถวซ้ำ');
  seen.add(key);
  // A renamed column must fail loudly instead of becoming zero.
  if(fields.some(list=>list.every(f=>!(f in row))))throw new Error('โครงสร้างรายงาน HDC เปลี่ยน');
  const tuple=fields.map(list=>list.reduce((s,f)=>s+count(row[f]),0));
  province=add(province,tuple);
  if(area.startsWith(districtCode))district=add(district,tuple);
  // Liver counts can be a single person, so only the wider totals are published.
  if(!provinceOnly&&facilityCodes.includes(code))units[code]=add(units[code],tuple);
 }
 return {units,district,province,source_date:sourceDate(rows)};
}

export const totalOf=tuples=>tuples.filter(Boolean).reduce(add,null);
export const perHundredThousand=tuple=>tuple&&tuple[1]>0?tuple[0]*100000/tuple[1]:null;

// HDC has published some years with everyone as the denominator of a women's cancer. Without the lung report
// (whole population) of the same year the base cannot be checked, so the rate is not shown.
export function womenOnly(data,name,year){
 const women=data?.[name+'|'+year]?.province?.[1],everyone=data?.['ca_lung|'+year]?.province?.[1];
 return women>0&&everyone>0&&women<everyone*0.75;
}

// Calendar-year reports: use the same year number once HDC has it, otherwise the year before.
export function calendarDataset(data,name,year){
 for(const y of [year,year-1])if(data?.[name+'|'+y]?.province)return {year:y,...data[name+'|'+y]};
 return null;
}
