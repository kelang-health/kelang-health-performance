import {metricUnit} from './kpi-metric-kind.js';
export const legacyFiscalYear=2569;

export const formulaFields=[
 'numerator_field','denominator_field','summary_numerator_fields','summary_denominator_fields',
 'quarter_numerator_prefix','quarter_denominator_prefix','rate'
];

export function versionForYear(kpi,year){
 const version=kpi.versions?.find(entry=>entry.fiscal_year===Number(year));
 if(version)return version;
 const legacy=!kpi.versions && Number(year)===legacyFiscalYear;
 return {
  fiscal_year:Number(year),
  target:legacy?kpi.target??null:null,
  direction:legacy?kpi.direction??null:null,
  source_url:legacy?kpi.source_url??null:null,
  formula_ref:legacy && kpi.numerator_field?'legacy-fields':null
 };
}

export function kpiForYear(kpi,year){
 const version=versionForYear(kpi,year);
 const formula=version.formula_ref==='legacy-fields'?null:kpi.formulas?.[version.formula_ref];
 const fields=formula?Object.fromEntries(formulaFields.map(key=>[key,formula[key]])):{};
 const unit=metricUnit(kpi);
 if(kpi.metric_kind==='count_events'||kpi.metric_kind==='count_non_unique')return {...kpi,...fields,unit,target:null,direction:'INFORMATION',
  source_url:version.source_url??null,formula_ref:version.formula_ref??null};
 return {...kpi,...fields,unit,target:version.target??null,direction:version.direction??null,
  source_url:version.source_url??null,formula_ref:version.formula_ref??null,
  assessmentUnavailable:version.direction==null};
}

export function comparableFormulas(current,prior){
 return formulaFields.every(key=>JSON.stringify(current[key])===JSON.stringify(prior[key]));
}
