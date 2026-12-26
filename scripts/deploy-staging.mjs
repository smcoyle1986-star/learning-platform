// Guarded staging deployment. Production has a separate approval and release procedure.
import { execFileSync, spawnSync } from 'node:child_process';
const vercel=process.env.VERCEL_BIN || 'vercel';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const run=(cmd,args)=>{const r=spawnSync(cmd,args,{stdio:'inherit'});if(r.error)throw r.error;if(r.status!==0)throw Error(`${cmd} failed (${r.status})`);};
const api=path=>JSON.parse(execFileSync(vercel,['api',path,'--scope','classendo'],{encoding:'utf8'}));
if(git('status','--porcelain','--untracked-files=normal')) throw Error('Commit or preserve all work before deploying; working tree must be clean.');
const head=git('rev-parse','HEAD');
const deployment=api('/v13/deployments/classendo.com');
if(deployment.projectId!=='prj_P9vv4niGHhXGzSBQFLJVVTMDXx1M'||deployment.readyState!=='READY') throw Error('Cannot verify live production deployment.');
const source=deployment.meta?.sourceCommit || deployment.meta?.gitCommitSha;
if(!/^[0-9a-f]{40}$/.test(source||'')) throw Error('Live production source is not recorded in deployment metadata; reconcile before release.');
try {git('merge-base','--is-ancestor',source,head);} catch {throw Error('Refusing outdated source: HEAD does not descend from live production.');}
const project=api('/v9/projects/classendo-staging');
if(project.id!=='prj_5Vv8CgpKIGCphrna01UGtAgtdTiA') throw Error('Wrong staging project.');
const stagingVars=api('/v9/projects/classendo-staging/env?target=preview').envs || [];
for(const [key,value] of Object.entries({NEXT_PUBLIC_CLASSENDO_ENV:'staging',CLASSENDO_ENV:'staging',NEXT_PUBLIC_SUPABASE_URL:'https://abtlfkrxdxbhgkjgqxiu.supabase.co'})) {
 const matches=stagingVars.filter(item=>item.key===key && item.target?.includes('preview'));
 if(matches.length!==1 || matches[0].value!==value) throw Error(`Staging configuration missing or incorrect: ${key}`);
}
if(stagingVars.some(item=>['FLASHCARD_LEARNING_ENABLED','NEXT_PUBLIC_FLASHCARD_LEARNING_ENABLED'].includes(item.key) && item.target?.includes('preview') && item.value!=='false')) throw Error('Persistent learning must remain disabled.');
const vars=api('/v9/projects/learning-platform/env?target=production').envs || [];
const required={NEXT_PUBLIC_CLASSENDO_ENV:'production',NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED:'true',NEXT_PUBLIC_SUPABASE_URL:'https://tsccyjrniiamnwgrtvpw.supabase.co',CLASSENDO_ENV:'production',RESOURCE_LIBRARY_ENABLED:'true'};
for(const [key,value] of Object.entries(required)) {
 const matches=vars.filter(item=>item.key===key && item.target?.includes('production') && !item.gitBranch);
 if(matches.length!==1 || matches[0].value!==value) throw Error(`Production configuration missing or incorrect: ${key}`);
}
console.log(`Verified live source ${source} and staging candidate ${head}.`);
// Reuse the recorded release checks only for this reviewed application tree.
// Any application or dependency change requires the normal full checks.
if (process.argv.includes('--reuse-reviewed-evidence')) {
 const reviewed='1457d32fd5037cfa3f779ba739cf7608a4087b68';
 git('merge-base','--is-ancestor',reviewed,head);
 const changed=git('diff','--name-only',reviewed,head).split('\n').filter(Boolean);
 if(changed.some(path=>!path.startsWith('docs/') && !['scripts/deploy-production.mjs','scripts/deploy-staging.mjs'].includes(path))) throw Error('Application tree changed since reviewed checks; run normal release checks.');
 run('node',['--check','scripts/deploy-staging.mjs']);
 run('node',['--check','scripts/deploy-production.mjs']);
 console.log(`Reusing recorded release checks for unchanged application tree at ${reviewed}.`);
} else {
 run('npm',['run','test:release']);
 run('./node_modules/.bin/tsc',['--noEmit']);
 run('./node_modules/.bin/eslint',['app/free-resources/ResourceDownloadButton.tsx','app/free-resources/DownloadModal.tsx']);
}
if(git('status','--porcelain','--untracked-files=normal')) throw Error('Tests changed the worktree; refusing deployment.');
run(vercel,['deploy','--yes','--scope','classendo','--project','classendo-staging','--meta',`sourceCommit=${head}`,'--build-env','RESEND_API_KEY=','--build-env','RESEND_FROM_EMAIL=','--build-env','STAGING_VERIFICATION_EMAIL_RECIPIENT=','--env','RESEND_API_KEY=','--env','RESEND_FROM_EMAIL=','--env','STAGING_VERIFICATION_EMAIL_RECIPIENT=','--archive=tgz']);
