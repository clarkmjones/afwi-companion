import { freshGame } from "./mutate";
import { reduce, type Ev } from "./game";
import type { Game } from "./types";

const KEY = "c45-afwi-ftaltad-v1";

export type Store = { present: Game; past: Game[] };

export function newStore(): Store {
  return { present: freshGame(), past: [] };
}

/** Apply one tap. A rejected action does not become an undo step. */
export function commit(store: Store, ev: Ev): Store {
  const next = reduce(store.present, ev);
  if (next.error) return { present: next, past: store.past };
  const past = [...store.past, store.present].slice(-40);
  return { present: next, past };
}

export function undo(store: Store): Store {
  const prev = store.past[store.past.length - 1];
  if (!prev) return store;
  return { present: structuredClone(prev), past: store.past.slice(0, -1) };
}

export function saveStore(store: Store): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ present: store.present, past: store.past.slice(-20) }));
  } catch {
    /* private mode or a full disk — the table still has the board */
  }
}

export function loadStore(): Store | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Store;
    if (!parsed?.present?.phase) return null;
    hydrate(parsed.present);
    for (const past of parsed.past ?? []) hydrate(past);
    return { present: parsed.present, past: parsed.past ?? [] };
  } catch {
    return null;
  }
}

/** Old saves predate the opponent-hand tracker. Fill the fields so undo and the UI stay safe. */
export function hydrate(g: Game): void {
  if (typeof g.theirHandCount !== "number") g.theirHandCount = typeof g.theirUnknown === "number" ? g.theirUnknown : 0;
  if (!Array.isArray(g.theirVisible)) g.theirVisible = [];
}

export function clearStore(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
