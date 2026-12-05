import {icon} from './utils/ui-icons.js?v=1.119';
const key='khp-display-v1';
let preferences={size:100,eye:false};
try{const saved=JSON.parse(localStorage.getItem(key));if([100,115,130,150,175,200].includes(saved?.size))preferences.size=saved.size;preferences.eye=saved?.eye===true;}catch{}
const controls=document.createElement('div');
controls.className='display-controls';
controls.innerHTML='<label for="font-size"><span class="display-label">ขนาดตัวอักษร</span><select id="font-size" aria-label="ขนาดตัวอักษร"><option value="100">100%</option><option value="115">115%</option><option value="130">130%</option><option value="150">150%</option><option value="175">175%</option><option value="200">200%</option></select></label><button id="eye-mode" aria-label="ถนอมสายตา" title="ถนอมสายตา" aria-pressed="false">ถนอมสายตา</button>';
document.querySelector('.header-actions').prepend(controls);
const size=controls.querySelector('select'),eye=controls.querySelector('button');
function apply(){document.documentElement.style.fontSize=`${14*preferences.size/100}px`;document.documentElement.style.setProperty('--reading-scale',preferences.size/100);document.documentElement.classList.toggle('eye-mode',preferences.eye);size.value=preferences.size;eye.setAttribute('aria-pressed',String(preferences.eye));eye.innerHTML=icon('eye')+'<span>'+(preferences.eye?'ถนอมสายตา: เปิด':'ถนอมสายตา')+'</span>';try{localStorage.setItem(key,JSON.stringify(preferences));}catch{}}
size.addEventListener('change',()=>{preferences.size=Number(size.value);apply();});
eye.addEventListener('click',()=>{preferences.eye=!preferences.eye;apply();});
for(const slot of document.querySelectorAll('[data-ui-icon]'))slot.innerHTML=icon(slot.dataset.uiIcon);
apply();
