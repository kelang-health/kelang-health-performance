const metadata = new Set(['id','hospcode','areacode','date_com','yymm','b_year']);
const measure = /^(?:(?:result|target|total|numerator|denominator|count|rate|percent|population|stage|male|female|death|case|admit|service|screening|dtp|opv|mmr|je|pcv|hba1c|screen|visit|fitposq|fitnegq|inscl|cvisit|type|pt_group|mg|dd|op)(?:[0-9_][a-z0-9_]*)?|(?:v_)?(?:ofc|sss|ucs|nrd|oth|total)|[ab]\d{1,2}q[1-4]|[rt](?:[0-9]{1,2}|[cfijnr][0-9]?|[0-9]{1,2}_[0-9]{1,2}))$/i;

const labels = new Map([['s_ddd1',['genericname']],['s_ddd2',['class']],['s_death_diag_sex_age',['sex','diagcode','groupcode']],['s_mental_group',['groupcode']]]);

// masked: counts already written as "<5" or null (withheld) are kept, so they are not mistaken for missing values.
export function reportRows(rows,table,kpiFields=[],masked=false){
 return rows.map(row=>Object.fromEntries(Object.entries(row).filter(([field,value])=>
  metadata.has(field) || (masked&&(value===null||value==='<5')) || (labels.get(table)?.includes(field) && (typeof value==='number' || (typeof value==='string' && value.length<=200))) || ((measure.test(field) || kpiFields.some(name=>field===name||(field.startsWith(name)&&/^\d{1,2}$/.test(field.slice(name.length))))) && ['number','string'].includes(typeof value) &&
   String(value).trim()!=='' && Number.isFinite(Number(value)))
 )));
}
