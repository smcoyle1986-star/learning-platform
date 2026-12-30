import test from "node:test";
import assert from "node:assert/strict";
import { buildTeachingGuide } from "./teaching-guide";
import { buildLessonPlanDraft } from "./generate";
import { DEFAULT_LESSON_PLAN_PREFERENCES as defaults } from "./types";

const lesson={id:"test",name:"Food",cards:[{id:"1",word:"ice cream",image:"/resources/a.png"},{id:"2",word:"bread",image:"/resources/b.png"},{id:"3",word:"rice",image:"/resources/c.png"},{id:"4",word:"apple",image:"/resources/d.png"}]};
const plan=()=>buildLessonPlanDraft(lesson,"beginner",0,{...defaults,durationMinutes:30});

test("prints applied edits safely and retains all teaching guidance",()=>{
 const draft=plan();
 draft.title="My <Food> lesson";
 draft.stages[0].teacherAction="Teacher's exact instruction\nSecond line <script>";
 draft.notes="Keep & check this note.";
 const html=buildTeachingGuide(lesson,draft);
 assert(html.includes("My &lt;Food&gt; lesson"));
 assert(html.includes("Teacher&#39;s exact instruction\nSecond line &lt;script&gt;"));
 assert(html.includes("Keep &amp; check this note."));
 assert(html.includes("Ice cream"));
 assert(html.includes("Word card"));
 assert(html.includes("https://classendo.com/flashcards/classroom"));
 assert(!html.includes("Classroom Mode"));
});

test("keeps long edits and does not regenerate saved content",()=>{
 const draft=plan();
 const long="A teacher's saved instruction. ".repeat(500);
 draft.stages[0].teacherAction=long;
 draft.savedPlan={id:"saved",revision:2,name:"Saved"};
 const html=buildTeachingGuide(lesson,draft);
 assert(html.includes(long.replaceAll("'","&#39;")));
 assert(html.includes("break-inside:avoid-page"));
});
