import test from 'node:test';import assert from 'node:assert/strict';import {areaBars} from '../src/charts/area-bars.js';
test('area chart distinguishes a real zero from missing values and uses selected target',()=>{const rows=[{eligible:true,facility:{short_name:'หนึ่ง'},value:0},{eligible:true,facility:{short_name:'สอง'},value:null},{eligible:false,facility:{short_name:'ไม่เข้าเกณฑ์'},value:50}];const chart=areaBars(rows,{unit:'%',target:75});assert.match(chart,/0%/);assert.match(chart,/ไม่มีข้อมูล/);assert.match(chart,/เป้าหมาย 75%/);assert.doesNotMatch(chart,/ไม่เข้าเกณฑ์/);assert.match(chart,/area-bar-target/);const noTarget=areaBars(rows,{unit:'%',target:null});assert.doesNotMatch(noTarget,/class="area-bar-target"/);assert.match(noTarget,/ยังไม่มีเกณฑ์/)});

test('percentage bars and the target line use a fixed 0-100 scale',()=>{
 const html=areaBars([{eligible:true,facility:{short_name:'ก'},value:96.7}],{unit:'%',target:90});
 assert.match(html,/width:96\.7%/);assert.match(html,/left:90%/);
});
