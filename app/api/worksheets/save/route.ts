import { after, NextRequest, NextResponse } from "next/server";

import { assertCanCreateWorksheet, getBillingAccessForUser } from "@/lib/billing/access";
import { writeObservation } from "@/lib/activation/observation-write";
import { shouldRecordNewWorksheet } from "@/lib/activation/worksheet-observation";
import { saveWorksheet } from "@/lib/worksheets/repository";
import { getRequestUser } from "@/lib/server/request-auth";
import { getSupabaseAdmin } from "@/lib/server/supabase-admin";
import { requireVerifiedClassendoEmail } from "@/lib/auth/server-verification";
import type { LessonCard } from "@/lib/lessons/types";
import type { WorksheetDraft, WorksheetType } from "@/lib/worksheets/types";

export const runtime = "nodejs";

type SaveWorksheetRequest = {
  worksheetId?: string | null;
  name?: string;
  worksheetType?: string;
  isPublic?: boolean;
  cards?: unknown[];
  draft?: Record<string, unknown>;
  analyticsConsent?: boolean;
};

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return "Failed to save worksheet.";
}

export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user?.id) {
      return NextResponse.json({ error: "You must be signed in to save worksheets." }, { status: 401 });
    }

    const body = (await request.json()) as SaveWorksheetRequest;
    const supabase = getSupabaseAdmin();

    if (body.isPublic) {
      try {
        await requireVerifiedClassendoEmail(user.id, user);
      } catch {
        return NextResponse.json({ error: "Verify your email before publishing a worksheet." }, { status: 403 });
      }
    }

    if (!body.worksheetId) {
      await assertCanCreateWorksheet(supabase, user.id);
    }

    const savedWorksheet = await saveWorksheet(supabase, {
      worksheetId: body.worksheetId ?? null,
      userId: user.id,
      name: String(body.name ?? ""),
      worksheetType: String(body.worksheetType ?? "crossword") as WorksheetType,
      isPublic: Boolean(body.isPublic ?? false),
      cards: (Array.isArray(body.cards) ? body.cards : []) as LessonCard[],
      draft: (body.draft ?? {}) as WorksheetDraft,
    });

    const { error: activationError } = await supabase.rpc("classendo_sync_activation", { p_user_id: user.id });
    if (activationError) console.error("Activation progress update failed:", activationError);

    // Saving is durable; metadata intentionally excludes the worksheet name
    // and teacher-entered content.
    after(async () => {
      const { error } = await supabase.from("analytics_events").insert({ event_type:"worksheet_saved", user_id:user.id, item_key:savedWorksheet.id, item_label:"Worksheet", category:"worksheet" });
      if (error) console.error("Worksheet save analytics failed:", error.code);
    });
    if(shouldRecordNewWorksheet({worksheetId:body.worksheetId,consent:body.analyticsConsent,origin:request.headers.get("origin"),expectedOrigin:request.nextUrl.origin})) after(async()=>{
      try {
        const access=await getBillingAccessForUser(supabase,user.id);
        await writeObservation(()=>supabase.from("classendo_product_observations").insert({user_id:user.id,kind:"worksheet",resource_id:savedWorksheet.id,resource_key:savedWorksheet.worksheetType,access_at_event:access.accountPlan}));
      } catch { console.error("Worksheet observation failed"); }
    });

    return NextResponse.json(savedWorksheet);
  } catch (error: unknown) {
    console.error("Failed to save worksheet via API:", error);
    const message = getErrorMessage(error);
    return NextResponse.json(
      { error: message },
      { status: /upgrade to premium|free accounts can save/i.test(message) ? 403 : 500 }
    );
  }
}
