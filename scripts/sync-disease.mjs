import {loadPublished,syncReports} from './sync-ncd-cycle.mjs';
import {diseaseReports,summarizeDisease} from '../src/utils/disease.js';

export const syncDisease=(facilities,years,options={})=>syncReports({reports:diseaseReports,summarize:summarizeDisease,file:new URL('../data/disease.json',import.meta.url),prior:()=>loadPublished('disease.json'),facilities,years,...options});
