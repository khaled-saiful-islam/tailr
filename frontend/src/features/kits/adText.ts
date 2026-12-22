/** Shorter than this, an ad is too thin to judge a job by (the server checks it too). */
export const MIN_AD_TEXT = 200;

export function isWholeAd(text: string): boolean {
  return text.trim().length >= MIN_AD_TEXT;
}
