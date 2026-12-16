// Google Apps Script, standalone private project. Keep credentials in Script Properties only.
const REPO = 'kelang-health/kelang-health-performance';
const BASE = 'https://kelang-health.github.io/kelang-health-performance/';
const ACTIONS = 'https://api.github.com/repos/' + REPO + '/actions/workflows/pages.yml';
const STATE = 'KELANG_ALERT_STATE_V1';
const HOUR = 3600000;

function fetchJson_(url) {
  const res = UrlFetchApp.fetch(url, {muteHttpExceptions:true, followRedirects:false,
    headers:{Accept:'application/json','Cache-Control':'no-cache'}});
  if (res.getResponseCode() !== 200) throw Error('อ่านสถานะไม่สำเร็จ');
  return JSON.parse(res.getContentText());
}
function evaluate_(read, now) {
  const issues = [];
  const add = (id, text) => issues.push({id, text});
  try {
    const workflow = read(ACTIONS);
    if (workflow.state !== 'active') add('disabled','งานเผยแพร่ GitHub Actions ไม่ได้เปิดใช้งาน');
    const runs = read(ACTIONS+'/runs?event=schedule&per_page=5').workflow_runs
      .filter(r=>r.event==='schedule').sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
    const ok = runs.find(r=>r.conclusion==='success');
    const last = ok && Date.parse(ok.updated_at);
    if (!Number.isFinite(last) || now-last>48*HOUR || last>now+600000)
      add('late','ไม่พบรอบตามเวลาที่สำเร็จภายใน 48 ชั่วโมง');
    if (runs.length && runs[0].status==='completed' && runs[0].conclusion!=='success')
      add('failed','รอบตามเวลาล่าสุดไม่สำเร็จ');
  } catch (_) {add('github','ตรวจสถานะ GitHub Actions ไม่สำเร็จ');}
  let health;
  try {
    health=read(BASE+'data/hdc-health.json');
    if (health.version !== 1) throw Error('schema');
  } catch (_) {
    add('health-read','ตรวจไฟล์สถานะ HDC ไม่สำเร็จ');
    return issues;
  }
  for (const [file,label,expected] of [['snapshot','KPI หลัก',87],['reports','รายงานเสริม',279]]) {
    const group=health[file];
    if (!Array.isArray(group?.fetchedMs) || !Number.isSafeInteger(group.flagged) ||
        group.flagged<0 || group.flagged>group.fetchedMs.length) {
      add(file+'-read','ยืนยันสถานะ '+label+' ไม่ได้');
      continue;
    }
    const count=group.fetchedMs.length;
    if(count!==expected)add(file+'-count',label+' มี '+count+' ชุด คาดไว้ '+expected+' ชุด');
    let old=0,unknown=0;
    for (const stamp of group.fetchedMs) {
      if(!Number.isSafeInteger(stamp)||stamp<=0||stamp>now+600000)unknown++;
      else if(now-stamp>48*HOUR)old++;
    }
    if(old)add(file+'-age',label+' ดึงข้อมูลเกิน 48 ชั่วโมงแล้ว '+old+' ชุด');
    if(unknown)add(file+'-unknown',label+' ยืนยันเวลาที่ดึงไม่ได้ '+unknown+' ชุด');
    if(group.flagged)add(file+'-cached',label+' ใช้แคชหรือ API ขัดข้อง '+group.flagged+' ชุด');
  }
  return issues;
}
function deliver_(props, text) {
  const token=(props.getProperty('KELANG_TELEGRAM_BOT_TOKEN')||'').trim();
  const chat=(props.getProperty('KELANG_TELEGRAM_CHAT_ID')||'').trim();
  if(!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token)||!/^[1-9]\d*$/.test(chat))
    throw Error('ตรวจ Bot Token และ Chat ID ของแชตส่วนตัวใน Script Properties');
  // Never log the URL, the returned chat object, or the underlying network error.
  try {
    const res=UrlFetchApp.fetch('https://api.telegram.org/bot'+token+'/sendMessage',{
      method:'post',contentType:'application/json',followRedirects:false,muteHttpExceptions:true,
      payload:JSON.stringify({chat_id:chat,text,link_preview_options:{is_disabled:true}})
    });
    if(res.getResponseCode()!==200||JSON.parse(res.getContentText()).ok!==true)throw Error('delivery');
  } catch (_) {throw Error('ส่ง Telegram ไม่สำเร็จ ตรวจการเริ่มใช้บอต สิทธิ์ส่งข้อความ และ Script Properties');}
}
function runMonitor_(props, read, send, now, test) {
  const issues=evaluate_(read,now);
  const previous=JSON.parse(props.getProperty(STATE)||'{}');
  const signature=issues.map(i=>i.id).sort().join(',');
  const recovered=!signature && Boolean(previous.signature);
  if(!test&&!recovered&&(!signature||(signature===previous.signature&&now-previous.sent<24*HOUR)))return;
  const title=test?'ทดสอบการแจ้งเตือน':recovered?'ระบบกลับมาปกติ':'พบปัญหาการอัปเดต';
  const lines=issues.length?issues.map(i=>'• '+i.text):['ตรวจรอบตามเวลาและความสดของข้อมูลทั้งสองชุดผ่าน'];
  const text=['[เขลางค์ Health] '+title,Utilities.formatDate(new Date(now),'Asia/Bangkok','dd/MM/yyyy HH:mm')+' น. ไทย',...lines,BASE+'#quality'].join('\n');
  send(props,text);
  if(!test)props.setProperty(STATE,JSON.stringify({signature,sent:now}));
}
function checkKelang() {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(10000))return;
  try{runMonitor_(PropertiesService.getScriptProperties(),fetchJson_,deliver_,Date.now(),false);}
  finally{lock.releaseLock();}
}
function stopKelang() {
  for(const t of ScriptApp.getProjectTriggers())if(t.getHandlerFunction()==='checkKelang')ScriptApp.deleteTrigger(t);
}
function installKelang() {
  const props=PropertiesService.getScriptProperties();
  runMonitor_(props,fetchJson_,deliver_,Date.now(),true);
  // Keep the previous schedule if creating the replacement hits a trigger quota.
  const previous=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='checkKelang');
  const created=[];
  try {
    for(const hour of [4,10,16,22]) {
      created.push(ScriptApp.newTrigger('checkKelang').timeBased().inTimezone('Asia/Bangkok')
        .atHour(hour).nearMinute(30).everyDays(1).create());
    }
  } catch (err) {
    for(const t of created)ScriptApp.deleteTrigger(t);
    throw err;
  }
  for(const t of previous)ScriptApp.deleteTrigger(t);
}
