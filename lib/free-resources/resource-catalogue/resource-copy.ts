import type { CatalogueResource } from "./index";
import { readingCopy } from "./reading-copy";
import { spellingIntroductions } from "./spelling-copy";

const guidedTopics = [
  "Start a writing course by asking students to write about themselves. The topic gives you a quick feel for what students can already express in English.",
  "Writing about family gives students something familiar to describe. Let them choose real or imagined people so nobody has to share personal details.",
  "A daily routine gives students a natural order for their ideas. A quick spoken run-through can help them decide what to include.",
  "Use school as a familiar setting for writing. Discuss details students could include before they choose what they want their reader to know.",
  "The prompt gives students a reason to describe a friend and think about what makes the friendship matter. Imagined examples work well too.",
  "A favourite food gives students something concrete to write about. Talk through a couple of examples before asking them to explain their own choice.",
  "Use hobbies to get students writing about something they choose to do. Start with a brief conversation if they need help finding a topic.",
  "Give students a weekend to write about, real or imagined. A short list of possible events helps them settle on what to describe.",
  "This topic lets students describe a place they know well. They can invent a home if they would rather keep their own private.",
  "A bedroom is a manageable setting for descriptive writing. Encourage students to notice what makes the room worth describing before they begin.",
  "Give students a reason to talk about a sport they like or would like to try. A choice of sports lets everyone take part.",
  "An outing to the park gives students a place and a set of events to write about. An imagined visit can work just as well as a real one.",
  "Invite students to write about a book they know. Talk about the difference between saying what happens and telling a reader why they liked it.",
  "Use a familiar film to help students decide which details are worth sharing. Comparing two spoken examples can prepare them for the writing.",
  "Going shopping provides a familiar situation to describe. A few examples of different shopping trips can help students choose one to write about.",
  "A restaurant visit gives students a setting they can picture. They can write about a real meal or make one up.",
  "Use the morning routine prompt to help students think in a clear sequence. Have them say what happens first before they put ideas on paper.",
  "After-school activities give students room to write about their own interests. Let them talk through an ordinary day before they begin.",
  "Ask students to handle a broad topic by choosing a few clear ideas about staying healthy. Examples from daily life give them a place to start.",
  "Writing about favourite clothes connects familiar vocabulary with personal choice. A short class discussion can give students examples to build on.",
  "A sunny day gives students a clear setting for ideas. Encourage them to choose what they did, saw or noticed rather than cover the whole day.",
  "Read the prompts together and let students picture a rainy day before writing. Imagined experiences are fine if they help students get started.",
  "Invite students to choose a season and explain what draws them to it. This works well after a short discussion about what changes through the year.",
  "A celebration gives students something specific to describe. Make space for familiar, unfamiliar or invented occasions.",
  "Use birthdays as a prompt for writing about an occasion students can picture. They can write about a real celebration or invent one.",
  "This holiday topic gives students practice choosing memorable details. An imagined holiday lets everyone take part, regardless of their travel experiences.",
  "Ask students to picture a particular place rather than write generally about travelling. A local place is enough to make the description specific.",
  "A favourite animal gives students a clear subject and room to explain their choice. Talk through some examples if the class needs more vocabulary.",
  "The topic gives students a reason to write about how people can look after the planet. Start with concrete actions they can picture.",
  "Give students an ordinary example of someone helping before they choose their own. Focusing on one act makes the writing easier to organise.",
  "Help students choose one happy moment and decide what made it memorable. They can invent the moment if they prefer.",
  "This prompt gives students a way to write about feeling sad without needing to share something personal. Offer the option of an imagined situation.",
  "Ask students to focus on one problem and how someone dealt with it. A short spoken example helps establish what changed and why.",
  "This topic invites students to think about trying something unfamiliar. Let them choose an experience they can explain clearly, whether it is real or imagined.",
  "Give students time to choose one thing they learned and talk about how they learned it. The discussion helps keep the writing focused.",
  "Students choose an achievement that means something to them. Encourage them to describe what they did before explaining why they are proud of it.",
  "Use the prompt to help students explain why they admire someone. Suggest thinking of a specific example that shows the person’s qualities.",
  "Give students a chance to write about a job they would like to do. Discuss what the work involves so their ideas can go beyond naming a job.",
  "This topic asks students to look ahead. Help them choose goals they can explain clearly instead of trying to write down every possibility.",
  "Students choose something they would like to change. A brief discussion of possible changes helps them decide which idea they can explain best.",
  "Invite students to choose a single memory and give a reader enough detail to picture it. An invented memory is fine for students who prefer it.",
  "Use the final pack to look back over the year. Students can pick the experiences or lessons that stood out instead of writing a month-by-month account.",
];

