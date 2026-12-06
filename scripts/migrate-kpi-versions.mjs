import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {legacyFiscalYear,versionForYear} from '../src/utils/kpi-versions.js';

export function migrateVersions(master,years){
 return master.map(kpi=>{
  if(kpi.versions)return kpi;
  return {...kpi,versions:[...new Set([...years,legacyFiscalYear])].sort().map(year=>versionForYear(kpi,year))};
 });
}

export function versionGapReport(master,years){
 const rows=master.flatMap(kpi=>years.flatMap(year=>{
  const version=versionForYear(kpi,year);
  const missing=['target','direction','formula_ref','source_url'].filter(key=>version[key]==null);
  return missing.length?[`| ${kpi.kpi_id} | ${year} | ${missing.join(', ')} |`]:[];
 }));
 return [
  '# ช่องว่างของเกณฑ์รายปี','',
  'ย้ายเกณฑ์เดิมเฉพาะ 2569 ตามคำสั่ง ปี 2568 และ 2570 รอการยืนยันนิยามรายปี ข้อมูลผลงานเดิมยังอ่านได้ด้วยตัวอ่าน snapshot เดิม และไม่ประเมินสถานะ',
  'ทะเบียนเดิมอ้างถึงหลักฐานหลายปีสำหรับ S_CHILD, S_OBESITY05, S_THIN05 และวัคซีนสามตัว โปรดทวนหลักฐานและอนุมัติเป็นรายปี',
  'รายการข้อมูลประกอบอาจไม่มีเป้าโดยตั้งใจ','',
  '| KPI | ปีงบประมาณ | ฟิลด์ที่ยังไม่กำหนด |','| --- | --- | --- |',...rows,''
 ].join('\n');
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'));
 const masterFile=new URL('../src/config/kpi-master.json',import.meta.url);
 const snapshot=read('../data/hdc-snapshot.json');
 const years=[...new Set(Object.keys(snapshot.datasets).map(key=>Number(key.split('|')[1])))].sort();
 const master=migrateVersions(read(masterFile),years);
 writeFileSync(masterFile,JSON.stringify(master,null,2)+'\n');
 writeFileSync(new URL('../docs/kpi-version-gaps.md',import.meta.url),versionGapReport(master,years));
}
