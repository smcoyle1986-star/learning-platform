import type { LessonRecord } from "../lessons/types";
import type { LessonPlanDraft, LessonPlanStage, LessonToolRecommendation } from "./types";
import { DEFAULT_LESSON_PLAN_PREFERENCES } from "./types";
import { activityDisplayName } from "./display";
import { GAME_NAMES } from "../games/topics";
import { WORKSHEET_TYPES } from "../worksheets/types";
import { resourceGuidance } from "./resource-guidance";
import { lessonMaterials } from "./materials";

const escape = (value:unknown) => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
const label = (s:string) => s.replaceAll("-"," ").replace(/^./,c=>c.toUpperCase());
const paragraph = (s:string) => '<p>'+escape(s)+'</p>';
const section = (title:string,body:string) => body ? '<section><h2>'+escape(title)+'</h2>'+body+'</section>' : "";
const item = (title:string,value:string|undefined) => value ? '<div class="instruction"><b>'+escape(title)+'</b><span>'+escape(value)+'</span></div>' : "";

function resource(tool:LessonToolRecommendation) {
  if(tool.kind==="classroom") return {name:"Classroom",url:"https://classendo.com/flashcards/classroom"};
  if(tool.kind==="game" && Object.hasOwn(GAME_NAMES,tool.id))
    return {name:GAME_NAMES[tool.id],url:"https://classendo.com/games/"+encodeURIComponent(tool.id)};
  if(tool.kind==="worksheet") {
    const found=WORKSHEET_TYPES.find(t=>t.id===tool.id && t.available);
    if(found) return {name:found.label,url:"https://classendo.com/worksheets"};
  }
  return null;
}

function legacyStages(schedule:string):LessonPlanStage[] {
  return (schedule ?? "").split("\n").filter(Boolean).map((line,i)=>{
    const [head,...detail]=line.split(" — ");
    const [time,...title]=head.split(" · ");
    return {id:"legacy-"+i,time,title:title.join(" · ") || head,purpose:"",teacherAction:detail.join(" — "),studentAction:"",checkForUnderstanding:""};
  });
}

