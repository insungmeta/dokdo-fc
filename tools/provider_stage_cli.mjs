import {readFile,writeFile,mkdir,realpath} from 'node:fs/promises';
import {resolve,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {stageProvider} from './provider_stage.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
try{
  const [inputPath,outPath,baseline,candidate]=process.argv.slice(2);
  if(!inputPath||!outPath||Boolean(baseline)!==Boolean(candidate))throw Error('Usage: node tools/provider_stage_cli.mjs public-submission.json new-output-dir [baseline-hash candidate-hash]');
  const out=resolve(outPath);
  const parent=await realpath(dirname(out));
  if(parent===root||parent.startsWith(root+sep))throw Error('Stage only outside repository');
  const [d,h,s]=await Promise.all([readFile(resolve(root,'data/dashboard.json'),'utf8'),readFile(resolve(root,'data/history.json'),'utf8'),readFile(inputPath,'utf8')]);
  const staged=stageProvider(d,h,JSON.parse(s),baseline?{baseline,candidate}:{});
  await mkdir(out,{mode:0o700});
  await writeFile(resolve(out,'dashboard.json'),staged.dashboardOut,{flag:'wx'});
  await writeFile(resolve(out,'history.json'),staged.historyOut,{flag:'wx'});
  const manifest={baseline:staged.baseline,candidateDigest:staged.candidateDigest,changed:staged.changed,report:staged.report};
  await writeFile(resolve(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify(manifest,null,2));
}catch(e){console.error('Review staging rejected:',e.message);process.exitCode=1;}
