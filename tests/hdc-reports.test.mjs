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
