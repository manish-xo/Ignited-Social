// Shared Instagram username rules, so every form checks handles the same way.
//
// Letters, numbers, periods and underscores only; 1 to 30 characters; no
// period at the start or end; no two periods in a row.
export const INSTAGRAM_USERNAME_REGEX =
  /^(?!.*\.\.)(?!\.)(?!.*\.$)[a-zA-Z0-9._]{1,30}$/;

export const INSTAGRAM_USERNAME_MAX_LENGTH = 30;

/** Trims the value and drops a leading "@", which people often type. */
export function cleanInstagramUsername(raw: string): string {
  return raw.trim().replace(/^@+/, "");
}

export function isValidInstagramUsername(raw: string): boolean {
  return INSTAGRAM_USERNAME_REGEX.test(cleanInstagramUsername(raw));
}

/**
 * Why a username is not acceptable, in words a customer can act on, or
 * `null` when it is fine. The regex has the final say; the checks before it
 * only pick the most helpful message.
 */
export function getInstagramUsernameError(raw: string): string | null {
  const username = cleanInstagramUsername(raw);

  if (username.length === 0) return "Enter an Instagram username.";
  if (/\s/.test(username)) return "Usernames can't contain spaces.";
  if (/[^a-zA-Z0-9._]/.test(username)) {
    return "Use only letters, numbers, periods (.) and underscores (_).";
  }
  if (username.length > INSTAGRAM_USERNAME_MAX_LENGTH) {
    return `Usernames can be ${INSTAGRAM_USERNAME_MAX_LENGTH} characters at most.`;
  }
  if (username.startsWith(".") || username.endsWith(".")) {
    return "A username can't start or end with a period.";
  }
  if (username.includes("..")) {
    return "A username can't have two periods in a row.";
  }
  if (!INSTAGRAM_USERNAME_REGEX.test(username)) {
    return "That doesn't look like a valid Instagram username.";
  }
  return null;
}
