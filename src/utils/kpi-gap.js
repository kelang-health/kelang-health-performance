const unavailable = reason => ({amount:null, reason});

function threshold(target, denominator, rate, roundUp) {
 const [digits, exponent='0'] = String(target).toLowerCase().split('e');
 const [whole, fraction=''] = digits.split('.');
 const scale = fraction.length - Number(exponent);
 const top = BigInt(whole + fraction) * BigInt(denominator) * 10n ** BigInt(Math.max(0, -scale));
 const bottom = BigInt(rate) * 10n ** BigInt(Math.max(0, scale));
 return Number((top + (roundUp ? bottom - 1n : 0n)) / bottom);
}

export function gapToTarget(record, kpi) {
 if ((kpi.metric_kind && kpi.metric_kind!=='rate') || kpi.unit !== '%' || kpi.direction === 'INFORMATION') return unavailable('information');
 if (kpi.target == null) return unavailable('no-target');
 const {numerator, denominator} = record;
 if (denominator === 0) return unavailable('zero-denominator');
 if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) ||
     denominator < 0 || numerator < 0 || numerator > denominator) return unavailable('missing');
 const rate = kpi.rate ?? 100;
 const bounds = kpi.direction === 'RANGE' ? kpi.target : [kpi.target, kpi.target];
 if (!Array.isArray(bounds) || bounds.length !== 2 || !Number.isSafeInteger(rate) || rate <= 0 ||
     !bounds.every(v => Number.isFinite(v) && v >= 0 && v <= rate) || bounds[0] > bounds[1]) return unavailable('no-target');
 const lower = kpi.strictMinimum ? threshold(bounds[0], denominator, rate, false)+1 : threshold(bounds[0], denominator, rate, true);
 const upper = threshold(bounds[1], denominator, rate, false);
 if ((kpi.direction === 'HIGHER_BETTER' || kpi.direction === 'RANGE') && numerator < lower)
  return {amount:lower-numerator, reason:'shortfall'};
 if ((kpi.direction === 'LOWER_BETTER' || kpi.direction === 'RANGE') && numerator > upper)
  return {amount:numerator-upper, reason:'excess'};
 return {amount:0, reason:'met'};
}

export function prioritizeGaps(kpis, aggregate, include = () => true) {
 return kpis.map(kpi => {
  const result = aggregate(kpi);
  return {kpi, result, gap:gapToTarget(result,kpi)};
 }).filter(({kpi,result,gap}) => !result.partial && gap.amount > 0 && include(result,kpi))
   .sort((a,b) => b.gap.amount-a.gap.amount);
}
