import {escapeHtml as e} from '../utils/core.js';
import {summaryCounts} from './area-kpi-summary.js';

// Home page digest. Counts come from the same summary as the area page, so the two always agree.
export function renderOverviewKpis({summary,gaps,context,criterion,valueLabel,gapLabel,partialYear='',limit=5}){
 const urgent=gaps.slice(0,limit).map(({kpi,result,gap})=>`<li><button type="button" class="table-link" data-kpi="${e(kpi.kpi_id)}">${e(kpi.name)}</button><span><strong>${e(valueLabel(result.value,kpi))}</strong> · ${e(gapLabel(gap))}</span><small>${e(criterion(kpi))}</small></li>`).join('');
 return `<section class="panel overview-kpi-digest" aria-labelledby="overview-kpi-title"><div class="panel-heading"><div><h2 id="overview-kpi-title">ผลประเมินตัวชี้วัดพื้นที่</h2><p class="subtle">${e(context)}</p></div><a href="#area">ดูผลงานพื้นที่ทั้งหมด →</a></div>
 <div class="overview-kpi-columns"><div class="area-kpi-summary">${summaryCounts(summary)}<p class="subtle">ตัวชี้วัดพื้นที่ ${summary.total} ตัว • ใกล้เป้านับเป็นไม่ผ่าน</p>${partialYear?`<p class="notice">ผลสะสมถึง ${e(partialYear)} ยังไม่ครบปีงบประมาณ ตัวชี้วัดรายปีจึงยังเพิ่มได้ เลือกไตรมาสเพื่อดูผลตามรอบ</p>`:''}</div>
 <div><h3>ช่องว่างถึงเป้ามากที่สุด</h3>${urgent?`<ol class="overview-urgent">${urgent}</ol><p class="subtle">เรียงตามจำนวนคนที่ยังขาดหรือเกินเป้า ไม่รวมรายการที่ข้อมูลน้อยหรือข้อมูลไม่ครบ</p>`:'<p>ยังไม่มีรายการที่มีช่องว่างและข้อมูลครบ</p>'}</div></div></section>`;
}

// Latest month with confirmed spending, and how many of the shown units have reported it.
export function spendingAsOf(rows,months){
 const latest=months.findLastIndex(month=>rows.some(r=>r.month===month));
 return latest<0?null:{index:latest,units:new Set(rows.filter(r=>r.month===months[latest]).map(r=>r.facility_code)).size};
}

// A fiscal year ends on 30 September of its own Gregorian year.
export function yearIncomplete(sourceDate,year){
 const day=String(sourceDate??'').slice(0,8);
 return /^\d{8}$/.test(day)&&day<`${year-543}0930`;
}
