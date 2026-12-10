/** Usernames are stored lowercase; what a person types is trimmed and lowercased before any lookup. */
export const USERNAME_PATTERN = /^[a-z0-9._-]{3,30}$/;

export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

export function isValidUsername(input: string): boolean {
  return USERNAME_PATTERN.test(normalizeUsername(input));
}

/** An "@" means the person typed their email address rather than a username. */
export function looksLikeEmail(input: string): boolean {
  return input.includes("@");
}