const guidedPractice = [
  [
    "Picture cues and sentence frames give early writers a place to start. Students finish a few simple sentences, draw what they wrote about and revisit the writing on the feedback sheet.",
    "Students still have pictures and sentence frames to help them, with an invitation to try an extra sentence on their own. Use the second sheet to talk through one improvement before they write again.",
  ],
  [
    "Use the word bank and sentence starters to help students build a short piece. They can draw a favourite part before using the feedback sheet to revise.",
    "Students finish three starters and write two or three sentences of their own. The word bank and drawing still offer support as they work more independently.",
  ],
  [
    "The first sheet gives students questions to plan their ideas. They turn the answers into complete sentences on the second sheet and have a separate page for feedback and rewriting.",
    "Let confident writers begin independently and keep the planning questions available for anyone who needs them. The final sheet gives students room to make changes after feedback.",
  ],
  [
    "Students note ideas in planning boxes and develop them into connected sentences. Use the feedback page to discuss whether the ideas are in an order the reader can follow.",
    "The planning boxes lead into one or two paragraphs. Encourage students to choose ideas they can link, then use the rewriting sheet to improve the flow.",
  ],
  [
    "Planning questions and a bank of useful expressions help students shape an extended response. The task asks them to explain what happened, why it matters and what they learned.",
    "Planning and an expression bank are available as students reflect in more detail. The feedback sheet helps them make the reasons behind their ideas clearer when they rewrite.",
  ],
  [
    "Students plan a main idea, give reasons and an example, and finish with an opinion. Academic vocabulary and a separate rewriting sheet support a more developed response.",
    "Ask students to check that their reasons lead to the opinion they give at the end. The planning and feedback sheets give them time to strengthen that link before submitting a final version.",
  ],
];

const blankCopy = [
  [
    "Give early writers a drawing box and five guided handwriting rows. Try this after a picture discussion so students have something to say before they write.",
    "Use these nine guided handwriting rows when a student wants to add more to a Level 1 piece. The topic field helps keep the continuation with the first sheet.",
    "Start with the drawing box and guided handwriting lines. Give students the extra page if their ideas carry on past the first sheet.",
  ],
  [
    "Students can draw an idea before writing or go straight to the seven guided handwriting rows. The page works with any short topic you provide.",
    "Give a Level 2 writer nine more guided rows to finish a piece. It is useful to have a copy ready for students who need more room.",
    "Pair the optional drawing space with guided handwriting and an extra page. Use both when students need more lines for a short piece on a topic of your choice.",
  ],
  [
    "The small idea box gives students somewhere to make a quick plan. Use the lined area for a short, connected piece on a topic from your lesson.",
    "These 20 writing lines give students room to carry on beyond the starting sheet. Use the page when students have another idea or detail to develop.",
    "Use the idea box and lined sheet to start a piece, with a second page ready if students need more space. The pair suits a topic you introduce yourself.",
  ],
  [
    "A small planning box leaves most of the page free for writing. Give students a topic that lets them link several sentences around one main idea.",
    "Add this lined page when students need more room to finish their thoughts. It works as a continuation of any piece begun on the Level 4 template.",
    "These two pages give students space to plan a topic and extend their writing. Use the first sheet for a short piece, then offer the extra lines as needed.",
  ],
  [
    "Use the planning box and lined space for a longer response of around 80–120 words. The blank topic field lets you choose a prompt from your own lesson.",
    "Use this extra lined sheet when students need room to develop examples, reasons or a reflection. It can follow the main Level 5 page on any topic.",
    "Give students a small planning space and two lined pages for a longer response. The second sheet is useful when they need to develop a point in more detail.",
  ],
  [
    "The small idea box is for a quick outline before students write a more developed response. Set your own prompt and use the suggested length of 120–180 words as a guide.",
    "This continuation sheet gives Level 6 writers 27 more lines. Use it when a longer piece needs room for another point or a fuller conclusion.",
    "Use the main sheet to outline and begin an extended piece, then add the continuation page when students need more room. The topic remains yours to choose.",
  ],
];

