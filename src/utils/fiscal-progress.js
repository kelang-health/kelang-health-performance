// HDC may return future months with a denominator but no result yet, which would read as 0%.
// Dates are Gregorian YYYYMMDD…; year is a Buddhist fiscal year starting in October.
export function startedMonths(date,year){
 const match=/^(\d{4})(\d{2})/.exec(String(date??''));
 if(!match)return 12;
 return Math.min(12,Math.max(0,(+match[1]-(year-544))*12+(+match[2]-10)+1));
}
export function thaiToday(now=new Date()){
 return new Date(now.getTime()+7*3600e3).toISOString().slice(0,10).replaceAll('-','');
}
// period: 'all', 'q1'–'q4' or a calendar month number.
export function periodStarted(period,date,year){
 const quarter=/^q([1-4])$/.exec(period);
 const index=quarter?(quarter[1]-1)*3:period==='all'?0:(+period+2)%12;
 return startedMonths(date,year)>index;
}
