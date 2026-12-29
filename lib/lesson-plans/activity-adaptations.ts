import type { LessonLevel } from "./types";

// These prompts extend the original procedure at the point of response.
export const responseDemands:Record<string,readonly [string,string,string]> = {
 C01:["Offer two pictures after saying the word.","Say the word before learners search independently.","Hide the labels and ask learners to identify the picture without a second cue."],
 C02:["Echo the teacher's pronunciation once.","Listen to the repeated word, then say it without the model.","Compare two spoken attempts and correct unclear pronunciation if needed."],
 C03:["Use clearly different spoken alternatives.","Pause before revealing the label; ask which alternative matched.","Ask learners to explain which sound distinguished the alternatives."],
 C04:["Offer the first sound after a pause.","Wait for recall before offering a cue.","Ask learners to recall and explain the word without a cue."],
 C05:["Offer two possible meanings orally.","Ask for the meaning before revealing the picture.","Ask learners to explain the meaning in their own words before checking."],
 C06:["Blend the first word together.","Point to each spelling while learners blend independently.","Ask learners to segment and blend a new ordering without a model."],
 C07:["Tap the stressed syllable together.","Have learners tap the stress before hearing the model again.","Ask learners to compare stress in two words and explain the difference."],
 C08:["Model a seated gesture first.","Let learners choose a gesture before revealing the label.","Ask learners to lead the gesture and justify the match."],
 C09:["Begin with two cards and name them together.","Change the order without naming the cards again.","Ask learners to identify the change and describe the original order."],
 C10:["Demonstrate one signal before the first turn.","Wait for every signal before revealing.","Ask learners to give the next cue and explain a false match."],
 C11:["Offer the supplied categories and model one placement.","Ask learners to place each card before checking the category.","Ask learners to justify a borderline placement using the supplied categories."],
 C12:["Offer the supplied comparison as a model.","Ask for a contrast before showing the model.","Ask learners to defend the contrast using both cards."],
 C13:["Keep the question visible and model an answer.","Ask the question without modelling the answer on the next turn.","Have learners ask the question and check whether the reply answers it."],
 C14:["Offer the supplied clue frame before the private turn.","Let the speaker give a clue before offering help.","Ask for two distinguishing clues and a clarification if needed."],
 C15:["Keep the complete confirmed model visible.","Rehearse one approved substitution, then hide the model.","Remove the model and check an independent approved substitution."],
 C16:["Read the two supplied statements slowly.","Read both once, then ask for the matching detail.","Ask learners to identify the detail that rules out the other statement."],
 C17:["Display the supplied categories and model one placement.","Ask learners to read and record the category independently.","Ask learners to justify a placement from the written word and check its meaning."],
 C18:["Give the first letter after the first attempt.","Hide the label until learners finish writing.","Ask learners to compare their spelling after independently writing and correcting it."],
 C19:["Offer a pointing response where it demonstrates the objective.","Collect the first response before giving a cue.","Collect an unaided response and ask for evidence where the objective requires it."],
 C20:["Read the two supplied descriptions aloud.","Ask learners to choose before hearing the descriptions again.","Ask learners to cite the detail that rules out the other description."],
 C21:["Model the full exchange before the first turn.","Keep the question visible but remove the answer model.","Have learners exchange roles and ask for clarification when meaning is unclear."],
};
export function responseDemand(id:string,level:LessonLevel):string {
 const index=level==="beginner" ? 0 : level==="middle" ? 1 : 2;
 return responseDemands[id]?.[index] ?? "";
}
