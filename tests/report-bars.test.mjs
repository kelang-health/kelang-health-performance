import test from 'node:test';
import assert from 'node:assert/strict';
import {bars,gapBars} from '../src/charts/report-bars.js';
import {provinceChart} from '../src/views/area-province.js';

test('a missing value has text but no bar, and a real zero has a bar of zero width',()=>{
 const html=bars([{name:'ก',value:null,text:'ไม่มีข้อมูล'},{name:'ข',value:0,text:'0 คน'}],'x');
 assert.equal(html.match(/area-bar-fill/g).length,1);
 assert.match(html,/width:0%/);assert.match(html,/ไม่มีข้อมูล/);
});
test('each row can carry its own goal and names are escaped',()=>{
 const html=bars([{name:'<b>',value:50,text:'50%',goal:90},{name:'ข',value:20,text:'20%'}],'x',null,{max:100});
 assert.equal(html.match(/area-bar-target/g).length,1);
 assert.match(html,/left:90%/);assert.doesNotMatch(html,/<b>/);
});
test('a gap below the province grows left and one above grows right',()=>{
 const html=gapBars([{name:'ก',points:-10,text:'−10.0 จุด',key:'low',note:'ด้อยกว่าจังหวัด'},{name:'ข',points:5,text:'+5.0 จุด',key:'pass',note:'ดีกว่าจังหวัด'}],'x');
 assert.match(html,/left:0%;width:50%/);assert.match(html,/left:50%;width:25%/);
});
test('the province chart draws clear differences only and says how many it leaves out',()=>{
 const kpi=(name,direction='HIGHER_BETTER')=>({name,direction,unit:'%'});
 const r=(value,extra={})=>({value,numerator:value*10,denominator:1000,...extra});
 const html=provinceChart([{label:'g',items:[
  {kpi:kpi('ต่ำกว่า'),own:r(40),province:r(60)},
  {kpi:kpi('ใกล้เคียง'),own:r(60),province:r(60.2)},
  {kpi:kpi('ไม่ครบ'),own:r(90,{partial:true}),province:r(60)},
  {kpi:kpi('น้อยยิ่งดี','LOWER_BETTER'),own:r(5),province:r(9)}]}]);
 assert.equal(html.match(/class="gap-row/g).length,2);
 assert.match(html,/ด้อยกว่าจังหวัด 1 รายการ • ดีกว่า 1 รายการ/);assert.match(html,/อีก 2 รายการ/);
 assert.equal(provinceChart([{label:'g',items:[{kpi:kpi('x'),own:r(null),province:r(60)}]}]),'');
});
