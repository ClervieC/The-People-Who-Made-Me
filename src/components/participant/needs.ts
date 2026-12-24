import type { Contribution } from "@/lib/client/useContribution";
import { answerText } from "@/lib/contribution";

/** The order of the steps. */
export const STEP = { you: 0, memories: 1, message: 2, letter: 3, blank: 4, photos: 5, review: 6 } as const;
export const MIN_PHOTOS = 2;

/** What the printed book can't do without: a letter or some words on the message page, and photographs. */
export function needsOf(c: Contribution) {
  const letter = !!c.info?.letterReceivedAt || (c.letter.choice === "yes" && c.letter.status !== "unsure");
  const blank = !!answerText(c.answers!, "free");
  const photos = c.answers!.photos.length >= MIN_PHOTOS;
  return { letter, blank, words: letter || blank, photos, all: (letter || blank) && photos };
}
