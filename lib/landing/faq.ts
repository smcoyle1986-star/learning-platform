import { resourceLibraryEnabledOnServer } from "@/lib/free-resources/resource-catalogue/library-feature-server";
export type FaqItem = {
  question: string;
  answer: string;
};

export const LANDING_FAQ_PREVIEW: FaqItem[] = [
  {
    question: "Is Classendo free to use?",
    answer:
      "Yes. Guests can play every classroom game with ready-made topics and no signup. A free account includes flashcards, Classroom Mode, lesson planning, printables, up to six saved lessons, and the weekly featured game with your own vocabulary. Premium expands how you can customise and reuse your own lesson content.",
  },
  {
    question: "What age groups is Classendo designed for?",
    answer:
      "Classendo is mainly designed for learners from kindergarten through middle school, but the resources can be adapted for older students too. It supports complete beginners through to approximately B2 level learners.",
  },
  {
    question: "Can I create my own flashcard sets?",
    answer:
      "Yes. Teachers can create flashcard sets and organise vocabulary to match their textbook, curriculum, lesson goals, or individual student needs.",
  },
  {
    question: "Can I use Classendo in the classroom?",
    answer:
      "Yes. Classroom Mode displays flashcards and activities in a clear full-screen format, making it suitable for projectors, interactive whiteboards, TVs, tablets, and classroom displays.",
  },
  {
    question: "Can I print materials?",
    answer:
      "Yes. Teachers can generate printable flashcards and classroom materials from their lesson sets. Premium members also get access to more worksheet and printable options.",
  },
  {
    question: "What extra features are included with Premium?",
    answer:
      "Premium includes your own vocabulary in every game, multiple image variations, flashcard editing tools, classroom annotation tools, unlimited lesson saves, all worksheet types and builder controls, printable options, Creator uploads, and Community access." + (resourceLibraryEnabledOnServer() ? " In Free Resources, Premium also includes all editable Word files and independent progress for each class." : ""),
  },
];

export const LANDING_FAQ_FULL: FaqItem[] = [
  {
    question: "Is Classendo free to use?",
    answer:
      "Yes. Guests can play every classroom game with ready-made topics and no signup. A free account includes flashcards, Classroom Mode, lesson planning, printables, up to six saved lessons, and the weekly featured game with your own vocabulary. Premium expands how you can customise and reuse your own lesson content.",
  },
  {
    question: "What age groups is Classendo designed for?",
    answer:
      "Classendo is primarily designed for learners from kindergarten through middle school, but the resources can be adapted for older students as well. The platform supports a wide range of levels, from complete beginners through to approximately B2 level learners.",
  },
  {
    question: "What kinds of resources are available?",
    answer:
      "Classendo includes vocabulary flashcards, educational images, classroom games, printable activities, worksheets, lesson plans, phonics resources, and community lesson sets. Resources are organised into themes to help teachers quickly find suitable content for their lessons.",
  },
  {
    question: "What vocabulary categories are included?",
    answer:
      "The library currently includes nouns, verbs, adjectives, prepositions, and phonics. Each category contains multiple themes and topic areas to help teachers build targeted lesson sets.",
  },
  {
    question: "Can I create my own flashcard sets?",
    answer:
      "Yes. Teachers can create flashcard sets and organise vocabulary to match their curriculum, textbook, lesson goals, or individual student needs.",
  },
  {
    question: "Can I use Classendo in the classroom?",
    answer:
      "Yes. Classendo includes Classroom Mode, which displays flashcards and activities in a full-screen format. This makes it easy to present content on interactive whiteboards, projectors, televisions, tablets, and classroom displays.",
  },
  {
    question: "Can I print materials?",
    answer:
      "Yes. Teachers can generate printable flashcards and classroom materials directly from their lesson sets. Premium members also have access to additional printable resources and worksheet options.",
  },
  {
    question: "How many games are included?",
    answer:
      "Classendo currently includes 10 classroom games for vocabulary review and student engagement. Guests can play every game with ready-made topics. Free accounts can use their own vocabulary in the weekly featured game, while Premium accounts can use their own vocabulary in every game.",
  },
  {
    question: "How many worksheets are included?",
    answer:
      "Classendo includes a growing collection of worksheet activities for vocabulary practice, review, reading, writing, and classroom exercises. Free users can access one featured worksheet that rotates regularly. Premium users have unlimited access to all worksheet types.",
  },
  {
    question: "What extra features are included with Premium?",
    answer:
      "Premium members can use their own vocabulary in every game and gain multiple image variations, flashcard editing tools, classroom annotation tools, unlimited lesson saves, all worksheet types and builder controls, printable options, Creator uploads, and Community access." + (resourceLibraryEnabledOnServer() ? " In Free Resources, Premium also includes all editable Word files and independent progress for each class." : ""),
  },
  {
    question: "What are image variations?",
    answer:
      "Premium vocabulary cards can include multiple image versions to support different teaching situations. Depending on the word, images may include individual children, groups, contextual scenes, singular and plural examples, and other educational variations designed to improve comprehension and classroom discussion.",
  },
  {
    question: "Can I save lessons for later?",
    answer:
      "Yes. All users can save lessons to My Page for future use. Free accounts can save up to 6 lessons. Premium accounts include unlimited lesson saves.",
  },
  {
    question: "Can I share lessons with other teachers?",
    answer:
      "Yes. Premium members can access the Classendo community, where teachers can share lesson sets, discover new resources, and learn from educators around the world.",
  },
  {
    question: "Do I need to install anything?",
    answer:
      "No. Classendo runs in your web browser and works on modern computers, tablets, and mobile devices without requiring any software installation.",
  },
  {
    question: "Can I use Classendo on a tablet?",
    answer:
      "Yes. Classendo is designed to work across desktops, laptops, tablets, and mobile devices, allowing teachers to prepare lessons and teach from almost anywhere.",
  },
  {
    question: "Will new content be added in the future?",
    answer:
      "Yes. The Classendo library will continue to grow with new vocabulary themes, images, games, worksheets, classroom activities, and teaching resources. Premium members automatically receive access to future updates and additions.",
  },
  {
    question: "Can I cancel my subscription at any time?",
    answer:
      "Yes. Premium subscriptions can be cancelled at any time. Your account will remain active until the end of the current billing period.",
  },
  {
    question: "How do I get started?",
    answer:
      "Create a free account and begin building your first lesson set. You can explore the platform, create resources, and upgrade to Premium whenever you need additional tools and content.",
  },
];
