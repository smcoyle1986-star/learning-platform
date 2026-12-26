/** Letter activities use contiguous letter indices; word breaks are display-only. */
export function phraseWords(phrase: string): string[] {
  return phrase.trim().split(/\s+/).filter(Boolean);
}

export function phraseLetters(phrase: string): string[] {
  return phraseWords(phrase).flatMap(word => Array.from(word));
}

export function normalizePhrase(phrase: string): string {
  return phraseWords(phrase).join(" ").toLowerCase();
}

export function assemblePhrase(phrase: string, slots: Array<string | null>): string {
  let index = 0;
  return phraseWords(phrase).map(word =>
    Array.from(word, () => slots[index++] || "\\0").join("")
  ).join(" ");
}

export function hintPositions(letters: string[], revealVowels: boolean): number[] {
  return letters.flatMap((letter, index) => {
    const isVowel = /^[aeiou]$/i.test(letter);
    return /^[a-z]$/i.test(letter) && isVowel === revealVowels ? [index] : [];
  });
}
