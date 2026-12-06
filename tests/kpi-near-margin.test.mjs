import test from 'node:test';
import assert from 'node:assert/strict';
import {kpiStatus} from '../src/utils/core.js';
import {statusIcon} from '../src/utils/ui-icons.js';
test('near margins use each applicable boundary and include the margin edge',()=>{
 const status=(value,direction,target,near_margin)=>kpiStatus(value,{direction,target,near_margin}).key;
 assert.equal(status(81,'HIGHER_BETTER',90),'near');
 assert.equal(status(80.99,'HIGHER_BETTER',90),'low');
 assert.equal(status(11,'LOWER_BETTER',10),'near');
 assert.equal(status(11.01,'LOWER_BETTER',10),'low');
 assert.equal(status(44,'RANGE',[40,50]),'pass');
 assert.equal(status(36,'RANGE',[40,50]),'near');
 assert.equal(status(55,'RANGE',[40,50]),'near');
 assert.equal(status(55.01,'RANGE',[40,50]),'low');
 assert.equal(status(86,'HIGHER_BETTER',90,{mode:'points',value:3}),'low');
 assert.equal(status(1,'HIGHER_BETTER',null),'no-target');
});
test('status icons separate six meanings without color',()=>{
 assert.equal(new Set(['pass','near','low','no-target','missing','small'].map(statusIcon)).size,6);
});
