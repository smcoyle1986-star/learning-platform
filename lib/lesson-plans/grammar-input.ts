import type { LessonCard } from "../lessons/types";
import type { LessonPlanPreferences } from "./types";

export type GrammarInput = {
  question: string;
  answer: string;
  modelCardId?: string;
  /** Teacher reviewed the displayed examples together. */
  reviewed?: boolean;
  decisions: Record<string, "include" | "exclude">;
  /** Teacher-entered complete examples, keyed by card ID. */
  examples?: Record<string, string>;
};

function occurrences(text: string, word: string) {
  if (!word.trim()) return [];
  const escaped=word.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const re=new RegExp("(?<![\\p{L}\\p{N}_])"+escaped+"(?![\\p{L}\\p{N}_])","gu");
  return [...text.matchAll(re)].map(m=>m.index!);
}
/** Convert only explicit classroom blanks. Every blank uses the same unchanged card word. */
function patternText(input:GrammarInput) {
  let blanks=0;
  const convert=(value:string)=>value.replace(/_{2,}|\.{3,}|…+|[ \t]{2,}(?=[?!.,;:]|$)/g,(match,offset:number)=>{
    if(/^\s+$/.test(match)) {
      if(offset===0 || /\s/.test(value[offset-1])) return match;
      blanks++;
      return " {word}";
    }
    blanks++;
    return "{word}";
  }).trim();
  const text=[convert(input.question),convert(input.answer)].filter(Boolean).join(" ");
  return {text,blanks};
}
export function grammarModelCards(input:GrammarInput,cards:LessonCard[]) {
  const pattern=patternText(input);
  if(pattern.blanks) return cards.filter(c=>c.word.trim());
  const text=[input.question.trim(),input.answer.trim()].filter(Boolean).join(" ");
  return cards.filter(c=>occurrences(text,c.word).length===1);
}
export function grammarPreview(input:GrammarInput,cards:LessonCard[]) {
  const pattern=patternText(input);
  if(pattern.blanks) {
    const model=cards.find(c=>input.decisions[c.id]!=="exclude") ?? cards[0];
    return {models:[] as LessonCard[],model,slot:model?pattern.text:undefined,
      examples:model?cards.map(card=>({card,text:input.examples?.[card.id] ?? pattern.text.replaceAll("{word}",()=>card.word)})):[]};
  }
  const models=grammarModelCards(input,cards);
  const model=models.find(c=>c.id===input.modelCardId) ?? (models.length===1?models[0]:undefined);
  const text=[input.question.trim(),input.answer.trim()].filter(Boolean).join(" ");
  if(!model) return {models,model:undefined,slot:undefined,examples:[] as {card:LessonCard;text:string}[]};
  const at=occurrences(text,model.word)[0];
  const slot=text.slice(0,at)+"{word}"+text.slice(at+model.word.length);
  return {models,model,slot,examples:cards.map(card=>({card,text:input.examples?.[card.id] ?? slot.replaceAll("{word}",()=>card.word)}))};
}

/** Old drafts explicitly recorded a decision for every card. */
export function grammarReviewed(input:GrammarInput,cards:LessonCard[]) {
  return input.reviewed ?? cards.every(c=>Boolean(input.decisions[c.id]));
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
  if((input.question+input.answer).includes("{word}")) throw new Error("Use a blank or ellipsis for the missing word.");
  const selected=cards.filter(c=>!p.selectedCardIds || p.selectedCardIds.includes(c.id));
  const preview=grammarPreview(input,selected);
  if(!preview.model) throw new Error("Use a vocabulary word exactly once in the question or answer, then choose the example card.");
  if(!grammarReviewed(input,selected)) throw new Error("Review the examples and confirm they are correct.");
  if(input.decisions[preview.model.id]==="exclude") throw new Error("Include the example card, or choose another example card.");
  const included=selected.filter(c=>input.decisions[c.id]!=="exclude");
  if(!included.length) throw new Error("Confirm at least one card for grammar practice.");
  if(included.some(c=>!preview.examples.find(e=>e.card.id===c.id)?.text.trim()))
    throw new Error("Enter a complete example for each included card.");
  const complete=preview.examples.find(e=>e.card.id===preview.model!.id)!.text;
  const reference=input.examples?.[preview.model.id] && input.question.trim()
    ? complete.slice(0,complete.indexOf("?")+1) || complete
    : patternText(input.question.trim() ? {...input,answer:""} : {...input,question:""}).text
      .replaceAll("{word}",()=>preview.model!.word);
  return {...p,targetLanguage:reference,
    confirmedExample:preview.examples.find(e=>e.card.id===preview.model!.id)!.text,
    substitutionModel:preview.slot,confirmedWords:included.map(c=>c.word)};
}
