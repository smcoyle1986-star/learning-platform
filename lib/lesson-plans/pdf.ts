import type { LessonRecord } from "../lessons/types";
import type { LessonPlanDraft } from "./types";
import { buildTeachingGuide } from "./teaching-guide";
import { lessonPrintImages } from "./pdf-images";
import { withPdfWorkspace } from "@/lib/pdf/workspace";
import { optimisePrintImages } from "@/lib/pdf/print-image";

export async function createLessonPlanPdfBuffer(lesson:LessonRecord,draft:LessonPlanDraft,userId?:string|null) {
  return withPdfWorkspace(async context=>{
    const images=await lessonPrintImages(lesson.cards,userId);
    const page=await context.newPage();
    await page.setViewportSize({width:794,height:1123});
    // Artwork is embedded after authorization. Chromium needs no network access.
    await page.route("**/*",route=>route.abort());
    await page.setContent(buildTeachingGuide(lesson,draft,images),{waitUntil:"load"});
    await page.emulateMedia({media:"print"});
    await optimisePrintImages(page);
    return page.pdf({
      format:"A4",preferCSSPageSize:true,printBackground:true,displayHeaderFooter:true,
      headerTemplate:"<span></span>",
      footerTemplate:'<div style="width:100%;margin:0 17mm;font:10px Arial;color:#4b6554;display:flex;justify-content:space-between"><a style="color:#205c42" href="https://classendo.com">classendo.com</a><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',
      margin:{top:"15mm",bottom:"20mm",left:"17mm",right:"17mm"},
    });
  });
}

export function buildLessonPlanPdfFileName(title:string) {
  const name=title.trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80) || "lesson-plan";
  return name+".pdf";
}
