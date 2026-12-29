import "server-only";
import { NextResponse } from "next/server";
import { getRequestUser } from "@/lib/server/request-auth";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { getBillingAccessForUser } from "@/lib/billing/access";
import { validateSnapshot } from "./validate-snapshot";
import type { PlanSnapshot } from "./saved";

export class PlanApiError extends Error {
 constructor(public status:number,message:string){super(message);}
}
export const uuid=(s:unknown):s is string=>typeof s==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
export async function planUser(request:Request) {
 let user;
 try {user=await getRequestUser(request);} catch {throw new PlanApiError(401,"Please sign in.");}
 if(!user?.id) throw new PlanApiError(401,"Please sign in.");
 return user.id;
}
export function checkOrigin(request:Request) {
 if(request.headers.get("origin")!==new URL(request.url).origin) throw new PlanApiError(403,"Invalid request origin.");
}
export async function readBody(request:Request):Promise<Record<string,unknown>> {
 const limit=2097152;
 if(Number(request.headers.get("content-length")??0)>limit) throw new PlanApiError(413,"Request too large.");
 const reader=request.body?.getReader();
 if(!reader) throw new PlanApiError(400,"Missing request.");
 const chunks:Uint8Array[]=[];let size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;
  if(size>limit){await reader.cancel();throw new PlanApiError(413,"Request too large.");}chunks.push(value);}
 try {
  const parsed=JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if(!parsed || typeof parsed!=="object" || Array.isArray(parsed)) throw Error();
  return parsed;
 } catch {throw new PlanApiError(400,"Invalid request.");}
}
export async function requirePremium(owner:string) {
 const access=await getBillingAccessForUser(getSupabaseAdmin(),owner);
 if(!access.isPremium) throw new PlanApiError(403,"Premium is required to save changes permanently.");
}
function safeImage(image:string|null|undefined) {
 if(!image) return undefined;
 if(/^\/(resources|images|assets|flashcards)\/[a-z0-9_./% -]+$/i.test(image) && !image.includes("..")) return image;
 try {
  const url=new URL(image),base=process.env.NEXT_PUBLIC_SUPABASE_URL;
  if(base && url.origin===new URL(base).origin && url.pathname.startsWith("/storage/v1/object/public/") && !url.search) return url.href;
 } catch {}
 return undefined;
}
export async function checkedSnapshot(input:unknown,owner:string):Promise<PlanSnapshot> {
 if(!validateSnapshot(input)) throw new PlanApiError(400,"Invalid or unsupported lesson snapshot.");
 if(input.draft.pendingPreferences || input.draft.pendingLevel || input.draft.pendingLessonId || input.draft.savedPlan || input.draft.sourceSnapshot)
  throw new PlanApiError(400,"Only the applied lesson can be saved.");
 // Source IDs are opaque references. Image access is checked by the existing
 // creator image endpoint when resolving them; never store signed creator URLs.
 void owner;
 return {...input,lesson:{id:input.lesson.id,name:input.lesson.name,cards:input.lesson.cards.map(c=>({
  id:c.id,word:c.word,type:c.type,position:c.position,image:c.creator_image_id?undefined:safeImage(c.image),
  image_id:c.image_id,creator_image_id:c.creator_image_id,back:c.back
 }))}};
}
export function planError(error:unknown) {
 if(error instanceof PlanApiError) return NextResponse.json({error:error.message},{status:error.status});
 console.error("Lesson plan operation failed",error);
 return NextResponse.json({error:"Could not complete the lesson plan request."},{status:500});
}
export function dbError(error:{code?:string;message?:string}) {
 if(error.code==="42501") throw new PlanApiError(403,"Premium is required to save changes permanently.");
 if(error.code==="P0002") throw new PlanApiError(404,"Plan not found.");
 if(error.code==="40001" || error.code==="23505") throw new PlanApiError(409,"This plan changed. Reload it or save a copy.");
 if(error.code==="22023" || error.code==="23514") throw new PlanApiError(400,"Invalid plan.");
 throw new Error(error.message??"Database request failed.");
}
