import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {applyLabels} from '../src/views/transfer-labels.js';

test('the newest wording is shown and the original stays available',()=>{
 const plan={groups:[{rows:[{id:'r1',label:'ธันวาคม 2568',annual:10},{id:'r2',label:'ก'}]}]};
 const lines=applyLabels(plan,[{line_id:'r1',revision:1,label:'x'},{line_id:'r1',revision:2,label:'ตุลาคม 2569'}]);
 assert.equal(plan.groups[0].rows[0].label,'ตุลาคม 2569');
 assert.equal(plan.groups[0].rows[0].annual,10);
 assert.deepEqual(lines[0],{id:'r1',original:'ธันวาคม 2568',label:'ตุลาคม 2569',revision:2});
 assert.equal(plan.groups[0].rows[1].label,'ก');
});
test('label history is append-only and permission checked',()=>{
 const sql=fs.readFileSync(new URL('../supabase/migrations/20261223120000_hp_transfer_item_labels.sql',import.meta.url),'utf8');
 assert.match(sql,/enable row level security/);
 assert.match(sql,/spending_manager\(facility_code\)/);
 assert.doesNotMatch(sql,/grant[^;]*\b(update|delete)\b/i);
 assert.doesNotMatch(sql,/hp_transfer_base/);
});
