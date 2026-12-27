import test from 'node:test';
import assert from 'node:assert/strict';
import {startedMonths,thaiToday,periodStarted} from '../src/utils/fiscal-progress.js';
test('only fiscal months that have begun by the source date are shown',()=>{
 assert.equal(startedMonths('202612251929',2570),3);
 assert.equal(startedMonths('20261001',2570),1);
 assert.equal(startedMonths('20260930',2570),0);
 assert.equal(startedMonths('20270115',2570),4);
 assert.equal(startedMonths('20270930',2570),12);
 assert.equal(startedMonths('202611150240',2569),12);
 assert.equal(startedMonths(null,2570),12);
});
test('period choices start with their first month, in Thai time',()=>{
 const day='20261227';
 assert.deepEqual(['all','q1','q2','q4','10','12','1','9'].map(p=>periodStarted(p,day,2570)),[true,true,false,false,true,true,false,false]);
 assert.equal(periodStarted('q4',day,2569),true);
 assert.equal(thaiToday(new Date('2026-12-31T18:00:00Z')),'20270101');
});
