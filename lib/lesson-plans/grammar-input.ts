import type { LessonCard } from "../lessons/types";
import type { LessonPlanPreferences } from "./types";

export type GrammarInput = {
  question: string;
  answer: string;
  modelCardId?: string;
  decisions: Record<string, "include" | "exclude">;
};

function occurrences(text: string, word: string) {
  if (!word.trim()) return [];
  const escaped=word.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const re=new RegExp("(?<![\\p{L}\\p{N}_])"+escaped+"(?![\\p{L}\\p{N}_])","gu");
  return [...text.matchAll(re)].map(m=>m.index!);
}
export function grammarModelCards(input:GrammarInput,cards:LessonCard[]) {
  const text=[input.question.trim(),input.answer.trim()].filter(Boolean).join(" ");
  return cards.filter(c=>occurrences(text,c.word).length===1);
}
export function grammarPreview(input:GrammarInput,cards:LessonCard[]) {
  const models=grammarModelCards(input,cards);
  const model=models.find(c=>c.id===input.modelCardId) ?? (models.length===1?models[0]:undefined);
  const text=[input.question.trim(),input.answer.trim()].filter(Boolean).join(" ");
  if(!model) return {models,model:undefined,slot:undefined,examples:[] as {card:LessonCard;text:string}[]};
  const at=occurrences(text,model.word)[0];
  const slot=text.slice(0,at)+"{word}"+text.slice(at+model.word.length);
  return {models,model,slot,examples:cards.map(card=>({card,text:slot.replace("{word}",()=>card.word)}))};
}

/** Existing drafts keep their original engine contract until a teacher edits the new fields. */
export function readGrammarInput(p:LessonPlanPreferences):GrammarInput {
  if(p.grammarInput) return p.grammarInput;
  const example=p.confirmedExample??"";
  const end=example.indexOf("?");
  return {question:end>=0?example.slice(0,end+1).trim():"",answer:end>=0?example.slice(end+1).trim():example,decisions:{}};
}

export function prepareGrammarPreferences(p:LessonPlanPreferences,cards:LessonCard[]):LessonPlanPreferences {
  if(!p.grammarInput || p.targetLanguage===undefined || p.skillFocus==="phonics") return p;
  const input=p.grammarInput;
  if(!input.answer.trim()) throw new Error("Enter a target answer or sentence in Grammar & phonics.");
  const selected=cards.filter(c=>!p.selectedCardIds || p.selectedCardIds.includes(c.id));
  const preview=grammarPreview(input,selected);
  if(!preview.model) throw new Error("Use a vocabulary word exactly once in the question or answer, then choose the example card.");
  if(selected.some(c=>!input.decisions[c.id])) throw new Error("For each card, confirm its sentence or choose Leave out.");
  if(input.decisions[preview.model.id]!=="include") throw new Error("Include the example card, or choose another example card.");
  const included=selected.filter(c=>input.decisions[c.id]==="include");
  if(!included.length) throw new Error("Confirm at least one card for grammar practice.");
  return {...p,targetLanguage:input.question.trim()||input.answer.trim(),
    confirmedExample:[input.question.trim(),input.answer.trim()].filter(Boolean).join(" "),
    substitutionModel:preview.slot,confirmedWords:included.map(c=>c.word)};
}
