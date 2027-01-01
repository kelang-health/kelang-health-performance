import {escapeHtml as e} from '../utils/core.js';

export const hasHidden=rows=>rows.some(row=>Object.values(row).some(v=>v===null||v==='<5'));
// The insurance columns of s_mental_group are left out of the published file, so that report always hides something.
export const hidesNumbers=(table,data)=>!!data?.masked&&(table==='s_mental_group'&&data.rows.length>0||hasHidden(data.rows));

// allowed: signed in with a changed password. on: the person asked for the real numbers.
export function originalBar({allowed=false,on=false,loading=false,error=null}={}){
 if(!allowed)return '<p class="notice">เจ้าหน้าที่ที่เข้าสู่ระบบแล้วเปิดดูตัวเลขจริงได้ <button id="original-login" type="button">เข้าสู่ระบบ</button></p>';
 if(!on)return '<p class="notice">ตัวเลขบางช่องถูกซ่อนไว้ <button id="original-show" type="button">แสดงตัวเลขจริง</button></p>';
 const status=loading?'<span role="status">กำลังดึงตัวเลขจริงจาก HDC…</span>'
  :error?`<span role="alert">ดึงตัวเลขจริงไม่สำเร็จ: ${e(error)}</span> <button id="original-show" type="button">ลองใหม่</button>`
  :'<span role="status">กำลังแสดงตัวเลขจริงจาก HDC สำหรับใช้ภายใน กรุณาไม่เผยแพร่ต่อ</span>';
 return `<p class="notice">${status} <button id="original-hide" type="button">ซ่อนตัวเลขจริง</button></p>`;
}
