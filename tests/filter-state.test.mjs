import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {filterHash,categoryFor} from '../src/utils/filter-state.js';
import {initialYear,mainYearKey} from '../src/utils/main-year.js';
import {provinceTable} from '../src/views/area-province.js';
import {kpiForYear} from '../src/utils/kpi-versions.js';
import {heatmapKpi} from '../src/config/jreport-targets.js';
import {kpiStatus} from '../src/utils/core.js';

const kpis=JSON.parse(readFileSync(new URL('../src/config/kpi-master.json',import.meta.url)));
const base={route:'trend',year:2570,period:'q1',facility:'06117',scope:'all',category:'NCD',kpi:'K1',kpis};

test('every filtered page writes its filters in the link',()=>{
 assert.equal(filterHash(base),'#trend?year=2570&facility=06117&period=q1&category=NCD&kpi=K1');
 assert.equal(filterHash({...base,route:'area'},{review:true}),'#area?year=2570&facility=06117&period=q1&view=review&category=NCD&kpi=K1');
 assert.equal(filterHash({...base,route:'hdc-reports',selectedReport:'s_child'}),'#hdc-reports?report=s_child&year=2570&facility=06117&period=q1');
 assert.equal(filterHash({...base,route:'overview',scope:'AREA',period:'all',category:'all'}),'#overview?year=2570&facility=06117&scope=AREA');
});
test('unit pages keep the unit in the path, and pages without filters keep their own link',()=>{
 const unit={...base,route:'units',unitCode:'06117',unitTab:'performance'};
 assert.equal(filterHash(unit),'#unit/06117/performance?year=2570&period=q1&category=NCD&kpi=K1');
 assert.equal(filterHash({...unit,unitTab:'home'}),null);
 assert.equal(filterHash({...base,route:'spending'}),null);
 assert.equal(filterHash({...base,route:'staff'}),null);
});
test('a remembered category is dropped only where the page has no such indicators',()=>{
 assert.equal(categoryFor(base,'NCD'),'NCD');
 assert.equal(categoryFor({...base,route:'service',scope:'SERVICE'},'NCD'),'all');
 assert.equal(categoryFor({...base,route:'finance'},'NCD'),'all');
});
test('the administrator year wins and 2570 is the shared fallback',()=>{
 assert.equal(initialYear([]),2570);
 assert.equal(initialYear([{setting_key:mainYearKey,value:{year:2569}}]),2569);
});
test('province comparison and unit tables word a small sample the same way',()=>{
 const k=heatmapKpi(kpiForYear(kpis.find(k=>k.table==='s_kpi_anc12'),2570),2570,'q1');
 const own={eligible:true,numerator:1,denominator:1,value:100};
 const text=kpiStatus(own.value,k,own).text;
 assert.equal(text,'ผ่านเป้า · ข้อมูลน้อย');
 const html=provinceTable([{label:'g',items:[{kpi:k,note:'',units:[],own,province:null}]}],{ownLabel:'x',criterion:()=>'',badge:s=>s.text});
 assert.ok(html.includes(text));
});
