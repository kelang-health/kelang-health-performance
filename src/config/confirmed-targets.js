// Management criteria confirmed by the administrator. Never overwrite the HDC register.
const targets2570 = new Map([
 ['s_kpi_anc12',75], ['s_anc5insur',75],
 ['s_epi_complete',90], ['s_epi2',90], ['s_epi3',90], ['s_epi5',90],
 ['mmr1',95], ['mmr2',95]
]);
export function confirmedTarget(code,year){
 return Number(year)===2570 ? targets2570.get(code)??null : null;
}
export function managementKpi(k,year){
 const target=confirmedTarget(k.table,year);
 if(target===null || k.metric_kind!=='rate')return k;
 return {...k,hdcTarget:k.target,management:true,target,direction:'HIGHER_BETTER',assessmentUnavailable:false};
}
