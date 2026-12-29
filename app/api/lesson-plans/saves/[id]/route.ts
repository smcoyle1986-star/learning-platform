import { getPlan, mutatePlan } from "@/lib/lesson-plans/saves-handler";
export const runtime="nodejs";
type Context={params:Promise<{id:string}>};
export async function GET(request:Request,{params}:Context){return getPlan(request,(await params).id);}
export async function PATCH(request:Request,{params}:Context){
 const id=(await params).id;
 // Separate rename from content updates without trusting an arbitrary RPC action.
 const action=new URL(request.url).searchParams.get("rename")==="1"?"rename":"update";
 return mutatePlan(request,action,id);
}
export async function DELETE(request:Request,{params}:Context){return mutatePlan(request,"delete",(await params).id);}
