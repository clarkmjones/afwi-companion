import { describe, expect, it } from "vitest";
import { ENABLER_BY_ID } from "./data";
import { reduce, type Ev } from "./game";
import { threatFor } from "./hand";
import { freshGame } from "./mutate";
import { commit, undo } from "./store";
import type { Game, Side } from "./types";

function run(events: Ev[], start: Game = freshGame()): Game {
  return events.reduce((g, ev) => {
    const next = reduce(g, ev);
    if (next.error) throw new Error(`${next.error} :: ${JSON.stringify(ev)}`);
    return next;
  }, start);
}

function boot(side: Side = "US"): Game {
  const picks = side === "US"
    ? [
        { cardId: 4, home: "airbase" as const },
        { cardId: 2, home: "airbase" as const },
        { cardId: 5, home: "airbase" as const },
        { cardId: 1, home: "airbase" as const },
      ]
    : [
        { cardId: 61, home: "airbase" as const },
        { cardId: 62, home: "airbase" as const },
        { cardId: 59, home: "airbase" as const },
        { cardId: 55, home: "airbase" as const },
      ];
  const enablers = side === "US" ? [39, 38, 27, 22, 15, 36] : [71, 90, 78, 85, 67, 86];
  return run([
    { t: "side", side },
    { t: "scenario", id: "sos" },
    { t: "squadrons", picks },
    { t: "enablers", cardIds: enablers },
    { t: "their_setup", squadrons: 4, enablers: 6, posture: null },
    { t: "sacrifice", cardIds: [], theirCount: 0 },
    { t: "roll", value: 4 },
    { t: "roll", value: 1 },
    { t: "first", side },
    { t: "roll", value: 1 },
    { t: "roll", value: 1 },
    { t: "roll", value: 1 },
    { t: "seen", cardIds: [] },
    { t: "shown", cardIds: [] },
  ]);
}

describe("opponent card tracker", () => {
  it("sets the count and the visible cards, including none visible", () => {
    let g = boot();
    g = run([{ t: "their_hand", count: 4, visible: [82, 79] }], g);
    expect(g.theirHandCount).toBe(4);
    expect(g.theirVisible).toEqual([82, 79]);
    g = run([{ t: "their_hand", count: 3, visible: [] }], g);
    expect(g.theirHandCount).toBe(3);
    expect(g.theirVisible).toEqual([]);
    const bad = reduce(g, { t: "their_hand", count: 1, visible: [22] });
    expect(bad.error).toMatch(/not in their deck/);
    expect(bad.theirHandCount).toBe(3);
  });

  it("decrements and drops a card when the opponent plays it", () => {
    let g = boot();
    g = run([{ t: "pass" }, { t: "their_hand", count: 4, visible: [71, 79] }], g);
    g = run([{ t: "their_enabler", cardId: 71 }], g);
    expect(g.theirVisible).toEqual([79]);
    expect(g.theirHandCount).toBe(3);
    expect(g.played.some((p) => p.cardId === 71)).toBe(true);
  });

  it("restores the hand on undo", () => {
    let store = { present: boot(), past: [] as Game[] };
    store = commit(store, { t: "their_hand", count: 5, visible: [90] });
    store = commit(store, { t: "pass" });
    store = commit(store, { t: "their_enabler", cardId: 90 });
    expect(store.present.theirHandCount).toBe(4);
    expect(store.present.theirVisible).toEqual([]);
    store = undo(store);
    expect(store.present.theirHandCount).toBe(5);
    expect(store.present.theirVisible).toEqual([90]);
    expect(store.present.phase).toBe("play");
  });

  it("warns with the printed card when a visible response counters the plan", () => {
    const g = run([{ t: "their_hand", count: 1, visible: [82] }], boot());
    const note = threatFor(g, { t: "play_enabler", cardId: 22 });
    expect(note?.text).toContain(ENABLER_BY_ID[82].name);
    expect(note?.text).toContain(ENABLER_BY_ID[82].effect);
    expect(note?.alt?.title).toMatch(/cyber/i);
    const hidden = threatFor(run([{ t: "their_hand", count: 4, visible: [] }], boot()), { t: "play_enabler", cardId: 22 });
    expect(hidden?.text).toMatch(/4/);
    expect(hidden?.text).toContain(ENABLER_BY_ID[82].name);
    expect(hidden?.alt).toBeNull();
  });

  it("warns that Resilient Bases cancels an airbase strike", () => {
    const g = run([{ t: "their_hand", count: 2, visible: [39] }], boot("PRC"));
    const note = threatFor(g, { t: "shoot", tokenId: "x", target: { kind: "base", side: "US", loc: "us_airbase" } });
    expect(note?.text).toContain("Resilient Bases");
    expect(note?.text).toContain(ENABLER_BY_ID[39].effect);
    expect(note?.alt?.why).toMatch(/airbase or contingency/i);
  });
});
