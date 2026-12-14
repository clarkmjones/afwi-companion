/** Exact label for the beginner mode. Do not rename. */
export const MODE_LABEL = "I AM FIVE YEARS OLD MODE";

export const MODE_KEY = "c45-iam-five-years-old-mode";
export const INTRO_KEY = "c45-iam-five-years-old-intro";
export const TERMS_KEY = "c45-kid-terms-seen";

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

/**
 * Brand-new browsers (no saved game and no saved choice) start with the mode on.
 * A saved game with no choice stays off, so an existing table is not surprised.
 * After that, the saved "on" or "off" wins.
 */
export function readKidMode(storage: StorageLike, hasSavedGame: boolean): boolean {
  const raw = storage.getItem(MODE_KEY);
  if (raw === "on") return true;
  if (raw === "off") return false;
  return !hasSavedGame;
}

export function writeKidMode(storage: StorageLike, on: boolean): void {
  storage.setItem(MODE_KEY, on ? "on" : "off");
}

export function readIntroDone(storage: StorageLike): boolean {
  return storage.getItem(INTRO_KEY) === "done";
}

export function writeIntroDone(storage: StorageLike): void {
  storage.setItem(INTRO_KEY, "done");
}
