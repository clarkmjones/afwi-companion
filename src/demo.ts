import { reduce, type Ev } from "./engine/game";
import { freshGame } from "./engine/mutate";
import type { Store } from "./engine/store";
import type { Game } from "./engine/types";

function go(events: Ev[]): Game {
  return events.reduce((g, ev) => reduce(g, ev), freshGame());
}

const open: Ev[] = [
  { t: "side", side: "US" },
  { t: "scenario", id: "sos" },
  { t: "squadrons", picks: [
    { cardId: 4, home: "airbase" },
    { cardId: 2, home: "airbase" },
    { cardId: 5, home: "airbase" },
    { cardId: 1, home: "airbase" },
  ] },
  { t: "enablers", cardIds: [39, 38, 27, 22, 15, 36] },
  { t: "their_setup", squadrons: 4, enablers: 6, posture: null },
  { t: "sacrifice", cardIds: [], theirCount: 0 },
  { t: "roll", value: 4 },
  { t: "roll", value: 1 },
  { t: "first", side: "US" },
  { t: "roll", value: 1 },
  { t: "roll", value: 1 },
  { t: "roll", value: 1 },
  { t: "seen", cardIds: [71] },
  { t: "shown", cardIds: [] },
];

export function demoStore(name: string): Store {
  if (name === "setup") {
    return { present: go([{ t: "side", side: "US" }, { t: "scenario", id: "sos" }]), past: [] };
  }
  if (name === "turn") {
    let g = go(open);
    g = reduce(g, { t: "generate", cardId: 4, loc: "A" });
    g = reduce(g, { t: "end_turn" });
    g = reduce(g, { t: "their_pass" });
    const aew = g.tokens.find((t) => t.type === "AEW_US")!;
    g = reduce(g, { t: "move", tokenId: aew.id, to: "B" });
    g = reduce(g, { t: "end_turn" });
    g = reduce(g, { t: "their_generate", cardId: 62 });
    g = reduce(g, { t: "their_end" });
    return { present: g, past: [] };
  }
  if (name === "response") {
    let g = go(open);
    g = reduce(g, { t: "pass" });
    g = reduce(g, { t: "their_enabler", cardId: 71 });
    g = reduce(g, { t: "their_generate", cardId: 61, loc: "prc_standoff" });
    g = reduce(g, { t: "their_end" });
    g = reduce(g, { t: "pass" });
    const h6 = g.tokens.find((t) => t.type === "H6")!;
    g = reduce(g, { t: "their_shoot", tokenId: h6.id, target: { kind: "base", side: "US", loc: "us_airbase" } });
    if (g.pending?.kind === "md") g = reduce(g, { t: "md", id: "no" });
    g = reduce(g, { t: "roll", value: 4 });
    g = reduce(g, { t: "roll", value: 3 });
    return { present: g, past: [] };
  }
  let g = go(open);
  g = reduce(g, { t: "fix", patch: { baseHits: { side: "PRC", hits: 2 } } });
  g = reduce(g, { t: "pass" });
  g = reduce(g, { t: "their_pass" });
  g = reduce(g, { t: "ack" });
  g = reduce(g, { t: "squadrons", picks: [
    { cardId: 4, home: "airbase" },
    { cardId: 2, home: "airbase" },
    { cardId: 8, home: "airbase" },
  ] });
  g = reduce(g, { t: "enablers", cardIds: [27, 22, 36] });
  g = reduce(g, { t: "their_setup", squadrons: 3, enablers: 4, posture: null });
  g = reduce(g, { t: "roll", value: 2 });
  g = reduce(g, { t: "roll", value: 2 });
  g = reduce(g, { t: "seen", cardIds: [] });
  g = reduce(g, { t: "shown", cardIds: [] });
  g = reduce(g, { t: "their_pass" });
  g = reduce(g, { t: "pass" });
  return { present: g, past: [] };
}
