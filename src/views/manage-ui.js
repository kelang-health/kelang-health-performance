import {escapeHtml as e} from '../utils/core.js';
import {icon} from '../utils/ui-icons.js';

export const manageSections=[
 ['home','ภาพรวมการจัดการ','เลือกงานที่ต้องการ'],
 ['data','ข้อมูลและสถิติ','เพิ่ม แก้ไข ค้นหา และส่งออกข้อมูล'],
 ['units','ข้อมูลหน่วยบริการ','บริการสำหรับประชาชนและข้อมูลติดต่อ'],
 ['personnel','บุคลากรและรูปภาพ','รายชื่อ ผังหน่วย และภาพบุคลากร'],
 ['kpi','การแสดงผล KPI','ตรวจ API และเปิดหรือซ่อน KPI',true],
 ['year','ปีงบประมาณหลัก','กำหนดปีเริ่มต้นของเว็บ',true],
 ['accounts','บัญชีผู้ใช้งาน','สร้างบัญชีและตั้งรหัสผ่าน',true],
 ['permissions','สิทธิ์และประวัติ','มอบหมายหน่วยและตรวจประวัติการแก้ไข',true],
 ['release','เวอร์ชันระบบ','ประวัติการปรับปรุง']
];

export function manageMenu(section,isAdmin){
 const available=manageSections.filter(([, , ,restricted])=>!restricted||isAdmin);
 const selected=available.some(([id])=>id===section)?section:'home';
 const link=id=>'#manage?section='+id;
 const nav=selected==='home'?'':`<nav class="manage-nav" aria-label="หมวดจัดการข้อมูล">${available.map(([id,title])=>`<a href="${link(id)}"${id===selected?' aria-current="page"':''}>${e(title)}</a>`).join('')}</nav>`;
 const cards=selected==='home'?`<div class="manage-cards manage-home-cards">${manageSections.slice(1).map(([id,title,description,restricted])=>{
  const content=`<h3>${e(title)}</h3><p>${e(description)}</p>`;
  return restricted&&!isAdmin
   ?`<div class="manage-card manage-card-restricted">${content}<span>สำหรับผู้ดูแลระบบ</span></div>`
   :`<a class="manage-card" href="${link(id)}">${content}<span>เปิดหมวด →</span></a>`;
 }).join('')}</div>`:'';
 return {selected,nav,cards};
}

export function sessionIdentity(user,permissions,facilities,{pending=false,failed=false,restricted=false}={}){
 if(!user)return null;
 const names=[user.user_metadata?.full_name,user.user_metadata?.name,user.email,user.phone];
 const name=names.find(value=>typeof value==='string'&&value.trim())?.trim()??'บัญชีผู้ใช้งาน';
 const owned=permissions.filter(row=>row.user_id===user.id);
 const roles=['ADMIN','STAFF','MONITOR'].filter(role=>owned.some(row=>row.role===role));
 if(restricted)return {name,role:'ต้องเปลี่ยนรหัสผ่าน',units:''};
 if(pending||failed)return {name,role:failed?'ตรวจสิทธิ์ไม่สำเร็จ':'กำลังตรวจสิทธิ์',units:''};
 if(roles.includes('ADMIN'))return {name,role:'Admin',units:'ทุกหน่วยบริการ'};
 const units=owned.some(row=>row.role==='MONITOR'&&!row.facility_code)?['ทุกหน่วย (ดูข้อมูล)']:
  [...new Set(owned.map(row=>row.facility_code).filter(Boolean))].map(code=>facilities.find(facility=>facility.facility_code===code)?.short_name??code);
 return {name,role:roles.map(role=>role==='STAFF'?'Staff':'Monitor').join(' / ')||'User',units:units.join(', ')};
}

export function renderSessionIdentity(identity){
 if(!identity)return '';
 return `${icon('user')}<span class="account-identity-copy"><strong title="${e(identity.name)}">${e(identity.name)}</strong>${identity.units?`<small title="${e(identity.units)}">${e(identity.units)}</small>`:''}</span><span class="account-role">${e(identity.role)}</span>`;
}
