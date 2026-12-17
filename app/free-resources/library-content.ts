export const lessonPackDirectory = "/free-resources/lesson-packs";

export const lessonPlans = {
  title: "Free Lesson Plans",
  description: "Build and download a PDF lesson plan using up to six free flashcards. No registration required.",
  href: "/lessons",
};

export const previewDirectory = "/resources/library-preview";

export const collections = [
  {
    id: "lesson-packs",
    title: "ESL Lesson Packs",
    description: "Everything you need to teach a new vocabulary topic, with picture flashcards, printable worksheets, games and teaching guides.",
    count: "73 complete lesson packs",
    image: "daily-routines",
    href: lessonPackDirectory,
    tone: "blue",
  },
  {
    id: "spelling",
    title: "Spelling & Vocabulary",
    description: "Help your students learn new words, practise spelling and use vocabulary in sentences with weekly worksheets and spelling tests.",
    count: "252 weekly packs across 6 levels",
    image: "short-a",
    href: "/free-resources/spelling",
    featuredHref: "/free-resources/spelling/level-1/week-01",
    tone: "lilac",
    sampleTitle: "Short a: -at and -ap",
    sampleDescription: "Help young learners practise short a words and recognise common spelling patterns.",
    searchTerms: "phonics word families spelling patterns short vowel answer keys",
  },
  {
    id: "guided-writing",
    title: "Guided English Writing",
    description: "Help students grow in confidence as writers, from making their first English sentences to expressing their own ideas and opinions.",
    count: "252 weekly writing packs across 6 levels",
    image: "all-about-me",
    href: "/free-resources/guided-writing",
    featuredHref: "/free-resources/guided-writing/level-1/week-01",
    tone: "sand",
    sampleTitle: "All About Me",
    sampleDescription: "Encourage young learners to introduce themselves in English through simple sentences and drawing.",
    searchTerms: "composition sentences prompts writing and drawing about me",
  },
  {
    id: "blank-writing",
    title: "Blank Writing Templates",
    description: "Teaching your own writing topic? Choose from printable writing pages with space for drawing, planning and writing.",
    count: "Writing templates for all 6 levels",
    image: "blank-writing",
    href: "/free-resources/blank-writing",
    featuredHref: "/free-resources/blank-writing/level-1/writing-template",
    tone: "mint",
    sampleTitle: "Level 1 Writing Page",
    sampleDescription: "Give young learners room to draw and write about a topic of your choice.",
    searchTerms: "handwriting lined page continuation drawing blank writing frame",
  },
  {
    id: "reading",
    title: "Reading Comprehension",
    description: "Turn any book, story or reading passage into a learning activity. Help students understand what they read, discover new words and share their thoughts.",
    count: "81 reusable reading comprehension templates",
    image: "read-and-draw",
    href: "/free-resources/reading",
    featuredHref: "/free-resources/reading/level-1/r1-06-read-and-draw",
    tone: "peach",
    sampleTitle: "Read and Draw",
    sampleDescription: "Help students show their understanding of what they've read by drawing pictures.",
    searchTerms: "fiction nonfiction stories reading logs summarising vocabulary text evidence",
  },
] as const;

export const featuredPreviews = collections.filter((collection) => "sampleTitle" in collection);
