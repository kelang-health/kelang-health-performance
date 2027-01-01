import {monitorGroup} from './monitor-summary.mjs';
import {populationReportTable,populationSnapshot} from '../src/utils/population-comparison.js';
import {mentalCategory} from '../src/utils/mental-privacy.js';
import fs from 'node:fs';
import path from 'node:path';
const base=path.resolve(new URL('../',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
const out=path.join(base,'dist');fs.mkdirSync(out,{recursive:true});
// Explicit allowlist: never package backups, credentials, database SQL or tools.
for(const file of ['index.html','404.html','.nojekyll'])if(fs.existsSync(path.join(base,file)))fs.copyFileSync(path.join(base,file),path.join(out,file));
for(const dir of ['assets','src'])fs.cpSync(path.join(base,dir),path.join(out,dir),{recursive:true});
fs.mkdirSync(path.join(out,'data'),{recursive:true});
for(const file of ['hdc-snapshot.json','hdc-reports.json','hdc-ncd-history.json','mmr1.json','cancer.json','ncd-cycle.json','disease.json'])if(fs.existsSync(path.join(base,'data',file)))fs.copyFileSync(path.join(base,'data',file),path.join(out,'data',file));
const readJson=file=>JSON.parse(fs.readFileSync(path.join(base,file),'utf8'));
const populationReport=readJson('src/config/hdc-reports.json').find(report=>report.table===populationReportTable);
const reports=readJson('data/hdc-reports.json').datasets;
// The site is public: stop rather than package mental-health counts that were not masked.
for(const {table,category} of readJson('src/config/hdc-reports.json'))if(category===mentalCategory)for(const [key,data] of Object.entries(reports))if(key.startsWith(table+'|')&&!data.masked)throw new Error('Unmasked mental-health counts in '+key);
const health={
  version:1,
  snapshot:monitorGroup(readJson('data/hdc-snapshot.json').datasets),
  reports:monitorGroup(reports)
};
fs.writeFileSync(path.join(out,'data','hdc-health.json'),JSON.stringify(health));
const population=populationSnapshot(reports,populationReport.report_id);
fs.writeFileSync(path.join(out,'data','hdc-population.json'),JSON.stringify(population));
const paths=[];const walk=p=>fs.readdirSync(p,{withFileTypes:true}).forEach(f=>f.isDirectory()?walk(path.join(p,f.name)):paths.push(path.join(p,f.name)));walk(out);
for(const file of paths){const body=fs.readFileSync(file,'utf8');if(/sb_secret_|"role"\s*:\s*"service_role"|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY/.test(body))throw new Error('Forbidden secret detected in public build');}
console.log(`Built ${paths.length} public files in dist/`);
