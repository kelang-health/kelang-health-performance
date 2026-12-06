export const crossDiseaseTotal={metric_kind:'count_non_unique'};

export function metricUnit(kpi){
 if(kpi.metric_kind==='count_events')return 'ครั้ง';
 if(kpi.metric_kind==='count_non_unique')return 'รายการโรค';
 return kpi.unit;
}

export function metricNote(kpi){
 if(kpi.metric_kind==='count_non_unique')return 'ผลรวมหลายโรคอาจนับคนเดิมมากกว่าหนึ่งครั้ง';
 if(kpi.metric_kind==='count_events' && kpi.summary_numerator_fields)
  return 'ยอดสะสมรวมจำนวนครั้งที่พบผลตามนิยามในหลายไตรมาส คนเดิมอาจถูกประเมินหลายครั้ง';
 if(kpi.metric_kind==='count_events')return 'จำนวนครั้งที่ใช้บริการ';
 return '';
}
