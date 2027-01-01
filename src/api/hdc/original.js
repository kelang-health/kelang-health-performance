import {runtime} from '../../config/runtime.js';
import {request} from '../request.js';

// Real numbers for signed-in staff come straight from the public HDC API. They stay in memory only:
// never in localStorage, in the published files or in Supabase.
export async function fetchOriginal(table,year){
 const rows=[];
 for(let offset=0;offset<100000;offset+=10000){
  const answer=await request(runtime.hdcUrl,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({tableName:table,year:String(year),province:runtime.province,type:'json',limit:10000,offset})});
  const page=Array.isArray(answer)?answer:answer?.data;
  if(!Array.isArray(page))throw new Error('HDC ส่งโครงสร้างข้อมูลที่ระบบอ่านไม่ได้');
  rows.push(...page);
  if(page.length<10000||rows.length>=Number(answer.total??Infinity))return rows;
 }
 throw new Error('ข้อมูล HDC ยังไม่ครบ');
}
