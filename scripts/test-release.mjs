// Isolated release regression run: no real credentials, database writes, or customer accounts.
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
const port = '3191';
const base = `http://localhost:${port}`;
const env = {...process.env, NEXT_PUBLIC_CLASSENDO_ENV:'staging', CLASSENDO_ENV:'staging', NEXT_PUBLIC_SUPABASE_URL:'https://abtlfkrxdxbhgkjgqxiu.supabase.co', NEXT_PUBLIC_GOOGLE_CLIENT_ID:'464582480889-test.apps.googleusercontent.com', NEXT_PUBLIC_APP_URL:'http://localhost:3000', NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED:'true', RESOURCE_LIBRARY_ENABLED:'true'};
for (const role of ['anon','service_role']) {
  const payload = Buffer.from(JSON.stringify({ref:'abtlfkrxdxbhgkjgqxiu',role})).toString('base64url');
  env[role==='anon'?'NEXT_PUBLIC_SUPABASE_ANON_KEY':'SUPABASE_SERVICE_ROLE_KEY'] = `e30.${payload}.fake`;
}
for (const key of Object.keys(env)) {
  if (/^(STRIPE_|NEXT_PUBLIC_STRIPE_|OPENAI_|REPLICATE_|RESEND_|GOOGLE_ADS_|NEXT_PUBLIC_GOOGLE_ADS_)/.test(key) || /^(HTTP_PROXY|HTTPS_PROXY|ALL_PROXY|http_proxy|https_proxy|all_proxy|NODE_EXTRA_CA_CERTS|NODE_TLS_REJECT_UNAUTHORIZED)$/.test(key)) delete env[key];
}
const run = (command,args,options={}) => new Promise((resolve,reject)=>{
  const child=spawn(command,args,{stdio:'inherit',...options});
  child.on('error',reject); child.on('exit',code=>code===0?resolve():reject(new Error(`${command} exited ${code}`)));
});
await run(process.execPath,['--test','tests/production-release-safeguard.test.mjs']);
await run(process.execPath,['tests/production-build-guard.mjs']);
await run('./node_modules/.bin/tsx',['--test','lib/free-resources/resource-catalogue/library-feature.test.ts','lib/free-resources/resource-catalogue/release-policy.test.ts']);
const server=spawn('./node_modules/.bin/next',['dev','-p',port],{env,stdio:'inherit'});
try {
  let ready=false;
  for(let i=0;i<60;i++) { if(server.exitCode!==null) throw new Error('Test server exited'); try {const r=await fetch(base+'/api/ping'); if(r.ok){ready=true;break;}} catch {} await delay(1000); }
  if(!ready) throw new Error('Test server did not start');
  const premium=await fetch(base+'/api/resource-downloads/L1-11/complete/docx',{method:'POST'});
  assert.equal(premium.status,401); assert.equal((await premium.json()).code,'sign_in_required');
  const crossOrigin=await fetch(base+'/api/resource-downloads/L1-01/complete/pdf',{method:'POST',headers:{origin:'https://invalid.example'}});
  assert.equal(crossOrigin.status,403);
  await run(process.execPath,['tests/resource-release-browser.mjs'],{env:{...env,TEST_BASE_URL:base}});
} finally {server.kill('SIGTERM');}
