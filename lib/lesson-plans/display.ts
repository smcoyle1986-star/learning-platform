import type { LessonPlanStage } from "./types";
import { activityRegistry } from "./activity-registry";

// Display names only. Catalogue identifiers and saved instructions remain unchanged.
const names:Record<string,string>={
 C01:"Listen and match pictures",C02:"Introduce words with pictures",C03:"Listen and find",C04:"Recall and check",
 C05:"Read and match pictures",C06:"Blend sounds and spell",C07:"Find the word stress",C08:"Respond with gestures",
 C09:"What changed?",C10:"Listen to the teacher",C11:"Talk about categories",C12:"Compare two examples",
 C13:"Ask and answer",C14:"Share missing information",C15:"Practise the sentence",C16:"Listen for details",
 C17:"Read and sort",C18:"Write from memory",C19:"Check learning",C20:"Explain your choice",C21:"Practise a dialogue",
 G01:"Reveal the picture",G02:"Recall after the reveal",G03:"Memory pairs",G04:"Memory review",
 G05:"Spin and respond",G06:"Spin and take turns",G07:"Choose a corner",G08:"Review with Four Corners",
 G09:"Connect Four turns",G10:"Review with Connect Four",G11:"KaBoom! recall",G12:"KaBoom! review",
 G13:"Recognise the word",G14:"Review by territory",G15:"Check the statement",
 W01:"Match pictures",W02:"Complete the recall grid",W03:"Write with guidance",W04:"Rebuild sentences",
 W05:"Answer questions",W06:"Read with support",W07:"Tic-tac-toe prompts",W08:"Recall crossword words",
 W09:"Write from pictures",W10:"Check reading answers",W11:"Bullseye speaking turns",W12:"Find Battleship coordinates",
 P01:"Sort pictures",P02:"Match words and pictures",P03:"Recall with desk cards",P04:"Find the missing information",
 P05:"Put steps in order",P06:"Label the board",P07:"Mime the card",P08:"Remember the cards",
 P09:"Practise dialogue cards",P10:"Listen and arrange",P11:"Describe and find",P12:"Complete sentence frames",
 P13:"Review stations",P14:"Make a personal choice",P15:"Complete an exit card"
};
export function activityDisplayName(stage:LessonPlanStage):string {
 if(stage.id==="setup" && stage.title==="Orient learners") return "Warm-up and introduction";
 const definition=stage.patternId ? activityRegistry.get(stage.patternId) : undefined;
 return definition && stage.title===definition.catalogue.name ? names[definition.id] ?? stage.title : stage.title;
}
