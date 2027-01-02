import {escapeHtml as e,kpiStatus} from '../utils/core.js';
import {isSmallSample} from '../utils/kpi-statistics.js';
import {chartBlock,gapBars} from '../charts/report-bars.js?v=1.193';

const fixed=(value,digits=1)=>value.toLocaleString('th-TH',{maximumFractionDigits:digits,minimumFractionDigits:digits});

export function provinceGap(kpi,own,province,place='จังหวัด'){
 if(!Number.isFinite(own?.value)||!Number.isFinite(province?.value))return null;
 // Subtract the displayed one-decimal figures so readers can reproduce the gap.
 const tenths=value=>Math.round(value*10);
 const points=(tenths(own.value)-tenths(province.value))/10;
 const text=(points>0?'+':points<0?'−':'')+fixed(Math.abs(points))+' จุด';
 if(own.partial)return {points,text,key:'info',note:'ข้อมูลหน่วยไม่ครบ'};
 if(isSmallSample(own,kpi))return {points,text,key:'info',note:'ข้อมูลน้อย'};
 if(!['HIGHER_BETTER','LOWER_BETTER'].includes(kpi.direction)||kpi.pendingDefinition)return {points,text,key:'info',note:''};
 if(Math.abs(points)<1)return {points,text,key:'info',note:'ใกล้เคียง'+place};
 const better=kpi.direction==='LOWER_BETTER'?points<0:points>0;
 return {points,text,key:better?'pass':'low',note:(better?'ดีกว่า':'ด้อยกว่า')+place};
}

const places={district:'อำเภอเมือง',province:'จังหวัด'};

function figure(result,province=false){
 if(!result)return '<span class="subtle">ยังไม่มีข้อมูล</span>';
 if(result.zero_denominator||result.denominator===0)return '<span class="subtle">ตัวหารเป็น 0</span>';
 if(!Number.isFinite(result.value))return `<span class="subtle">${e(result.pairIssue||'ยังไม่มีข้อมูล')}</span>`;
 const partial=!province&&result.partial?`<br><small>มีข้อมูล ${result.complete}/${result.expected} หน่วย</small>`:'';
 return `<strong>${fixed(result.value)}%</strong><br><small>${result.numerator.toLocaleString('th-TH')} / ${result.denominator.toLocaleString('th-TH')}</small>${partial}`;
}

function assessment(kpi,own,badge){
 if(kpi.target==null||!Number.isFinite(own.value)||own.partial)return '';
 const status=kpiStatus(own.value,kpi,own);
 return '<br>'+badge(status);
}

// Only clear differences are drawn; the table below keeps every indicator.
export function provinceChart(groups,level='province'){
 const place=places[level];
 const rows=groups.flatMap(g=>g.items).map(({kpi,own,...item})=>({kpi,gap:provinceGap(kpi,own,item[level],place)})).filter(r=>r.gap);
 const clear=rows.filter(r=>['pass','low'].includes(r.gap.key)).map(({kpi,gap})=>({name:kpi.name,...gap}));
 if(!clear.length)return '';
 clear.sort((a,b)=>(a.key==='low'?0:1)-(b.key==='low'?0:1)||Math.abs(b.points)-Math.abs(a.points));
 const behind=clear.filter(r=>r.key==='low').length,rest=rows.length-clear.length;
 return chartBlock('compare',`ต่างจาก${place}กี่จุด`,`ด้อยกว่า${place} ${behind} รายการ • ดีกว่า ${clear.length-behind} รายการ • แท่งไปทางขวาคือค่าสูงกว่า${place}${rest?` • อีก ${rest} รายการใกล้เคียงหรือข้อมูลยังไม่พอ ดูในตาราง`:''}`,gapBars(clear,'ผลต่างจาก'+place));
}
export function comparisonCharts(groups){
 const charts=['district','province'].map(level=>provinceChart(groups,level)).join('');
 return charts&&`<div class="comparison-charts">${charts}</div>`;
}

// groups: [{label, items:[{kpi, note, units, own, district, province}]}]
export function provinceTable(groups,{ownLabel,criterion,badge}){
 const units=groups[0]?.items[0]?.units??[];
 const showUnits=units.length>1;
 const heads=['ตัวชี้วัด',ownLabel,'อำเภอเมืองลำปาง','ต่างจากอำเภอเมือง','จังหวัดลำปาง','ต่างจากจังหวัด',...(showUnits?units.map(r=>r.facility.short_name??r.facility.facility_name):[])];
 const body=groups.filter(g=>g.items.length).map(group=>`<tr class="province-group"><th colspan="${heads.length}" scope="rowgroup">${e(group.label)}</th></tr>`+group.items.map(({kpi,note,units,own,district,province})=>{
  const gapCell=(result,level)=>{const gap=provinceGap(kpi,own,result,places[level]);return gap?`<strong>${e(gap.text)}</strong>${gap.note?`<br><span class="badge ${gap.key}">${e(gap.note)}</span>`:''}`:'—';};
  return `<tr><th scope="row">${e(kpi.name)}<br><small>${e(criterion(kpi))}${note?' • '+e(note):''}</small></th><td class="province-own">${figure(own)}${assessment(kpi,own,badge)}</td><td class="district-total">${figure(district,true)}</td><td>${gapCell(district,'district')}</td><td class="province-total">${figure(province,true)}</td><td>${gapCell(province,'province')}</td>${showUnits?units.map(r=>`<td>${figure(r)}</td>`).join(''):''}</tr>`;
 }).join('')).join('');
 return `<div class="table-wrap province-table"><table><thead><tr>${heads.map(h=>`<th scope="col">${e(h)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
}