const readingCollections = [
  "The Level 1 collection brings together simple reading logs, drawing activities and short responses. Choose a template that matches what beginners can say or write after the text.",
  "Use the Level 2 collection to move between vocabulary work, story retelling and short written answers. The templates can be used with books and passages your class already reads.",
  "The Level 3 templates include vocabulary discovery, sequencing, summaries and comprehension questions. Choose a sheet that gives students practice with one reading skill at a time.",
  "Use this collection for main ideas, inference, summaries and written answers supported by the text. Choose the fiction or non-fiction activity that best suits your class reading.",
  "The Level 5 collection helps students compare viewpoints, explain inferences and support ideas from a text. Choose a worksheet that fits the passage and the kind of thinking you want students to practise.",
  "Use the Level 6 collection for academic vocabulary, argument, evidence and close analysis. Choose a template to focus attention on a specific feature of a demanding text.",
];

const spellingPractice = [
  "Use the writing and drawing pages as short practice activities. When students are ready, the final sheet gives you a simple spelling test.",
  "Students practise writing and choosing spellings, then show what the words mean through sentences and drawing. Save the last page for the spelling test.",
  "Students draw what the example sentences mean before writing sentences of their own. Use their writing alongside the spelling test to see which words need more practice.",
  "Discuss the meaning of unfamiliar words before students draw and write sentences on their own. There is also a spelling test at the end of the pack.",
  "The word-family exercises help students choose a form that fits the sentence. Use their independent sentences and the final spelling test to check different aspects of the week’s learning.",
  "Students study word families, work out meanings in academic sentences and write examples of their own. Check spelling with the final test and use the sentence work to discuss how the words are used.",
];

export function resourceCopy(resource: CatalogueResource): { heading: string; paragraphs: string[] } | undefined {
  const { collection, kind, week, slug, id, level } = resource;
  if (!level) return undefined;
  const index = level - 1;

  switch (collection) {
    case "spelling":
      if (kind === "answer-key") return {
        heading: "About this answer key",
        paragraphs: [`Keep the answers alongside the Level ${level} student packs when you mark the spelling work. All 42 weeks appear in order so you can go straight to the list your class has studied.`],
      };
      if (!week) break;
      if (level === 1 && week === 11) return {
        heading: "About this spelling pack",
        paragraphs: [spellingIntroductions[index][week - 1], "Use the worksheets in class or as homework during the week, then use the final page for a spelling test."],
      };
      return {
        heading: "About this spelling pack",
        paragraphs: [spellingIntroductions[index][week - 1], spellingPractice[index]],
      };
    case "guided-writing":
      return week ? {
        heading: "About this writing pack",
        paragraphs: [guidedTopics[week - 1], guidedPractice[index][week >= 29 ? 1 : 0]],
      } : {
        heading: "About this level collection",
        paragraphs: [`All 42 guided writing packs for Level ${level} are in one collection, in teaching order. You can follow the sequence or pick a topic that fits your lesson.`, guidedPractice[index][0]],
      };
    case "blank-writing":
      return {
        heading: kind === "level-collection" ? "About these writing pages" : "About this writing page",
        paragraphs: [blankCopy[index][kind === "level-collection" ? 2 : slug === "additional-writing-page" ? 1 : 0]],
      };
    case "reading":
      return {
        heading: kind === "level-collection" ? "About this level collection" : "About this reading activity",
        paragraphs: [kind === "level-collection" ? readingCollections[index] : readingCopy[id]],
      };
  }
}
