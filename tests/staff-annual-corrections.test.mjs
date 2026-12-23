import test from 'node:test';
import assert from 'node:assert/strict';
import {officialAnnualBody} from '../src/staff/annual-official.js';
test('annual print corrects addressee and keeps the technical license label together',()=>{
 const html=officialAnnualBody({}, {license_type:'technical'});
 assert.match(html,/annual-addressee">นายกเทศมนตรีเมืองเขลางค์นคร/);
 assert.match(html,/annual-license-name">ใบอนุญาตประกอบวิชาชีพเทคนิคการแพทย์/);
 assert.match(html,/data-license="technical"/);
});
