/**
 * The user's name: typed in onboarding, changed in Settings, or a demo persona's own
 * (personaUserName in data/mockFitbit.ts). It is optional: empty means the user gave none,
 * and then nothing addresses them by name (addressed in greetings.ts).
 */

/** Long enough for a first name or a nickname. */
export const NAME_MAX = 40;

/** A typed name as it is kept: no space around it, one space between its words, NAME_MAX characters at most. */
export function cleanName(text: string | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX).trim();
}
