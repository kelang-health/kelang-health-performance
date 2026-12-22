import fs from 'node:fs';
const fixture=fs.readFileSync('scripts/check-parent.mjs','utf8').split('const bases=')[0];
const test=fs.readFileSync('review/assertions.txt','utf8');
const path='review/.isolated-'+process.pid+'.mjs';
fs.writeFileSync(path,fixture+test,{flag:'wx'});
try{await import('./.isolated-'+process.pid+'.mjs')}finally{fs.unlinkSync(path)}
