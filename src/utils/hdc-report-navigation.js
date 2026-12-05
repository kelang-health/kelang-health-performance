const groups=[
 'ประชากรและสถิติชีพ',
 'อนามัยแม่ เด็ก และวัยรุ่น',
 'โภชนาการและการเจริญเติบโต',
 'วัคซีนและสร้างเสริมภูมิคุ้มกันโรค',
 'สุขภาพผู้สูงอายุ',
 'ทันตสุขภาพ',
 'เฝ้าระวังและควบคุมโรคติดต่อ',
 'โรคไม่ติดต่อเรื้อรัง',
 'คัดกรองและเฝ้าระวังมะเร็ง',
 'สุขภาพจิตและสารเสพติด',
 'อนามัยสิ่งแวดล้อมและอาชีวอนามัย',
 'บริการสุขภาพและคุณภาพบริการ',
 'ยาและการใช้ยาอย่างสมเหตุผล',
 'การดูแลประคับประคองและกัญชาทางการแพทย์',
 'รายงานสุขภาพอื่น ๆ'
];

const categoryGroup=new Map([
 ['ประชากรและสถิติชีพ',0],['แม่และเด็ก',1],['แม่ เด็ก และวัยรุ่น',1],['โภชนาการ',2],
 ['วัคซีนเด็ก',3],['ผู้สูงอายุ',4],['ทันตสุขภาพ',5],['โรคติดต่อ',6],['NCD',7],
 ['โรคไม่ติดต่อและมะเร็ง',7],['สุขภาพจิตและสารเสพติด',9],['สิ่งแวดล้อมและอาชีวอนามัย',10],
 ['บริการ',11],['บริการสุขภาพและคุณภาพบริการ',11],['ยาและการใช้ยาอย่างสมเหตุผล',12],
 ['การแพทย์ประคับประคองและกัญชา',13]
]);

function groupIndex({table,category}){
 if(/^s_epi(?:_complete|[235])$/.test(table))return 3;
 if(/^s_(?:kpi_)?dental/.test(table))return 5;
 if(/^s_(?:(?:ca_|breast_|cervix_|colon_)|.*_cancer)/.test(table)&&category!=='การแพทย์ประคับประคองและกัญชา')return 8;
 if(/^s_(?:kpi_bmi|kpi_height|height|kpi_food|nutrition_|obesity|thin|ferrous)/.test(table))return 2;
 return categoryGroup.get(category)??groups.length-1;
}

const thai=new Intl.Collator('th',{numeric:true});
const serviceOrder=new Map(['s_anc5insur','s_kpi_anc12','s_labor1014','s_labor1519','s_labor_sex_age','s_postnatal','s_child','s_kpi_childdev1','s_kpi_childdev2','s_kpi_childdev3','s_epi_complete','s_epi2','s_epi3','s_epi5','s_dm_screen_risk','s_ht_screen_risk','s_ht_screen_follow','s_dm_control','s_ht_control'].map((table,i)=>[table,i]));
const priority=table=>serviceOrder.get(table)??Number.MAX_SAFE_INTEGER;

export function groupHdcReports(reports){
 const buckets=groups.map(label=>({label,reports:[]}));
 for(const report of reports)buckets[groupIndex(report)].reports.push(report);
 return buckets.filter(bucket=>bucket.reports.length).map(bucket=>({
  label:bucket.label,
  reports:bucket.reports.sort((a,b)=>priority(a.table)-priority(b.table)||thai.compare(a.title??a.name,b.title??b.name)||a.table.localeCompare(b.table))
 }));
}

export function mergeHdcReports(catalog,kpis){
 const reports=new Map(catalog.map(report=>[report.table,{...report}]));
 for(const kpi of kpis){
  const report=reports.get(kpi.table);
  const fields=[kpi.numerator_field,kpi.denominator_field,kpi.quarter_numerator_prefix,kpi.quarter_denominator_prefix,...(kpi.summary_numerator_fields??[]),...(kpi.summary_denominator_fields??[])].filter(Boolean);
  const linked=report??{table:kpi.table,title:kpi.name,report_id:kpi.report_id,source_url:kpi.source_url};
  reports.set(kpi.table,{...linked,category:kpi.category,kpiFields:[...new Set([...(report?.kpiFields??[]),...fields])]});
 }
 return [...reports.values()];
}

function healthHash(route,{table,year,facility,period}={}){
 const params=new URLSearchParams();
 if(table)params.set('report',table);
 if(year)params.set('year',String(year));
 if(facility)params.set('facility',facility);
 if(period&&period!=='all')params.set('period',period);
 return '#'+route+(params.size?'?'+params:'');
}

export const reportHash=options=>healthHash('hdc-reports',options);
export const heatmapHash=options=>healthHash('heatmap',options);

export const areaHash=options=>healthHash('area',options);
export function areaFiscalYear(params,allowedYears){
 const requested=params.get('year');
 return allowedYears.includes(requested)?requested:'2570';
}
