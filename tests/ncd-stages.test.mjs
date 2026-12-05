import assert from 'node:assert/strict';
import test from 'node:test';
import {ncdControlSummary} from '../src/views/ncd-stages.js';

test('Control uses matching tested pairs and counts missing assessments from the report target',()=>{
 const result=ncdControlSummary([{target:10,hba1c:4,result:3},{target:5,hba1c:2,result:2},{target:4,hba1c:null,result:0},{target:3,hba1c:3,result:4}],'hba1c');
 assert.deepEqual(result,{measured:6,controlled:5,uncontrolled:1,unmeasured:9,partial:true});
 assert.deepEqual(ncdControlSummary([{target:10,bp:0,result:0}],'bp'),{measured:0,controlled:0,uncontrolled:0,unmeasured:10,partial:false});
 assert.equal(ncdControlSummary([],'bp').measured,null);
});
