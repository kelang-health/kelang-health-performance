import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {navGroups,groupRoutes} from '../src/config/navigation.js';
import {statusTone} from '../src/utils/status-tone.js';

test('every menu page appears in exactly one sidebar group',()=>{
 const source=readFileSync(new URL('../src/app.js',import.meta.url),'utf8').match(/const routes=(\[\[.*?\]\]);/)[1];
 const ids=[...source.matchAll(/\['([a-z-]+)','/g)].map(m=>m[1]).filter(id=>id!=='profile');
 const grouped=navGroups.flatMap(([,list])=>list);
 assert.deepEqual([...grouped].sort(),[...ids].sort());
 assert.deepEqual(groupRoutes([['area','target','x']]).flatMap(g=>g.routes),[['area','target','x']]);
});
test('a headline is green only when the target is met with complete data',()=>{
 const done={value:50,partial:false};
 assert.equal(statusTone(done,{key:'pass'}),'stat-pass');
 assert.equal(statusTone(done,{key:'low'}),'stat-attention');
 assert.equal(statusTone(done,{key:'near'}),'stat-near');
 assert.equal(statusTone(done,{key:'small'}),'');
 assert.equal(statusTone({value:50,partial:true},{key:'pass'}),'');
 assert.equal(statusTone({value:null},{key:'low'}),'');
});
