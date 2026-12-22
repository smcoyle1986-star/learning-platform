import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const env={...process.env, VERCEL_ENV:'production',NEXT_PUBLIC_CLASSENDO_ENV:'production',NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED:'true',NEXT_PUBLIC_SUPABASE_URL:'https://tsccyjrniiamnwgrtvpw.supabase.co',CLASSENDO_ENV:'production',RESOURCE_LIBRARY_ENABLED:'true'};
const run=e=>spawnSync(process.execPath,['scripts/check-critical-features.mjs'],{env:e,encoding:'utf8'});
assert.equal(run(env).status,0,'valid production settings should pass');
for (const key of ['NEXT_PUBLIC_CLASSENDO_ENV','NEXT_PUBLIC_RESOURCE_LIBRARY_ENABLED','NEXT_PUBLIC_SUPABASE_URL','CLASSENDO_ENV','RESOURCE_LIBRARY_ENABLED']) {
 const result=run({...env,[key]:''}); assert.notEqual(result.status,0,`${key} must block the production build`); assert.match(result.stderr,new RegExp(key));
}
assert.equal(run({...env,VERCEL_ENV:'preview',RESOURCE_LIBRARY_ENABLED:''}).status,0,'preview must not use the production gate');
console.log('PASS production build configuration guard');
