import {readFile,writeFile,realpath} from 'node:fs/promises';
import {resolve,dirname,basename,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {prepareMatchDetails} from './provider_merge.mjs';
import {prepareAggregateReview} from './provider_aggregate.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
try {
  const [inputPath,outputPath]=process.argv.slice(2);
  if(!inputPath||!outputPath||process.argv.length!==4)throw Error('Usage: node tools/provider_review.mjs input.json new-candidate.json');
  const out=resolve(await realpath(dirname(resolve(outputPath))),basename(outputPath));
  if(!basename(out).endsWith('.json')||out===root||out.startsWith(resolve(root,'data')+sep))throw Error('Choose a new review JSON outside production data/');
  const read=async path=>JSON.parse(await readFile(path,'utf8'));
  const [archive,submitted]=await Promise.all([read(resolve(root,'data/dashboard.json')),read(resolve(inputPath))]);
  const {candidate,report}=submitted.kind==='aggregate-snapshots'?prepareAggregateReview(archive,submitted):prepareMatchDetails(archive,submitted);
  await writeFile(out,JSON.stringify(candidate,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log(JSON.stringify(report,null,2));
  console.log('Review candidate written; production dashboard and history unchanged.');
}catch(error){
  console.error('Rejected:',error.message);
  process.exitCode=1;
}
