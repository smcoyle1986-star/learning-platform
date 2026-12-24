import http from 'node:http';
import { Readable } from 'node:stream';
import fs from 'node:fs';
const host='127.0.0.1', port=Number(process.env.FIXTURE_PORT||3301), origin=`http://${host}:${port}`;
const ids={free:'00000000-0000-4000-8000-000000000111',premium:'00000000-0000-4000-8000-000000000222'};
const defs={
 nouns:[['apple',['food & drinks','classroom'],'🍎'],['banana',['food & drinks'],'🍌'],['bread',['food & drinks'],'🍞'],['rice',['food & drinks'],'🍚'],['milk',['food & drinks'],'🥛'],['egg',['food & drinks'],'🥚'],['dog',['animals'],'🐕'],['cat',['animals'],'🐈'],['rabbit',['animals'],'🐇'],['bird',['animals'],'🐦'],['fish',['animals'],'🐟'],['elephant',['animals'],'🐘'],['school bus',['transportation','classroom'],'🚌'],['car',['transportation'],'🚗'],['train',['transportation'],'🚂'],['bike',['transportation'],'🚲'],['pen',['classroom'],'🖊'],['pencil',['classroom'],'✏️'],['eraser',['classroom'],'◻'],['ruler',['classroom'],'📏'],['desk',['classroom'],'🪑'],['chair',['classroom'],'🪑']],
 verbs:[['jump',['action','play & hobbies'],'↟'],['run',['movement','action'],'🏃'],['brush your teeth',['daily life'],'🪥'],['wake up',['daily life'],'⏰'],['eat breakfast',['daily life'],'🥣'],['go to school',['daily life'],'🎒'],['study',['thinking'],'📖'],['play',['play & hobbies'],'⚽'],['sleep',['daily life'],'💤']],
 adjectives:[['happy',['feelings','personality'],'🙂'],['sad',['feelings'],'🙁'],['big',['size'],'⬆'],['small',['size'],'⬇'],['hot',['condition'],'☀'],['cold',['condition'],'❄']],
 phonics:[['cat',['short vowels'],'🐈'],['bat',['short vowels'],'🦇']],
 prepositions:[['under',['place'],'↓'],['over',['place'],'↑'],['into',['movement'],'→']]
};
const types={nouns:'noun',verbs:'verb',adjectives:'adjective',phonics:'phonics',prepositions:'preposition'};
const rows=Object.fromEntries(Object.entries(defs).map(([table,items])=>[table,items.map(([lemma,themes,icon],i)=>({id:`${table}-${i}`,lemma,themes,theme:themes[0],image_id:`${origin}/storage/v1/object/public/vocab-images/${table}/${i}.svg`,countability:'count',comparative:lemma==='big'?'bigger':null,superlative:lemma==='big'?'biggest':null,fixture_icon:icon}))]));
const variants=Object.entries(rows).flatMap(([table,items])=>items.flatMap((r,i)=>[{noun_id:table==='nouns'?r.id:null,lemma:r.lemma,category:types[table],image_path:r.image_id,is_default:true,is_premium:false},...(table==='nouns'&&i===0?[{noun_id:r.id,lemma:r.lemma,category:'noun',image_path:`${origin}/storage/v1/object/public/vocab-images/nouns/0-alt.svg`,is_default:false,is_premium:false},{noun_id:r.id,lemma:r.lemma,category:'noun',image_path:`${origin}/storage/v1/object/public/vocab-images/nouns/0-premium.svg`,is_default:false,is_premium:true}]:[])]));
const uploads=new Map(),cards=new Map(),lessons=new Map(),worksheets=new Map();let sequence=1;
const stateFile=process.env.FIXTURE_STATE_FILE;
if(stateFile && fs.existsSync(stateFile)){const state=JSON.parse(fs.readFileSync(stateFile,'utf8'));for(const l of state.lessons??[])lessons.set(l.id,l);for(const w of state.worksheets??[])worksheets.set(w.id,w);for(const u of state.uploads??[])uploads.set(u.id,{...u,bytes:Buffer.from(u.bytes,'base64')});for(const c of state.cards??[])cards.set(c.id,c);sequence=Math.max(1,...[...lessons.keys(),...worksheets.keys(),...uploads.keys(),...cards.keys()].map(x=>Number(x.slice(-12))+1));}
function persist(){if(stateFile)fs.writeFileSync(stateFile,JSON.stringify({lessons:[...lessons.values()],worksheets:[...worksheets.values()],uploads:[...uploads.values()].map(u=>({...u,bytes:u.bytes.toString('base64')})),cards:[...cards.values()]}),{mode:0o600});}
function ownedPage(items,url,kind){const search=(url.searchParams.get('search')||'').toLowerCase(),filter=url.searchParams.get('filter')||'all';const active=items.filter(x=>!x.archived_at),counts={all:active.length,favorites:active.filter(x=>x.is_favorite).length,public:active.filter(x=>x.is_public).length,private:active.filter(x=>!x.is_public).length,locked:0,archive:items.length-active.length};const selected=items.filter(x=>(filter==='archive'?!!x.archived_at:!x.archived_at)&&(!search||x.name.toLowerCase().includes(search))&&(filter!=='favorites'||x.is_favorite)&&(filter!=='public'||x.is_public)&&(filter!=='private'||!x.is_public));const page=Number(url.searchParams.get('page'))||1,pageSize=Number(url.searchParams.get('pageSize'))||12;return {items:selected.slice((page-1)*pageSize,page*pageSize).map(x=>kind==='lesson'?{...x,user_id:x.owner,isPublic:x.is_public,cardCount:x.cards?.length??0,cards:[]}: {...x,cardCount:x.cards?.length??0,cards:[],draft:{}}),total:selected.length,counts,page,pageSize};}
function nextId(){return `00000000-0000-4000-8000-${String(sequence++).padStart(12,'0')}`;}
function owner(req){try{const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');const sub=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString()).sub;return Object.values(ids).includes(sub)?sub:null}catch{return null}}
function user(id){return {id,aud:'authenticated',role:'authenticated',email:`${id===ids.premium?'premium':'free'}@fixture.invalid`,email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{provider:'email'},user_metadata:{username:'Fixture Teacher'},created_at:'2026-01-01T00:00:00Z'}}
function access(id){let premium=id===ids.premium;return {userId:id,isAuthenticated:!!id,isPremium:premium,accountPlan:!id?'guest':premium?'premium':'basic',premiumAccessSource:premium?'stripe':null,administratorRole:null,isAdministrator:false,complimentaryPremiumAccess:null,featuredGameId:'image-reveal',featuredWorksheetType:'matching',dashboardSaveLimit:premium?null:6,subscription:null,welcomeTrial:{active:false,startedAt:null,endsAt:null,used:false,daysRemaining:0,expiredNoticeRequired:false}}}
function send(res,status,value,headers={}){res.writeHead(status,{'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PUT,PATCH,DELETE,OPTIONS','access-control-allow-headers':'*','cache-control':'no-store','content-type':'application/json; charset=utf-8',...headers});res.end(Buffer.isBuffer(value)?value:typeof value==='string'?value:JSON.stringify(value))}
async function json(req){let chunks=[];for await(const chunk of req)chunks.push(chunk);try{return JSON.parse(Buffer.concat(chunks).toString())}catch{return {}}}
function imageDto(upload){return {id:upload.id,originalFilename:upload.name,mimeType:upload.mime,sizeBytes:upload.bytes.length,width:null,height:null,status:'ready',createdAt:upload.createdAt,updatedAt:upload.createdAt,imageUrl:`${origin}/fixture-uploads/${upload.id}`}}
function cardDto(c){return {id:c.id,creatorImageId:c.imageId,front:c.front,cardType:c.type,createdAt:c.createdAt,updatedAt:c.createdAt,image:imageDto(uploads.get(c.imageId))}}
function filterRows(list,url){let result=list;const or=url.searchParams.get('or')||'';const q=or.match(/lemma\.ilike\.%([^%]*)%/i)?.[1]?.toLowerCase();const theme=(url.searchParams.get('themes')||'').match(/\{(.*)\}/)?.[1];const inLemma=(url.searchParams.get('lemma')||'').match(/^in\.\((.*)\)$/)?.[1];if(q)result=result.filter(r=>r.lemma.toLowerCase().includes(q)||r.themes?.some(t=>t.toLowerCase()===q)||(r.comparative||'').includes(q)||(r.superlative||'').includes(q));else if(theme)result=result.filter(r=>r.themes?.includes(theme));if(inLemma){const words=inLemma.split(',').map(x=>x.replace(/^"|"$/g,'').toLowerCase());result=result.filter(r=>words.includes(r.lemma.toLowerCase()))}return result}
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,origin),path=url.pathname,id=owner(req);if(req.method==='OPTIONS')return send(res,204,'');
 if(path==='/auth/v1/user')return id?send(res,200,user(id)):send(res,401,{error:'No fixture session'});
 if(path.startsWith('/auth/v1/'))return send(res,401,{error:'Fixture sign-in is controlled by the mode switch.'});
 if(path.startsWith('/fixture-uploads/')){const item=uploads.get(path.split('/').pop());if(!item)return send(res,404,{error:'Image not found'});return send(res,200,item.bytes,{'content-type':item.mime});}
 if(path.startsWith('/storage/v1/object/public/vocab-images/')){
  const m=path.match(/\/(nouns|verbs|adjectives|phonics|prepositions)\/(\d+)(-premium|-alt)?\.svg$/);if(!m)return send(res,404,{error:'No fixture image'});
  const row=rows[m[1]]?.[Number(m[2])];if(!row)return send(res,404,{error:'No fixture image'});
  const icon=row.fixture_icon, word=row.lemma.replace(/[<>&]/g,''),bg=m[3]==='-premium'?'#f5e5c7':'#e5f4e7';
  return send(res,200,`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480"><rect width="480" height="480" rx="28" fill="${bg}"/><text x="240" y="235" text-anchor="middle" font-size="140">${icon}</text><text x="240" y="325" text-anchor="middle" font-family="sans-serif" font-size="29" fill="#355b40">${word}</text><text x="240" y="450" text-anchor="middle" font-family="sans-serif" font-size="15" fill="#6d8774">SYNTHETIC FIXTURE</text></svg>`,{'content-type':'image/svg+xml; charset=utf-8'});
 }
 if(path.startsWith('/rest/v1/')){
  const table=path.split('/').pop();let data=[];
  if(rows[table])data=filterRows(rows[table],url);
  if(table==='vocab_images'){
   const category=(url.searchParams.get('category')||'').replace(/^eq\./,'');data=variants.filter(v=>!category||v.category===category);
   const n=url.searchParams.get('noun_id');if(n==='is.null')data=data.filter(v=>v.noun_id===null);else if(n?.startsWith('in.')){const wanted=n.slice(4,-1).split(',').map(x=>x.replace(/^"|"$/g,''));data=data.filter(v=>wanted.includes(v.noun_id))}
   const lem=url.searchParams.get('lemma');if(lem?.startsWith('in.')){const wanted=lem.slice(4,-1).split(',').map(x=>x.replace(/^"|"$/g,''));data=data.filter(v=>wanted.includes(v.lemma))}
  }
  if(table==='profiles')data=id?[{id,username:'Fixture Teacher',display_name:'Fixture Teacher',country_region:'Local',user_type:'teacher'}]:[];
  if(table==='lesson_sets'){data=[...lessons.values()].filter(l=>l.owner===id||l.is_public);const filter=url.searchParams.get('id');if(filter){const wanted=filter.replace(/^eq\./,'').replace(/^in\.\(/,'').replace(/\)$/,'');data=data.filter(l=>l.id===wanted)}data=data.map(({cards:unused,...l})=>({...l,user_id:l.owner}));}
  if(table==='worksheets'){data=[...worksheets.values()].filter(w=>w.user_id===id||w.is_public);const filter=url.searchParams.get('id');if(filter)data=data.filter(w=>w.id===filter.replace(/^eq\./,''));}
  if(table==='cards'){data=[...lessons.values()].filter(l=>l.owner===id||l.is_public).flatMap(l=>l.cards.map((c,i)=>({id:`${l.id}-${i}`,lesson_set_id:l.id,front:c.word,back:c.image,creator_image_id:c.creator_image_id,content_type:c.type,position:i})));}
  const single=(req.headers.accept||'').includes('vnd.pgrst.object');return send(res,200,single?(data[0]??null):data,{'content-range':`0-${Math.max(0,data.length-1)}/${data.length}`});
 }
 if(path.startsWith('/mock-api/')){
  const api=path.slice('/mock-api'.length),method=req.method;
  if(api==='/dashboard/lessons'&&method==='GET')return id?send(res,200,ownedPage([...lessons.values()].filter(l=>l.owner===id),url,'lesson')):send(res,401,{error:'Sign in required'});
  if(api==='/dashboard/worksheets'&&method==='GET')return id?send(res,200,ownedPage([...worksheets.values()].filter(w=>w.user_id===id),url,'worksheet')):send(res,401,{error:'Sign in required'});
  if(api.startsWith('/dashboard/lessons/')&&method==='GET'){const l=lessons.get(api.split('/').pop());return l?.owner===id?send(res,200,{...l,user_id:id,isPublic:l.is_public}):send(res,404,{error:'Not found'});}
  if(api.startsWith('/dashboard/worksheets/')&&method==='GET'){const w=worksheets.get(api.split('/').pop());return w?.user_id===id?send(res,200,w):send(res,404,{error:'Not found'});}
  if(api==='/worksheets/save'&&method==='POST'){const b=await json(req);if(!id||id!==b.userId)return send(res,403,{error:'Sign in required'});let w=b.worksheetId?worksheets.get(b.worksheetId):null;if(b.worksheetId&&w?.user_id!==id)return send(res,403,{error:'Worksheet belongs to another account'});w={id:w?.id||nextId(),user_id:id,name:b.name,worksheet_type:b.worksheetType,is_public:!!b.isPublic,cards:b.cards||[],draft:b.draft||{}};worksheets.set(w.id,w);persist();return send(res,200,w);}
  if(/^\/(lessons|worksheets)\/[^/]+\/library-state$/.test(api)&&method==='PATCH'){const parts=api.split('/'),set=parts[1]==='lessons'?lessons:worksheets,x=set.get(parts[2]);if(!id||!x||(x.owner||x.user_id)!==id)return send(res,404,{error:'Not found'});const b=await json(req);if(typeof b.isFavorite==='boolean')x.is_favorite=b.isFavorite;if(typeof b.archived==='boolean')x.archived_at=b.archived?new Date().toISOString():null;persist();return send(res,200,parts[1]==='lessons'?{...x,user_id:id,isPublic:x.is_public}:x);}
  if(api==='/billing/access')return send(res,200,access(id));
  if(api==='/auth/verification/status')return send(res,200,{verified:true,isVerified:true});
  if(api==='/games/popularity')return send(res,200,{weekly:[],allTime:[]});
  if(api==='/creator/images/batch'&&method==='POST'){if(!id)return send(res,401,{error:'Sign in required'});const b=await json(req),result={};for(const imageId of b.ids||[]){const item=uploads.get(imageId);if(item?.owner===id)result[imageId]=imageDto(item)}return send(res,200,{images:result});}
  if(api==='/creator/images'&&method==='GET')return id?send(res,200,{images:[...uploads.values()].filter(x=>x.owner===id).map(imageDto)}):send(res,401,{error:'Sign in required'});
  if(api==='/creator/images'&&method==='POST'){
   if(id!==ids.premium)return send(res,403,{error:'Premium is required in this fixture.'});
   const r=new Request(origin+api,{method:'POST',headers:req.headers,body:Readable.toWeb(req),duplex:'half'}), form=await r.formData(), file=form.get('file');if(!file||typeof file==='string')return send(res,400,{error:'Choose an image.'});
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)return send(res,400,{error:'Choose a JPEG, PNG or WebP up to 10 MB.'});
   const item={id:nextId(),owner:id,name:file.name,mime:file.type,bytes:Buffer.from(await file.arrayBuffer()),createdAt:new Date().toISOString()};uploads.set(item.id,item);persist();return send(res,200,{image:imageDto(item)});
  }
  if(api.startsWith('/creator/images/')&&method==='GET'){const item=uploads.get(api.split('/').pop());return item?.owner===id?send(res,200,{image:imageDto(item)}):send(res,404,{error:'Image not found'});}
  if(api==='/creator/cards'&&method==='GET')return id?send(res,200,{cards:[...cards.values()].filter(c=>c.owner===id).map(cardDto)}):send(res,401,{error:'Sign in required'});
  if(api==='/creator/cards'&&method==='POST'){const body=await json(req),image=uploads.get(body.creatorImageId);if(id!==ids.premium||image?.owner!==id)return send(res,403,{error:'Premium and image ownership required.'});if(!body.front?.trim())return send(res,400,{error:'Enter card text.'});const card={id:nextId(),owner:id,imageId:image.id,front:body.front.trim(),type:body.cardType||'noun',createdAt:new Date().toISOString()};cards.set(card.id,card);persist();return send(res,200,{card:cardDto(card)});}
  if(api==='/lessons/save'&&method==='POST'){const body=await json(req);if(!id||body.userId!==id)return send(res,403,{error:'Sign in to save.'});let l=body.lessonId?lessons.get(body.lessonId):null;if(body.lessonId&&(!l||l.owner!==id))return send(res,403,{error:'Lesson belongs to another account.'});l={id:l?.id||nextId(),owner:id,name:body.name,cards:body.cards||[],is_public:!!body.isPublic};lessons.set(l.id,l);persist();return send(res,200,l)}
  if(api==='/lessons'&&method==='GET')return send(res,200,[...lessons.values()].filter(l=>l.owner===id));
  if(api==='/lessons/ownership')return send(res,200,{alreadyOwned:false});
  if(api==='/activation')return send(res,200,{ok:true});
  if(api==='/analytics/events'||api.startsWith('/analytics/'))return send(res,200,{ok:true});
  return send(res,404,{error:'This action is not provided by the local fixture.'});
 }
 return send(res,404,{error:'Not found'});
 }catch(e){console.error('Fixture request error',e.message);return send(res,500,{error:'Local fixture error'});}});
server.listen(port,host,()=>console.log(`Synthetic fixture service running at ${origin}`));