export function buildTeachingGuide(lesson:LessonRecord,draft:LessonPlanDraft,images:Map<string,string>=new Map()) {
  const p={...DEFAULT_LESSON_PLAN_PREFERENCES,...draft.preferences};
  const stages=draft.stages?.length ? draft.stages : legacyStages(draft.schedule);
  const title=draft.title || lesson.name+" Lesson Plan";
  const levels={beginner:"Beginner",middle:"Intermediate",high:"Advanced"};
  const metadata=[["Student age",label(p.ageGroup)],["English level",levels[draft.level]],["Lesson length",p.durationMinutes+" minutes"],
    ["Class",label(p.classFormat)],["Focus",label(p.skillFocus)],["Goal",p.targetLanguage!==undefined ? label(p.purpose)+" grammar" : p.skillFocus==="phonics" ? label(p.purpose)+" phonics" : label(p.purpose)+" vocabulary"]];
  const generated=new Set(lessonMaterials(lesson,p,stages).split("\n"));
  const language:string[]=[];
  const preparation:string[]=[];
  for(const line of (draft.materials ?? "").split("\n").filter(Boolean)) {
    if(generated.has(line) && /^(Language reference — |Complete model: |Confirmed slot model: |Approved examples: |Confirmed sound and spelling: )/.test(line)) {
      if(line.startsWith("Approved examples: ") && !p.grammarInput?.examples) language.push(line.slice("Approved examples: ".length));
      continue;
    }
    preparation.push(line);
  }
  const target:string[]=[];
  if(p.targetLanguage!==undefined && p.confirmedExample) {
    if(p.grammarInput) {
      target.push(item("Target question",p.grammarInput.question),item("Target answer or sentence",p.grammarInput.answer));
      if(p.grammarInput.examples) {
        for(const card of lesson.cards) if(p.grammarInput.decisions[card.id]!=="exclude" &&
          (!p.selectedCardIds || p.selectedCardIds.includes(card.id))) {
          const example=p.grammarInput.examples[card.id] ?? p.substitutionModel?.replaceAll("{word}",()=>card.word);
          if(example && !example.includes("{word}") && !language.includes(example)) language.push(example);
        }
      }
      if(!language.length && p.confirmedExample && !p.confirmedExample.includes("{word}")) language.push(p.confirmedExample);
      if(!p.grammarInput.examples && !language.includes(p.confirmedExample)) language.unshift(p.confirmedExample);
    } else language.push(p.confirmedExample);
  }
  if(p.skillFocus==="phonics" && p.phonicsSound) target.push(item("Sound and spelling",p.phonicsSound));
  const tools=new Map<string,NonNullable<ReturnType<typeof resource>>>();
  for(const tool of draft.recommendedTools ?? []) {
    const entry=resource(tool);
    if(entry) tools.set(entry.url+"|"+entry.name,entry);
  }
  const vocabulary=lesson.cards.length ? '<div class="vocabulary">'+lesson.cards.map(c=>{
    const word=String(c.word ?? "");
    const name=word.replaceAll("_"," ").replace(/^./u,x=>x.toUpperCase());
    return '<div class="card">'+(images.get(c.id)?'<img src="'+escape(images.get(c.id))+'" alt="">':'<div class="no-image">Word card</div>')+'<span>'+escape(name)+'</span></div>';
  }).join("")+'</div>' : "";
  const activities=stages.map((s,i)=>{
    const tool=s.tool && resource(s.tool);
    const guidance=s.tool && resourceGuidance(s.tool);
    const accessText=s.tool?.settings?.accessGuidance;
    const alternative=s.tool?.settings?.alternative;
    const roleLabels=new Set(["model","recognise","read","write","speak","listen","decode","segment","grammar","apply","assess","Orientation","Rest","Project"]);
    return '<article class="activity"><header><span class="number">'+String(i+1).padStart(2,"0")+'</span><h3>'+escape(activityDisplayName(s))+'</h3><time>'+escape(s.time)+'</time></header>'+
      (s.purpose && !roleLabels.has(s.purpose) ? paragraph(s.purpose) : "")+
      item("Teacher",s.teacherAction)+item("Students",s.studentAction)+item("Assessment",s.checkForUnderstanding)+
      item("Support",s.support)+item("Challenge",s.challenge)+
      (tool ? '<div class="instruction"><b>Resource</b><span><a href="'+escape(tool.url)+'">'+escape(tool.name)+'</a></span></div>' : "")+
      (guidance ? item("Access",typeof accessText==="string" ? accessText : guidance.requirement)+
       item("Alternative",typeof alternative==="string" ? alternative : guidance.alternative) : "")+'</article>';
  });
  const closing=section("Assessment",draft.assessment?paragraph(draft.assessment):"")+
    section("Teacher notes",draft.notes?paragraph(draft.notes):"");
  const keepClosing=Boolean(closing && (draft.assessment?.length ?? 0)+(draft.notes?.length ?? 0)<800 &&
    (stages.at(-1)?.teacherAction?.length ?? 0)+(stages.at(-1)?.studentAction?.length ?? 0)<1400);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { size:A4 portrait; margin:15mm 17mm 20mm; }
    * { box-sizing:border-box; }
    body { margin:0; color:#23382d; font:11pt/1.42 Arial,Helvetica,sans-serif; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    .brand { color:#1d4ed8; font-size:20pt; font-weight:800; letter-spacing:-.055em; text-decoration:none; }
    .masthead { border-bottom:1px solid #a7bfae; padding-bottom:2mm; margin-bottom:4mm; }
    h1,h2,h3,p { margin:0; } h1 { font-size:24pt; line-height:1.15; color:#193c2b; margin-bottom:3mm; overflow-wrap:anywhere; }
    h2 { font-size:15pt; line-height:1.25; color:#20563e; background:#e8f2e8; padding:1.6mm 2.5mm; border-radius:1mm; margin-bottom:2.4mm; break-after:avoid; }
    h3 { font-size:12pt; line-height:1.3; color:#193b2d; break-after:avoid; }
    h1,h3 { white-space:pre-wrap; }
    section { margin-top:4mm; } p { margin-bottom:1.8mm; white-space:pre-wrap; overflow-wrap:anywhere; }
    .meta { display:grid; grid-template-columns:repeat(3,1fr); gap:2mm 4mm; border-block:1px solid #a6bdaf; padding:2.5mm 0; }
    .meta small,.meta strong { display:block; } .meta small { font-size:9pt; color:#4a6055; } .meta strong { font-size:10.5pt; }
    .vocabulary { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:2mm; }
    .card { border:1px solid #d4e0d7; border-radius:2mm; text-align:center; padding:1.5mm; break-inside:avoid; overflow-wrap:anywhere; font-size:10pt; }
    .card img,.no-image { width:100%; height:17mm; object-fit:contain; display:block; margin-bottom:1mm; }
    .no-image { color:#5c6d61; font-size:8pt; display:flex; align-items:center; justify-content:center; background:#f3f7f2; }
    .checklist { padding:0; list-style:none; margin:0; } .checklist li { padding-left:5mm; position:relative; margin-bottom:1mm; white-space:pre-wrap; overflow-wrap:anywhere; }
    .checklist li:before { content:"□"; position:absolute; left:0; color:#316448; }
    .activity { break-inside:avoid-page; border-top:1px solid #bfd0c3; padding:2.5mm 0; margin-bottom:1mm; }
    .closing,.resource-list { break-inside:avoid-page; }
    .activity header { display:flex; align-items:baseline; gap:2.5mm; margin-bottom:1.5mm; break-after:avoid; }
    .activity h3 { flex:1; overflow-wrap:anywhere; } .number { font-size:10pt; font-weight:700; color:#317251; }
    time { font-size:9.5pt; color:#426452; white-space:nowrap; }
    .instruction { display:grid; grid-template-columns:25mm minmax(0,1fr); gap:2mm; margin-bottom:1.2mm; white-space:pre-wrap; overflow-wrap:anywhere; }
    .instruction b { color:#315943; font-size:10pt; }
    a { color:#205c42; text-decoration:underline; }
    .resources { margin:0; padding-left:5mm; } .resources li { margin-bottom:1mm; }
    </style></head><body>
    <div class="masthead"><a class="brand" href="https://classendo.com">Classendo</a></div>
    <h1>${escape(title)}</h1>
    <div class="meta">${metadata.map(([k,v])=>'<div><small>'+escape(k)+'</small><strong>'+escape(v)+'</strong></div>').join("")}</div>
    ${section("Learning objective",paragraph(draft.objective))}
    ${section("Vocabulary",vocabulary)}
    ${section("Target language",target.join("")+language.map(paragraph).join(""))}
    ${section("Preparation",preparation.length?'<ul class="checklist">'+preparation.map(s=>'<li>'+escape(s)+'</li>').join("")+'</ul>':"")}
    ${section("Classendo resources",tools.size?'<div class="resource-list"><ul class="resources">'+[...tools.values()].map(t=>'<li><a href="'+escape(t.url)+'">'+escape(t.name)+'</a></li>').join("")+'</ul>'+paragraph("Resource access depends on your Classendo account.")+'</div>':"")}
    ${section("Lesson timeline",activities.slice(0,keepClosing?-1:undefined).join(""))}
    ${keepClosing?'<div class="closing">'+(activities.at(-1) ?? "")+closing+'</div>':closing}
    ${draft.legacyNarrative ? section("Previous lesson notes",Object.entries(draft.legacyNarrative).map(([key,value])=>item(label(key),value)).join("")) : ""}
    </body></html>`;
}
