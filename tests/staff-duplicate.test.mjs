import test from 'node:test';
import assert from 'node:assert/strict';
import {checkNewAnnualDocument,staffDocumentSaveError} from '../src/staff/document-workflow.js';
test('existing annual document blocks creation without writing or replacing the form',async()=>{
 let calls=0;const rest=async(table,query)=>{calls++;assert.equal(table,'hp_staff_documents');assert.match(query,/fiscal_year=eq\.2570/);return [{id:'existing'}]};
 await assert.rejects(checkNewAnnualDocument(rest,'person',{form_code:'chor11_annual',fiscal_year:2570}),/ข้อมูลที่กรอกยังอยู่/);assert.equal(calls,1);
 await checkNewAnnualDocument(rest,'person',{form_code:'chor11_annual',record_id:'existing'});assert.equal(calls,1);
});
test('race or inaccessible duplicate produces actionable error',()=>{const error=Object.assign(new Error('duplicate key value violates unique constraint "hp_staff_documents_person_annual_unique"'),{status:409});assert.match(staffDocumentSaveError(error).message,/ข้อมูลที่กรอกยังอยู่/);assert.equal(staffDocumentSaveError(new Error('network')).message,'network');});
