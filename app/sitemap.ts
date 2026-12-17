import { libraryPagePaths } from "@/lib/free-resources/resource-catalogue/browse";
import type { MetadataRoute } from "next";
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents";
import { TOPICS } from "@/lib/seo/topics";
import { PUBLISHED_TWELVE_CARD_LESSON_PACKS } from "@/lib/twelve-card-lesson-packs/catalog";

const siteUrl = "https://classendo.com";

const GAME_PATHS = [
  "/games/image-reveal",
  "/games/kaboom",
  "/games/spin-and-speak",
  "/games/yes-or-no",
  "/games/choose-your-side",
  "/games/four-corners",
  "/games/memory-flip",
  "/games/connect-four",
  "/games/whack-a-word",
  "/games/conquer",
] as const;

const FREE_RESOURCE_SLUGS = [
  "after-school-verbs-beginner-esl",
  "animals-vocabulary-beginner-esl",
  "appearance-adjectives-beginner-esl",
  "body-parts-vocabulary-beginner-esl",
  "classroom-actions-verbs-beginner-esl",
  "classroom-objects-vocabulary-beginner-esl",
  "colors-adjectives-beginner-esl",
  "clothing-vocabulary-beginner-esl",
  "family-vocabulary-beginner-esl",
  "five-senses-verbs-beginner-esl",
  "friends-and-communication-verbs-beginner-esl",
  "food-actions-verbs-beginner-esl",
  "food-adjectives-beginner-esl",
  "feelings-adjectives-beginner-esl",
  "games-and-play-verbs-beginner-esl",
  "food-vocabulary-beginner-esl",
  "home-chores-verbs-beginner-esl",
  "home-furniture-vocabulary-beginner-esl",
  "jobs-vocabulary-beginner-esl",
  "kitchen-objects-vocabulary-beginner-esl",
  "learning-and-study-verbs-beginner-esl",
  "morning-routine-verbs-beginner-esl",
  "nature-vocabulary-beginner-esl",
  "numbers-vocabulary-beginner-esl",
  "places-in-town-vocabulary-beginner-esl",
  "places-adjectives-beginner-esl",
  "school-subjects-vocabulary-beginner-esl",
  "size-and-shape-adjectives-beginner-esl",
  "speaking-skills-verbs-beginner-esl",
  "sports-vocabulary-beginner-esl",
  "thinking-verbs-beginner-esl",
  "time-vocabulary-beginner-esl",
  "toys-vocabulary-beginner-esl",
  "transportation-vocabulary-beginner-esl",
  "travel-actions-verbs-beginner-esl",
  "active-verbs-beginner-esl",
  "creative-activities-verbs-beginner-esl",
  "outdoor-adventures-verbs-beginner-esl",
  "opposites-adjectives-beginner-esl",
  "personality-adjectives-beginner-esl",
  "speed-and-difficulty-adjectives-beginner-esl",
  "weather-vocabulary-beginner-esl",
  "place-prepositions-beginner-esl",
  "where-things-are-prepositions-beginner-esl",
  "movement-prepositions-beginner-esl",
  "directions-prepositions-beginner-esl",
  "travel-routes-prepositions-beginner-esl",
  "weather-adjectives-beginner-esl",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const publicPaths = ["/", "/flashcards", "/flashcards/classroom", "/games", "/worksheets", "/printables", "/lessons", "/faq", "/upgrade", "/legal", "/topics", "/free-resources", "/free-resources/lesson-packs"];
  const urls = [
    ...publicPaths.map((path) => ({ url: `${siteUrl}${path}`, changeFrequency: "weekly" as const, priority: path === "/" ? 1 : 0.7 })),
    ...GAME_PATHS.map((path) => ({ url: `${siteUrl}${path}`, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...LEGAL_DOCUMENTS.map((document) => ({ url: `${siteUrl}/legal/${document.slug}`, changeFrequency: "yearly" as const, priority: 0.3 })),
    ...TOPICS.map((topic) => ({ url: `${siteUrl}/topics/${topic.slug}`, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...libraryPagePaths.map((path) => ({ url: `${siteUrl}${path}`, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...FREE_RESOURCE_SLUGS.map((slug) => ({ url: `${siteUrl}/free-resources/${slug}`, changeFrequency: "monthly" as const, priority: 0.9 })),
    ...PUBLISHED_TWELVE_CARD_LESSON_PACKS.map((pack) => ({ url: `${siteUrl}/free-resources/${pack.slug}`, changeFrequency: "monthly" as const, priority: 0.9 })),
  ];

  return Array.from(new Map(urls.map((entry) => [entry.url, entry])).values());
}
