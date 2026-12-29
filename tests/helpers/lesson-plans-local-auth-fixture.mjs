// Read-only synthetic HTTP fixture. Bind only to loopback. No external services.
import http from "node:http";
const accounts={
 "a@example.test":"11111111-1111-4111-8111-111111111111",
 "b@example.test":"22222222-2222-4222-8222-222222222222",
};
const enc=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const user=email=>({id:accounts[email],email,aud:"authenticated",role:"authenticated",app_metadata:{provider:"email"},user_metadata:{},created_at:"2026-01-01T00:00:00Z"});
const lessons=Object.values(accounts).map((id,i)=>({id:"synthetic-set-"+i,user_id:id,name:"Synthetic "+(i?"B":"A"),basic_active:true,is_public:false}));
const cards=lessons.flatMap((s,i)=>["apple","bread","rice"].map((word,j)=>({id:"card-"+i+"-"+j,lesson_set_id:s.id,front:word,back:"/fixture/"+word+".png",content_type:"noun",position:j})));
let refreshCount=0;
http.createServer(async(req,res)=>{
 res.setHeader("Access-Control-Allow-Origin","http://localhost:3198");
 res.setHeader("Access-Control-Allow-Headers","*");
 res.setHeader("Access-Control-Allow-Methods","GET,POST,OPTIONS");
 res.setHeader("Content-Type","application/json");
 const send=x=>res.end(JSON.stringify(x));
 if(req.method==="OPTIONS") return res.end();
 const url=new URL(req.url,"http://127.0.0.1:3199");
 let body="";for await(const chunk of req) body+=chunk;
 if(url.pathname==="/fixture/refresh-count") return send({count:refreshCount});
 if(url.pathname==="/auth/v1/token" && req.method==="POST") {
  const payload=JSON.parse(body);
  const email=url.searchParams.get("grant_type")==="refresh_token" ? payload.refresh_token?.replace(/^fixture:/,"") : payload.email;
  if(!accounts[email] || (url.searchParams.get("grant_type")!=="refresh_token" && payload.password!=="synthetic")) {res.statusCode=400;return send({error:"invalid fixture login"});}
  if(url.searchParams.get("grant_type")==="refresh_token") refreshCount++;
  const exp=Math.floor(Date.now()/1000)+3600;
  return send({access_token:enc({alg:"HS256",typ:"JWT"})+"."+enc({sub:accounts[email],role:"authenticated",exp})+".local",refresh_token:"fixture:"+email,token_type:"bearer",expires_in:3600,expires_at:exp,user:user(email)});
 }
 if(url.pathname==="/auth/v1/user") {
  let sub;try{sub=JSON.parse(Buffer.from((req.headers.authorization??"").split(".")[1],"base64url")).sub;}catch{}
  const email=Object.keys(accounts).find(e=>accounts[e]===sub);
  if(!email) {res.statusCode=401;return send({error:"invalid fixture token"});}
  return send(user(email));
 }
 if(url.pathname==="/auth/v1/logout" && req.method==="POST") return send({});
 if(url.pathname.startsWith("/rest/v1/rpc/") && req.method==="POST") {
  const rpc=url.pathname.split("/").at(-1);
  if(rpc==="get_classendo_verification_grace") return send({verified:true,serverNow:new Date().toISOString()});
  if(["reconcile_basic_lesson_set_access","classendo_sync_activation"].includes(rpc)) return send(null);
 }
 if(url.pathname.startsWith("/rest/v1/") && req.method==="GET") {
  const table=url.pathname.split("/").at(-1);
  if(["nouns","verbs","adjectives"].includes(table)) {
   const words=({nouns:["apple","banana","bread","rice","milk","egg","pen","pencil","eraser","ruler","desk","chair"],verbs:["wake up","eat breakfast","go to school","study","play","sleep"],adjectives:["big","small","hot","cold","happy","sad"]})[table];
   return send(words.map((lemma,i)=>({id:table+"-"+i,lemma,image_id:"/fixture/"+lemma+".png"})));
  }
  const owner=(url.searchParams.get("user_id")??"").replace(/^eq\./,"");
  if(table==="lesson_sets") return send(lessons.filter(s=>s.user_id===owner));
  if(table==="cards") {
   const ids=(url.searchParams.get("lesson_set_id")??"").replace(/^in\.\(|\)$/g,"").split(",");
   return send(cards.filter(c=>ids.includes(c.lesson_set_id)));
  }
  if(table==="user_subscriptions" && owner===accounts["b@example.test"]) return send([{user_id:owner,subscription_status:"active",subscription_tier:"premium"}]);
  if(["user_subscriptions","classendo_activation_milestones","classendo_activation_progress","admin_user_entitlements","admin_memberships","vocab_images","profiles"].includes(table)) return send([]);
 }
 console.log("Unsupported",req.method,url.pathname);res.statusCode=404;return send({error:"unsupported fixture request"});
}).listen(3199,"127.0.0.1");
