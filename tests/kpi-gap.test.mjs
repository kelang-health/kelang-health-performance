import test from 'node:test';
import assert from 'node:assert/strict';
import {gapToTarget, prioritizeGaps} from '../src/utils/kpi-gap.js';
const higher={unit:'%', direction:'HIGHER_BETTER',target:72};
const gap=(numerator,denominator,kpi=higher)=>gapToTarget({numerator,denominator},kpi);
test('gap uses the next whole person and handles exact decimal boundaries',()=>{
 assert.deepEqual(gap(71,100),{amount:1,reason:'shortfall'});
 assert.equal(gap(72,100).amount,0);
 assert.equal(gap(6,10,{...higher,target:66.7}).amount,1);
 assert.equal(gap(143,200,{...higher,target:71.5}).amount,0);
});
test('lower and range round toward the acceptable interval',()=>{
 const lower={...higher,direction:'LOWER_BETTER',target:8.5};
 assert.deepEqual(gap(1,10,lower),{amount:1,reason:'excess'});
 const range={...higher,direction:'RANGE',target:[25,75]};
 assert.equal(gap(0,3,range).amount,1);
 assert.equal(gap(1,3,range).amount,0);
 assert.equal(gap(3,3,range).amount,1);
});
test('unavailable inputs are distinct and sorting uses people',()=>{
 assert.equal(gap(0,0).reason,'zero-denominator');
 assert.equal(gap(null,10).reason,'missing');
 assert.equal(gap(2,10,{...higher,target:null}).reason,'no-target');
 assert.equal(gap(2,10,{...higher,direction:'INFORMATION'}).reason,'information');
 const list=[{...higher,numerator:0,denominator:10},{...higher,numerator:60,denominator:100}];
 assert.deepEqual(prioritizeGaps(list,k=>k).map(x=>x.gap.amount),[12,8]);
});
