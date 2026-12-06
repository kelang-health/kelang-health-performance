import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {importOwnership} from '../scripts/import-kpi-ownership.mjs';
const read=file=>fs.readFileSync(new URL(file,import.meta.url),'utf8');
const master=JSON.parse(read('../src/config/kpi-master.json'));
const header='kpi_id,ชื่อ,owner,review_cycle,action_note\n';
const {kpi_id:id,name}=master[0];
test('blank template preserves config and quoted notes import',()=>{
 assert.deepEqual(importOwnership(master,read('../docs/kpi-ownership-template.csv')),master);
 const result=importOwnership(master,'\uFEFF'+header+`${id},${name},ฝ่ายบริการ,รายเดือน,"ตรวจ A, B และ ""C"""\n`);
 assert.deepEqual([result[0].owner,result[0].review_cycle,result[0].action_note],
  ['ฝ่ายบริการ','รายเดือน','ตรวจ A, B และ "C"']);
 assert.deepEqual(result.slice(1),master.slice(1));
});
test('import rejects invalid rows, duplicates and contact data',()=>{
 for(const line of [`${id},ผิด,,,\n`,`${id},${name},name@example.org,,\n`,`${id},${name},,,\n`.repeat(2),`${id},${name},"abc,,\n`])
  assert.throws(()=>importOwnership(master,header+line));
});
