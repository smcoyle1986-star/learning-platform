import corrections from "./lesson-pack-corrections.json";

type Correction = {
  question: string;
  answer: string;
  examples: string;
  activity: string | null;
  activityTitle?: string;
  worksheet?: string;
  correctedLanguage?: boolean;
  revisions?: Record<string, string>;
  revisedArt: string[];
};

export function getLessonPackCorrection(slug: string): Correction | undefined {
  return (corrections as Record<string, Correction | undefined>)[slug];
}

export function revisedCardImage(word: string, revisedArt: readonly string[]) {
  const filename = word.replaceAll(" ", "-");
  return revisedArt.includes(filename) ? `${filename}-revised.png` : `${filename}.png`;
}
