import fs from 'node:fs';
import {groupHdcReports,mergeHdcReports,reportHash} from '../src/utils/hdc-report-navigation.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {reportRows} from '../src/utils/hdc-report-fields.js';
import {renderHdcReports} from '../src/views/hdc-reports.js';

test('HDC report output keeps source grain and aggregate zeros',()=>{
 const row={hospcode:'06116',areacode:'52010501',target:7,result:0,r1:'0',fitposq2:3,cid:'1234',name:'private',ip:'10.0.0.1'};
 const expected={hospcode:'06116',areacode:'52010501',target:7,result:0,r1:'0',fitposq2:3};
 assert.deepEqual(reportRows([row,row]),[expected,expected]);
});

test('HDC reports use the selected year and facility and label stale results',()=>{
 const reports=[{table:'r',title:'<report>',source_url:'https://example.test/'},{table:'empty',title:'Empty'}];
 const datasets={'r|2569':{rows:[{hospcode:'06116',result:0},{hospcode:'06117',result:8}],stale:true,error:'offline'},'empty|2569':{rows:[]}};
 const html=renderHdcReports({reports,datasets,year:2569,facility:'06116',facilities:[{facility_code:'06116',short_name:'Unit A'}],panel:(title,body)=>title+body,table:(_,rows)=>JSON.stringify(rows)});
 assert.match(html,/1 จาก 2/);
 assert.match(html,/&lt;report&gt;/);
 assert.match(html,/offline/);
 assert.match(html,/"Unit A","0"/);
 assert.doesNotMatch(html,/06117/);
});

test('All 29 configured KPIs have a report deep link in the grouped catalog',()=>{
 const catalog=JSON.parse(fs.readFileSync(new URL('../src/config/hdc-reports.json',import.meta.url)));
 const kpis=JSON.parse(fs.readFileSync(new URL('../src/config/kpi-master.json',import.meta.url)));
 const merged=mergeHdcReports(catalog,kpis);
 assert.equal(merged.length,122);
 for(const kpi of kpis){
  const report=merged.find(item=>item.table===kpi.table);
  const route=reportHash({table:kpi.table,year:2569,facility:'06116',period:'q2'});
  assert.ok(report.kpiFields.includes(kpi.numerator_field));
  assert.equal(new URLSearchParams(route.split('?')[1]).get('report'),report.table);
  assert.match(route,/year=2569&facility=06116&period=q2$/);
 }
 const groups=groupHdcReports(merged);
 assert.equal(groups[0].label,'ประชากรและสถิติชีพ');
 assert.deepEqual(groups.find(group=>group.label==='วัคซีนและสร้างเสริมภูมิคุ้มกันโรค').reports.map(r=>r.table),['s_epi_complete','s_epi2','s_epi3','s_epi5']);
 assert.ok(groups.find(group=>group.label==='คัดกรองและเฝ้าระวังมะเร็ง').reports.some(r=>r.table==='s_breast_screen'));
 assert.ok(groups.find(group=>group.label==='ทันตสุขภาพ').reports.some(r=>r.table==='s_dental_2'));
});
