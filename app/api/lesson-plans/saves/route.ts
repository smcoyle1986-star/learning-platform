import { listPlans, mutatePlan } from "@/lib/lesson-plans/saves-handler";
export const runtime="nodejs";
export const GET=listPlans;
export async function POST(request:Request){return mutatePlan(request,"create");}
