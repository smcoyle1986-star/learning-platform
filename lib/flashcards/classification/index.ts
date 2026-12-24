import manifest from "./manifest.json";
import type { WordType } from "@/lib/flashcards/types";

export type ClassificationItem = { type: WordType; id: string; word: string };
export type ClassificationNode = { label: string; items: ClassificationItem[]; children: ClassificationNode[] };

/** Reviewed memberships refer to existing records; they never create vocabulary. */
export const classification = manifest.topics as ClassificationNode[];

const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const numbers = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "twenty-one", "twenty-two", "twenty-three", "twenty-four", "twenty-five", "twenty-six", "twenty-seven", "twenty-eight", "twenty-nine", "thirty", "thirty-one", "forty", "fifty", "sixty", "seventy", "eighty", "ninety", "one hundred", "one thousand"];

function teachingRank(label: string, word: string): number | null {
  const normalized = word.toLowerCase().trim().replace(/[_-]/g, " ");
  let list: string[] | null = null;
  if (label === "Parts of the day") list = ["morning", "noon", "midday", "afternoon", "evening", "night", "midnight"];
  if (label === "Talking about dates") list = ["yesterday", "tomorrow", "last week", "next week", "last month", "next month", "birthday", "christmas", "halloween", "month", "year"];
  if (label === "Days of the week") list = days;
  else if (label === "Months of the year") list = months;
  else if (label === "Numbers" || label.startsWith("Numbers ") || label === "Tens, hundreds & beyond") list = [...numbers.slice(0, -1), "one thousand", "ten thousand", "one hundred thousand", "one million"];
  if (list) { const index = list.findIndex((entry) => entry.replace(/-/g, " ") === normalized); return index < 0 ? null : index; }
  if (label === "Time") {
    const day = days.indexOf(normalized), month = months.indexOf(normalized);
    if (day >= 0) return day;
    if (month >= 0) return 20 + month;
    const part = ["morning", "noon", "midday", "afternoon", "evening", "night", "midnight"].indexOf(normalized);
    if (part >= 0) return 40 + part;
    const time = teachingRank("Telling the time", word);
    if (time !== null) return 100 + time;
  }
  if (label === "Telling the time") {
    const parts = normalized.match(/^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (o'clock|fifteen|thirty|forty-five)$/);
    if (parts) return numbers.indexOf(parts[1]) * 60 + ["o'clock", "fifteen", "thirty", "forty-five"].indexOf(parts[2]) * 15;
  }
  return null;
}

export function orderClassificationItems(label: string, items: ClassificationItem[]): ClassificationItem[] {
  return [...items].sort((a, b) => {
    const left = teachingRank(label, a.word);
    const right = teachingRank(label, b.word);
    if (left !== null || right !== null) return (left ?? Number.MAX_SAFE_INTEGER) - (right ?? Number.MAX_SAFE_INTEGER) || a.word.localeCompare(b.word);
    return a.word.localeCompare(b.word, undefined, { numeric: true, sensitivity: "base" });
  });
}
