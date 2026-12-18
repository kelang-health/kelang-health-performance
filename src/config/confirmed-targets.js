// Management criteria confirmed by the administrator. Never overwrite the HDC register.
const targets2570 = new Map([
 ['s_kpi_anc12',75], ['s_anc5insur',75],
 ['s_epi_complete',90], ['s_epi2',90], ['s_epi3',90], ['s_epi5',90],
 ['s_dm_screen_risk',90], ['s_ht_screen_risk',90], ['s_dm_control',40], ['s_ht_control',60], ['s_ht_screen_follow',80],
 ['s_ferrous6_12',80], ['s_nutrition_09',90], ['s_breast_screen',80], ['s_ageing',90], ['s_aged9',90],
 ['mmr1',95], ['mmr2',95]
]);
export function confirmedTarget(code,year){
 return Number(year)===2570 ? targets2570.get(code)??null : null;
}
export function managementKpi(k,year,period='all'){
 const target=confirmedTarget(k.table,year);
 if(target===null)return k;
 const nutrition=k.table==='s_nutrition_09';
 if(nutrition){
  if(!/^q[1-4]$/.test(period)||k.report_id!=='02db515d852ee58f845b58cb90b037cf'||k.quarter_numerator_prefix!=='result3_q'||k.quarter_denominator_prefix!=='target1_q')return k;
 }else if(k.metric_kind!=='rate')return k;
 return {...k,metric_kind:'rate',unit:'%',hdcTarget:k.target,management:true,target,direction:'HIGHER_BETTER',strictMinimum:['s_dm_screen_risk','s_ht_screen_risk'].includes(k.table),assessmentUnavailable:false};
}
