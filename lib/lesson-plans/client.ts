import { supabase } from "@/lib/supabase/client";

export class PlanRequestError extends Error {
 constructor(public status:number,message:string){super(message);}
}
export async function planRequest<T>(path:string,method="GET",body?:unknown):Promise<T> {
 const {data:{session}}=await supabase.auth.getSession();
 const response=await fetch("/api/lesson-plans/"+path,{
  method,cache:"no-store",headers:{"Content-Type":"application/json",...(session?{Authorization:"Bearer "+session.access_token}:{})},
  ...(body!==undefined?{body:JSON.stringify(body)}:{})
 });
 const result=await response.json().catch(()=>null);
 if(!response.ok) throw new PlanRequestError(response.status,result?.error??"Could not complete the request.");
 return result as T;
}
