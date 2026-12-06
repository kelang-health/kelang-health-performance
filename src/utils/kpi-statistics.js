import {min_denominator} from '../config/kpi-policy.js';

export function isRate(kpi) {
 return kpi.unit === '%' && (kpi.metric_kind == null || kpi.metric_kind === 'rate');
}

export function isSmallSample(record,kpi) {
 return isRate(kpi) && Number.isFinite(record?.denominator) &&
  record.denominator > 0 && record.denominator < min_denominator;
}

export function wilson95(numerator,denominator) {
 if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) ||
     denominator <= 0 || numerator < 0 || numerator > denominator) return null;
 const z=1.96;
 const p=numerator/denominator;
 const adjustment=z*z/denominator;
 const center=(p+adjustment/2)/(1+adjustment);
 const radius=z*Math.sqrt((p*(1-p)+adjustment/4)/denominator)/(1+adjustment);
 return [numerator===0?0:Math.max(0,center-radius),numerator===denominator?1:Math.min(1,center+radius)];
}

export function funnelLimits(proportion,denominator,z) {
 if (!Number.isFinite(proportion) || proportion<0 || proportion>1 || !(denominator>0)) return null;
 const distance=z*Math.sqrt(proportion*(1-proportion)/denominator);
 return [Math.max(0,proportion-distance),Math.min(1,proportion+distance)];
}

export function intervalCrossesTarget(interval,kpi) {
 if (!interval || kpi.target==null || kpi.direction==='INFORMATION') return false;
 const rate=kpi.rate??100;
 const thresholds=Array.isArray(kpi.target)?kpi.target:[kpi.target];
 return thresholds.some(value=>interval[0]*rate<=value && interval[1]*rate>=value);
}
