import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const headers=['kpi_id','ชื่อ','owner','review_cycle','action_note'];
const fields=headers.slice(2);

function parseCsv(text){
 const data=text.replace(/^\uFEFF/,'');
 const field=/("(?:[^"]|"")*"|[^",\r\n]*)(,|\r?\n|$)/y;
 const rows=[];
 let row=[];
 let offset=0;
 while(offset<data.length){
  field.lastIndex=offset;
  const match=field.exec(data);
  if(!match || field.lastIndex===offset)throw new Error('รูปแบบ CSV ไม่ถูกต้อง');
  const [,raw,separator]=match;
  row.push(raw.startsWith('"')?raw.slice(1,-1).replaceAll('""','"'):raw);
  offset=field.lastIndex;
  if(separator!==','){rows.push(row);row=[];}
 }
 if(row.length)rows.push([...row,'']);
 return rows;
}

export function importOwnership(master,text){
 const [header,...rows]=parseCsv(text);
 if(header?.join('|')!==headers.join('|'))throw new Error('หัวคอลัมน์ CSV ไม่ตรงกับเทมเพลต');
 const byId=new Map(master.map(kpi=>[kpi.kpi_id,kpi]));
 const updates=new Map();
 for(const row of rows){
  if(row.length===1 && row[0]==='')continue;
  const [id,name,...values]=row.map(value=>value.trim());
  if(row.length!==headers.length || !byId.has(id) || byId.get(id).name!==name || updates.has(id))
   throw new Error('แถว CSV ไม่ถูกต้อง รหัสไม่รู้จัก ชื่อไม่ตรง หรือรหัสซ้ำ: '+id);
  const update={};
  values.forEach((value,i)=>{
   if(value.length>[150,150,1000][i] || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value) ||
      /^[=+\-@]/.test(value) || /[^\s@]+@[^\s@]+\.[^\s@]+|(?:\d[ .()-]?){9,}/u.test(value))
    throw new Error('กรอกข้อความสาธารณะโดยไม่ใส่อีเมล เบอร์โทร หรือเลขส่วนบุคคล: '+id+' '+fields[i]);
   update[fields[i]]=value||null;
  });
  updates.set(id,update);
 }
 return master.map(kpi=>updates.has(kpi.kpi_id)?{...kpi,...updates.get(kpi.kpi_id)}:kpi);
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length!==3)throw new Error('วิธีใช้: node scripts/import-kpi-ownership.mjs <ไฟล์ CSV>');
  const master=JSON.parse(readFileSync(new URL('../src/config/kpi-master.json',import.meta.url),'utf8'));
  const updated=importOwnership(master,readFileSync(process.argv[2],'utf8'));
  process.stdout.write(JSON.stringify(updated,null,2)+'\n');
 }catch(error){
  console.error(error.message);
  process.exitCode=1;
 }
}
