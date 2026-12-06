import {escapeHtml as e} from '../utils/core.js';
import {funnelLimits,isRate,isSmallSample,wilson95} from '../utils/kpi-statistics.js';

export function kpiFunnel(rows,organization,kpi){
 if (!isRate(kpi) || !wilson95(organization.numerator,organization.denominator)) return '';
 const points=rows.filter(r=>r.eligible && wilson95(r.numerator,r.denominator));
 if (!points.length) return '';
 const max=Math.max(2,...points.map(r=>r.denominator));
 const p=organization.numerator/organization.denominator;
 const x=n=>70+n/max*600;
 const y=proportion=>255-proportion*230;
 const samples=Array.from({length:101},(_,i)=>1+(max-1)*i/100);
 const curves=[[1.96,'7 5'],[3.090232,'2 5']].map(([z,dash])=>[0,1].map(side=>
  `<polyline points="${samples.map(n=>[x(n),y(funnelLimits(p,n,z)[side])].join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-dasharray="${dash}"/>`
 ).join('')).join('');
 const dots=points.map(r=>`<circle cx="${x(r.denominator)}" cy="${y(r.numerator/r.denominator)}" r="5" stroke="currentColor" fill="${isSmallSample(r,kpi)?'var(--surface)':'currentColor'}"><title>${e(r.facility.short_name)}: ${(100*r.numerator/r.denominator).toFixed(1)}% (n=${r.denominator})</title></circle>`).join('');
 const ticks=[0,.25,.5,.75,1].map(v=>`<text x="63" y="${y(v)+4}" text-anchor="end" fill="currentColor">${100*v}%</text>`).join('');
 return `<div class="chart-scroll"><svg class="chart" viewBox="0 0 705 310" role="img" aria-label="Funnel plot ผลงานรายหน่วยเทียบค่าองค์กร">
 <path d="M70 25 V255 H670" stroke="currentColor" fill="none"/>${ticks}
 <path d="M70 ${y(p)} H670" stroke="currentColor"/>${curves}${dots}
 <text x="70" y="276" text-anchor="middle" fill="currentColor">0</text><text x="670" y="276" text-anchor="middle" fill="currentColor">${max}</text>
 <text x="370" y="300" text-anchor="middle" fill="currentColor">ตัวหาร (คน)</text></svg></div>
 <p class="subtle">ค่าองค์กร ${(p*100).toFixed(1)}% • เส้นทึบ = ค่าองค์กร • เส้นประ = 95% • เส้นจุด = 99.8% • จุดโปร่ง = ข้อมูลน้อย</p>`;
}
