export function budgetNotice({year,budget,pending=0,failed=false,loading=false}){
 if(failed)return 'อ่านแผนเงินปี '+year+' ไม่สำเร็จ กรุณาลองใหม่';
 if(loading&&budget==null)return 'กำลังอ่านแผนเงินปี '+year;
 const messages=[];
 if(budget==null)messages.push('ยังไม่มีแผนเงินที่ยืนยันแล้วสำหรับปี '+year+' ตามตัวกรองที่เลือก');
 else if(+year===2569)messages.push('แผนรายปีไม่ระบุปีต้นทาง จึงอนุมานเป็นปี 2569 จากข้อมูลรายเดือน');
 else messages.push('แผนเงินปีงบประมาณ '+year);
 if(budget!=null)messages.push('แสดงเฉพาะยอดยืนยันแล้ว');
 if(+year>=2570)messages.push('การเบิกจ่ายนับเฉพาะรายงานที่ยืนยันแล้ว ไม่รวมฉบับร่าง');
 if(pending>0)messages.push('มีแผนเงิน '+pending+' รายการรอตรวจสอบ ไม่รวมในยอดยืนยัน');
 return messages.join(' • ');
}
