// Shared Instagram hashtag rules, so every form checks tags the same way.
//
// Letters (any language), numbers and underscores only; 1 to 100 characters;
// not numbers alone, which Instagram doesn't treat as a hashtag.
export const INSTAGRAM_HASHTAG_REGEX = /^(?![0-9]+$)[\p{L}\p{N}_]{1,100}$/u;

export const INSTAGRAM_HASHTAG_MAX_LENGTH = 100;

/** Trims the value and drops a leading "#", which people often type. */
export function cleanInstagramHashtag(raw: string): string {
  return raw.trim().replace(/^#+/, "");
}

export function isValidInstagramHashtag(raw: string): boolean {
  return INSTAGRAM_HASHTAG_REGEX.test(cleanInstagramHashtag(raw));
}

/**
 * Why a hashtag is not acceptable, in words a customer can act on, or `null`
 * when it is fine. The regex has the final say; the checks before it only
 * pick the most helpful message.
 */
export function getInstagramHashtagError(raw: string): string | null {
  const tag = cleanInstagramHashtag(raw);

  if (tag.length === 0) return "Enter a hashtag.";
  if (/\s/.test(tag)) {
    return "Hashtags can't contain spaces. Add them one at a time.";
  }
  if (/[^\p{L}\p{N}_]/u.test(tag)) {
    return "Use only letters, numbers and underscores (_).";
  }
  if (tag.length > INSTAGRAM_HASHTAG_MAX_LENGTH) {
    return `Hashtags can be ${INSTAGRAM_HASHTAG_MAX_LENGTH} characters at most.`;
  }
  if (/^[0-9]+$/.test(tag)) return "A hashtag can't be numbers only.";
  if (!INSTAGRAM_HASHTAG_REGEX.test(tag)) {
    return "That doesn't look like a valid hashtag.";
  }
  return null;
}
