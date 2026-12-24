import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const base='http://127.0.0.1:3391', users=['00000000-0000-4000-8000-000000000111','00000000-0000-4000-8000-000000000222'];
let server,dir;
const token=id=>`${Buffer.from('{}').toString('base64url')}.${Buffer.from(JSON.stringify({sub:id})).toString('base64url')}.fixture`;
async function request(path,id,method='GET',body){const r=await fetch(base+path,{method,headers:{authorization:`Bearer ${token(id)}`,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,data:await r.json()};}
before(async()=>{dir=await mkdtemp(join(tmpdir(),'classendo-fixture-test-'));server=spawn(process.execPath,['tests/fixtures/flashcards-fixture-server.mjs'],{env:{...process.env,FIXTURE_PORT:'3391',FIXTURE_STATE_FILE:join(dir,'state.json')},stdio:'ignore'});for(let i=0;i<80;i++){try{await fetch(base+'/auth/v1/user');return}catch{await new Promise(r=>setTimeout(r,50))}}throw Error('Local fixture did not start');});
after(async()=>{server?.kill();await rm(dir,{recursive:true,force:true});});
test('fixture saves, lists and enforces ownership and visibility for lessons and worksheets',async()=>{
 const [free,premium]=users;
 const secret=(await request('/mock-api/lessons/save',free,'POST',{userId:free,name:'Private test',isPublic:false,cards:[{id:'one',word:'cat'}]})).data;
 const published=(await request('/mock-api/lessons/save',free,'POST',{userId:free,name:'Public test',isPublic:true,cards:[]})).data;
 assert.equal((await request('/mock-api/dashboard/lessons',free)).data.total,2);
 assert.equal((await request('/mock-api/dashboard/lessons',premium)).data.total,0);
 assert.equal((await request(`/mock-api/dashboard/lessons/${secret.id}`,premium)).status,404);
 const community=(await request('/rest/v1/lesson_sets?select=*',premium)).data;
 assert.deepEqual(community.map(x=>x.id),[published.id]);
 assert.equal((await request(`/mock-api/lessons/${secret.id}/library-state`,free,'PATCH',{isFavorite:true})).status,200);
 assert.equal((await request('/mock-api/dashboard/lessons?filter=favorites',free)).data.total,1);
 const worksheet=(await request('/mock-api/worksheets/save',premium,'POST',{userId:premium,name:'Worksheet test',worksheetType:'matching',isPublic:false,cards:[],draft:{type:'matching'}})).data;
 assert.equal((await request('/mock-api/dashboard/worksheets',premium)).data.total,1);
 assert.equal((await request(`/mock-api/dashboard/worksheets/${worksheet.id}`,free)).status,404);
 assert.equal((await request('/mock-api/worksheets/save',free,'POST',{worksheetId:worksheet.id,userId:free,name:'Cannot overwrite'})).status,403);
});
