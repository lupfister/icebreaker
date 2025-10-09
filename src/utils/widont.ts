/**
 * Widont function to reduce widows/orphans by joining multiple trailing words
 * with non-breaking spaces so the final line is not too short.
 *
 * Heuristic:
 * - Ensure the final joined segment has at least `minLastSegmentChars` characters
 * - Join up to `maxJoinWords` words (including the very last word)
 */
export const widont = (
  text: string,
  options?: {
    minLastSegmentChars?: number; // Minimum characters desired on the last line
    maxJoinWords?: number;        // Maximum number of trailing words to join
  }
): string => {
  if (!text || typeof text !== 'string') {
    return text;
  }

  const minLastSegmentChars = options?.minLastSegmentChars ?? 14;
  const maxJoinWords = Math.max(2, options?.maxJoinWords ?? 4);

  const words = text.trim().split(/\s+/);
  if (words.length <= 1) {
    return text;
  }

  let joinCount = 1; // we will include the last word and then grow
  let segment = words[words.length - 1];

  // Keep prepending previous words until the segment is long enough or we hit maxJoinWords
  while (
    words.length - 1 - joinCount >= 0 &&
    joinCount + 0 < maxJoinWords &&
    segment.replace(/\s+/g, '').length < minLastSegmentChars
  ) {
    const nextWord = words[words.length - 1 - joinCount];
    segment = `${nextWord}\u00A0${segment}`; // non-breaking space
    joinCount += 1;
  }

  const remaining = words.slice(0, words.length - joinCount);
  return remaining.length > 0 ? `${remaining.join(' ')} ${segment}` : segment;
};

/**
 * Apply widont to an array of strings
 */
export const widontArray = (texts: string[]): string[] => {
  return texts.map(widont);
};
