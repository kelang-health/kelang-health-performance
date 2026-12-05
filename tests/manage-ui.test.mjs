import assert from 'node:assert/strict';
import test from 'node:test';
import {manageMenu,sessionIdentity,renderSessionIdentity} from '../src/views/manage-ui.js';

test('Manage home has eight cards and subpage navigation respects access',()=>{
 for(const isAdmin of [false,true]){
  const home=manageMenu('home',isAdmin);
  assert.equal(home.nav,'');
  assert.equal([...home.cards.matchAll(/<h3>/g)].length,8);
  const data=manageMenu('data',isAdmin);
  assert.match(data.nav,/section=data" aria-current="page"/);
  assert.equal(data.cards,'');
 }
 assert.doesNotMatch(manageMenu('home',false).cards,/<a[^>]+section=accounts/);
 assert.equal(manageMenu('accounts',false).selected,'home');
 assert.match(manageMenu('accounts',true).nav,/section=accounts" aria-current="page"/);
});

test('Identity displays only the signed-in user assignment and escapes account text',()=>{
 const user={id:'current',email:'fixture@example.test',user_metadata:{name:'<ชื่อบัญชี>',role:'ADMIN'}};
 const permissions=[{user_id:'someone-else',role:'ADMIN'},{user_id:'current',role:'STAFF',facility_code:'06116'}];
 const units=[{facility_code:'06116',short_name:'บ้านโทกหัวช้าง'}];
 assert.deepEqual(sessionIdentity(user,permissions,units),{name:'<ชื่อบัญชี>',role:'Staff',units:'บ้านโทกหัวช้าง'});
 assert.equal(sessionIdentity(user,permissions,units,{pending:true}).role,'กำลังตรวจสิทธิ์');
 assert.equal(sessionIdentity(user,permissions,units,{restricted:true}).role,'ต้องเปลี่ยนรหัสผ่าน');
 assert.match(renderSessionIdentity(sessionIdentity(user,permissions,units)),/&lt;ชื่อบัญชี&gt;/);
 assert.equal(renderSessionIdentity(null),'');
});
