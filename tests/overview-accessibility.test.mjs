import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {icon,statusIcon} from '../src/utils/ui-icons.js';

const css=fs.readFileSync(new URL('../assets/app.css',import.meta.url),'utf8');
const palette=Object.fromEntries([...css.matchAll(/(:root|\.eye-mode)\s*\{([^{}]*--status-pass:[^{}]*)\}/g)].map(([,selector,body])=>[
 selector,Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map(([,name,value])=>[name,value]))
]));

function luminance(hex){
 const rgb=hex.slice(1).match(/../g).map(part=>parseInt(part,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
}

test('Overview secondary copy and semantic colors meet 4.5:1 in both themes',()=>{
 for(const [theme,surfaces] of Object.entries({':root':['#ffffff','#f3f6f6'],'.eye-mode':['#faf5e7','#eee9dc']})){
  const p=palette[theme];
  assert.ok(p,theme);
  const pairs=surfaces.map(surface=>[p.muted,surface]);
  for(const state of ['pass','near','low','muted']){
   const bg=p['status-'+state+'-bg'];
   pairs.push([p['status-'+state],bg],[p.muted,bg]);
  }
  for(const [foreground,background] of pairs){
   const a=luminance(foreground),b=luminance(background);
   assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,theme+' '+foreground+' '+background);
  }
 }
});

test('Shared icons use inline SVG, inherit color and stay out of accessible names',()=>{
 for(const name of ['menu','eye','refresh','clinic','users','wallet']){
  const svg=icon(name);
  assert.match(svg,/<svg .*stroke="currentColor".*aria-hidden="true".*focusable="false"/);
 }
 assert.equal(icon('toString'),'');
 assert.notEqual(statusIcon('near'),statusIcon('low'));
});
