import type { LessonToolRecommendation } from "./types";

export type LaunchAccess = {
  signedIn: boolean;
  premium: boolean;
  game: (id:string)=>boolean;
  worksheet: (id:string)=>boolean;
};

/** Planning a resource never authorises its launch. Use current membership checks. */
export function resourceGuidance(tool:LessonToolRecommendation, access?:LaunchAccess) {
  if(tool.kind!=="game" && tool.kind!=="worksheet") return undefined;
  const allowed=Boolean(access?.signedIn && (tool.kind==="game" ? access.game(tool.id) : access.worksheet(tool.id)));
  const requirement=allowed ? "Available with your account." : !access?.signedIn
    ? "A free account is needed to launch with your cards. Premium may be required."
    : "Premium required for this resource.";
  const alternative=tool.kind==="game"
    ? "Teacher-led alternative: Open the selected flashcards in Classroom. Take turns showing a card, asking for the word and checking the answer."
    : "Teacher-led alternative: Show the selected flashcards in Classroom. Ask learners to say or write their answers on paper, then check together.";
  return {allowed,requirement,alternative};
}
