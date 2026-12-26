const {build}=require(process.cwd()+'/node_modules/esbuild');
const assert=require('node:assert/strict');
(async()=>{
 const modules={
  'next/server': 'export const NextResponse={json:(body,init)=>Response.json(body,init)};',
  '@/lib/lessons/repository':'export const normalizeLesson=x=>x;',
  '@/lib/server/request-auth': 'export async function getRequestUser(req){const token=req.headers.get("authorization"); return token==="Bearer qa-a"?{id:"qa-a"}:token==="Bearer qa-b"?{id:"qa-b"}:null;}',
  '@/lib/server/supabase-admin': `export function getSupabaseAdmin(){return {from(table){if(table!=="lesson_sets")throw Error("unexpected table");return {update(values){const filters={};return {eq(key,value){filters[key]=value;return this;},select(){return this;},async maybeSingle(){const row=globalThis.qaRows.find(r=>Object.entries(filters).every(([k,v])=>r[k]===v));if(row)Object.assign(row,values);return {data:row||null,error:null};}};}};}};}`
 };
 const result=await build({entryPoints:['app/api/lessons/[lessonId]/library-state/route.ts'],bundle:true,platform:'node',format:'cjs',write:false,plugins:[{name:'isolated-dependencies',setup(b){b.onResolve({filter:/^(next\/server|@\/lib\/(lessons\/repository|server\/request-auth|server\/supabase-admin))$/},a=>({path:a.path,namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},a=>({contents:modules[a.path],loader:'js'}));}}]});
 const m={exports:{}};new Function('module','exports',result.outputFiles[0].text)(m,m.exports);
 globalThis.qaRows=[{id:'lesson-a',user_id:'qa-a',is_favorite:false}];
 const call=(token,body)=>m.exports.PATCH(new Request('http://localhost/api/lessons/lesson-a/library-state',{method:'PATCH',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)}),{params:Promise.resolve({lessonId:'lesson-a'})});
 assert.equal((await call(null,{isFavorite:true})).status,401);
 assert.equal((await call('qa-b',{isFavorite:true})).status,404);
 assert.equal(globalThis.qaRows[0].is_favorite,false);
 assert.equal((await call('qa-a',{isFavorite:true})).status,200);
 assert.equal(globalThis.qaRows[0].is_favorite,true);
 assert.equal((await call('qa-a',{})).status,400);
 console.log('PASS: actual lesson library-state handler denies unauthenticated and cross-owner mutation; owner control succeeds (isolated mocked dependencies).');
})().catch(e=>{console.error(e);process.exitCode=1});
