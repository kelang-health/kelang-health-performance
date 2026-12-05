import assert from 'node:assert/strict';
import test from 'node:test';
import {ncdUncontrolledCount} from '../src/views/ncd-stages.js';

test('Uncontrolled patients are counted only from matching valid measured and controlled pairs',()=>{
 assert.deepEqual(ncdUncontrolledCount([{hba1c:4,result:3},{hba1c:2,result:2},{hba1c:null,result:0},{hba1c:3,result:4}],'hba1c'),{value:1,partial:true});
 assert.deepEqual(ncdUncontrolledCount([{bp:0,result:0}],'bp'),{value:0,partial:false});
 assert.deepEqual(ncdUncontrolledCount([],'bp'),{value:null,partial:false});
});
