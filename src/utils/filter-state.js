// One place decides which pages keep the filters in the link, and how that link is written.
const pages=new Set(['overview','area','service','heatmap','hdc-reports','trend','compare','finance','ncd','ncd-cycle','cancer','disease','cd','quality','kpi-admin']);
const categoryPages=new Set(['overview','area','service','heatmap','trend','compare','kpi-admin']);
const scopePages=new Set(['overview','area','service']);
const kpiPages=new Set(['area','service','trend','compare']);
const unitTabs=new Set(['resources','performance']);

const onUnit=state=>state.route==='units'&&!!state.unitCode&&unitTabs.has(state.unitTab);
export const keepsFilters=state=>pages.has(state.route)||onUnit(state);
export const usesCategory=state=>categoryPages.has(state.route)||(onUnit(state)&&state.unitTab==='performance');
export const usesScope=state=>scopePages.has(state.route);
const usesKpi=state=>kpiPages.has(state.route)||(onUnit(state)&&state.unitTab==='performance');

// Returns null on pages without filters, so their links stay untouched.
export function filterHash(state,{review=false}={}){
 if(!keepsFilters(state))return null;
 const params=new URLSearchParams();
 if(state.route==='hdc-reports'&&state.selectedReport)params.set('report',state.selectedReport);
 if(state.route==='disease'&&state.diseaseTopic)params.set('disease',state.diseaseTopic);
 params.set('year',String(state.year));
 if(state.route!=='units')params.set('facility',state.facility);
 if(state.period!=='all')params.set('period',state.period);
 if(state.route==='area'&&review)params.set('view','review');
 if(state.route==='overview'&&state.scope!=='all')params.set('scope',state.scope);
 if(usesCategory(state)&&state.category!=='all')params.set('category',state.category);
 if(usesKpi(state)&&state.kpi)params.set('kpi',state.kpi);
 return '#'+(state.route==='units'?`unit/${state.unitCode}/${state.unitTab}`:state.route)+'?'+params;
}

// A remembered category applies only where the page has indicators in it.
export function categoryFor(state,wanted){
 if(!usesCategory(state)||!wanted)return 'all';
 return state.kpis.some(k=>k.category===wanted&&(state.scope==='all'||k.scope===state.scope))?wanted:'all';
}
