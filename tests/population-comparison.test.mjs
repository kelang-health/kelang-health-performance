import assert from 'node:assert/strict';
import test from 'node:test';
import {populationComparison,populationSnapshot} from '../src/utils/population-comparison.js';

test('Population comparison keeps the three sources independent and excludes non-area units',()=>{
 const facilities=[
  {facility_code:'06116',active:true,area_unit:true},
  {facility_code:'06117',active:true,area_unit:true},
  {facility_code:'45030',active:true,area_unit:false}
 ];
 const snapshot=populationSnapshot({'s_persontype|2570':{rows:[
  {id:'confirmed',hospcode:6116,type1:12,type3:0,type1c:10,type2c:6,name:'not projected'},
  {id:'confirmed',hospcode:'06117',type1:0,type1c:0,type2c:0},
  {id:'confirmed',hospcode:'45030',type1:100,type3:0,type1c:100,type2c:0},
  {id:'another-report',hospcode:'06116',type1:125,type3:125}
 ]}},'confirmed');
 assert.equal(snapshot['2570'].rows.length,3);
 assert.ok(!('name' in snapshot['2570'].rows[0]));
 const input=[{facility_code:'06116',fiscal_year:2569,population:99},{facility_code:'06117',fiscal_year:2570,population:7}];
 const result=populationComparison(facilities,input,snapshot['2570'].rows,2570);
 assert.deepEqual(result.rows.map(({entered,before,after})=>[entered,before,after]),[[null,12,16],[7,null,0]]);
 assert.deepEqual(result.totals,{entered:{value:7,count:1},before:{value:12,count:1},after:{value:16,count:2}});
});

test('Ambiguous duplicate unit totals are unavailable rather than counted twice',()=>{
 const units=[{facility_code:'06116',active:true,area_unit:true}];
 const row={hospcode:'06116',type1:1,type3:2,type1c:1,type2c:2};
 const result=populationComparison(units,[],[row,row],2570);
 assert.deepEqual(result.totals,{entered:{value:null,count:0},before:{value:null,count:0},after:{value:null,count:0}});
});
