import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { freshGame } from "../engine/mutate";
import type { Phase, RecKind } from "../engine/types";
import {
  EXPLAINERS,
  INTRO_CARDS,
  PLAY_MENU_KEYS,
  REC_PLAIN,
  debriefPlain,
  explainerFor,
  playStepKey,
  stepKey,
} from "./explain";
import { GLOSSARY, REQUIRED_TERMS } from "./glossary";
import { MODE_LABEL, readIntroDone, readKidMode, writeIntroDone, writeKidMode, type StorageLike } from "./mode";
import { progressLine, progressSlots } from "./progress";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

function mem(): StorageLike {
  const dump = new Map<string, string>();
  return {
    getItem: (key) => dump.get(key) ?? null,
    setItem: (key, value) => { dump.set(key, value); },
  };
}

function shortBits(key: string): string[] {
  const row = EXPLAINERS[key];
  if (!row) return [`${key} missing`];
  const bad: string[] = [];
  if (row.now.trim().length < 24) bad.push(`${key} now`);
  if (row.you.trim().length < 24) bad.push(`${key} you`);
  if (row.why.trim().length < 24) bad.push(`${key} why`);
  for (const id of row.terms) if (!GLOSSARY[id]) bad.push(`${key} term ${id}`);
  if (row.prompt) {
    if (row.prompt.lines.length < 4) bad.push(`${key} prompt`);
    for (const line of row.prompt.lines) {
      if (line.text.trim().length < 20) bad.push(`${key} ${line.label}`);
    }
  }
  return bad;
}

function collectOps(src: string): Set<string> {
  const ops = new Set<string>();
  for (const match of src.matchAll(/\bop:\s*"([a-z0-9_]+)"(?!\s*\|)/g)) ops.add(match[1]);
  for (const match of src.matchAll(/op === "flip" \? "([a-z0-9_]+)" : "([a-z0-9_]+)"/g)) {
    ops.add(match[1]);
    ops.add(match[2]);
  }
  for (const match of src.matchAll(/askDie\(\s*[^,\n]+,\s*[^,\n]+,\s*"([a-z0-9_]+)"/g)) ops.add(match[1]);
  return ops;
}

function opsNearKind(src: string, kind: string): Set<string> {
  const lines = src.split("\n");
  const found = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].includes(`kind: "${kind}"`)) continue;
    const window = lines.slice(i, Math.min(lines.length, i + 4)).join("\n");
    const match = window.match(/\bop:\s*"([a-z0-9_]+)"/);
    if (match) found.add(match[1]);
  }
  return found;
}

const PHASES: Phase[] = [
  "title", "side", "scenario", "mission", "posture", "squadrons", "enablers", "their_setup",
  "sacrifice", "init_us", "init_them", "choose_first", "they_chose", "cyber", "intel_us",
  "intel_them", "intel_seen", "intel_shown", "play", "ato_break", "game_over",
];

describe("I AM FIVE YEARS OLD MODE", () => {
  it("uses the exact label", () => {
    expect(MODE_LABEL).toBe("I AM FIVE YEARS OLD MODE");
    const ui = readFileSync(join(root, "src/kid/KidUi.tsx"), "utf8");
    const app = readFileSync(join(root, "src/App.tsx"), "utf8");
    expect(ui).toContain("MODE_LABEL");
    expect(app).toContain("What do I do?");
    expect(app).toContain("Opponent cards");
    expect(INTRO_CARDS.map((c) => c.body).join(" ")).toContain(MODE_LABEL);
  });

  it("defaults on for a brand-new user and off when a saved game has no choice", () => {
    expect(readKidMode(mem(), false)).toBe(true);
    expect(readKidMode(mem(), true)).toBe(false);
  });

  it("persists the toggle and the intro", () => {
    const storage = mem();
    writeKidMode(storage, false);
    expect(readKidMode(storage, false)).toBe(false);
    expect(readKidMode(storage, true)).toBe(false);
    writeKidMode(storage, true);
    expect(readKidMode(storage, true)).toBe(true);
    expect(readIntroDone(storage)).toBe(false);
    writeIntroDone(storage);
    expect(readIntroDone(storage)).toBe(true);
  });

  it("has an explainer for every phase, menu, and engine step", () => {
    const engine = ["src/engine/game.ts", "src/engine/combat.ts"]
      .map((file) => readFileSync(join(root, file), "utf8"))
      .join("\n");
    const ops = collectOps(engine);
    expect(ops.size).toBeGreaterThan(20);
    const keys = [...PHASES, ...PLAY_MENU_KEYS, "rules", "fix", "debrief", "their_hand", ...ops];
    expect(keys.flatMap((key) => shortBits(key))).toEqual([]);
    const prompted = new Set<string>([
      ...opsNearKind(engine, "die"),
      ...opsNearKind(engine, "response"),
      ...opsNearKind(engine, "md"),
    ]);
    for (const match of engine.matchAll(/askDie\(\s*[^,\n]+,\s*[^,\n]+,\s*"([a-z0-9_]+)"/g)) prompted.add(match[1]);
    prompted.add("tie");
    for (const op of prompted) {
      expect(explainerFor(op)?.prompt, op).toBeTruthy();
    }
  });

  it("defines every required term and every chip the explainers use", () => {
    for (const id of REQUIRED_TERMS) {
      expect(GLOSSARY[id]?.def.length).toBeGreaterThan(40);
    }
    for (const row of Object.values(EXPLAINERS)) {
      for (const id of row.terms) expect(GLOSSARY[id]?.label, id).toBeTruthy();
    }
  });

  it("explains every recommendation kind and the debrief", () => {
    const kinds = Object.keys(REC_PLAIN) as RecKind[];
    expect(kinds).toEqual(expect.arrayContaining(["acquire", "shoot", "move", "generate", "enabler", "pass", "md", "response", "hold", "relaunch"]));
    for (const kind of kinds) {
      expect(REC_PLAIN[kind].means.length).toBeGreaterThan(40);
      expect(REC_PLAIN[kind].why.length).toBeGreaterThan(20);
    }
    const g = freshGame();
    g.phase = "game_over";
    g.winReason = "vp";
    const end = debriefPlain(g);
    expect(end.now).toMatch(/0/);
    expect(end.you).toMatch(/squadron card/i);
    expect(INTRO_CARDS.length).toBeGreaterThanOrEqual(4);
    const intro = INTRO_CARDS.map((c) => `${c.title} ${c.body}`).join(" ");
    expect(intro).toMatch(/cyber/i);
    expect(intro).toMatch(/victory point/i);
    expect(intro).toMatch(/D4/);
    expect(intro).toMatch(/squadron/i);
    expect(intro).toMatch(/enabler/i);
  });

  it("numbers the SOS steps and names the play menus", () => {
    const g = freshGame();
    const slots = progressSlots(g);
    expect(progressLine(g)).toBe(`ATO 1 of ${g.atoLimit} · Phase 1 of ${slots.length}`);
    expect(slots.length).toBeGreaterThan(8);
    g.phase = "play";
    expect(progressLine(g)).toMatch(/^ATO 1 of 2 · Phase \d+ of \d+$/);
    expect(playStepKey("us", null)).toBe("menu:us");
    expect(playStepKey("us", "gen:4")).toBe("menu:us:genloc");
    expect(playStepKey("them", "sh:abc")).toBe("menu:them:shoottarget");
    expect(stepKey("play", "hit_roll", "us", "shoot")).toBe("hit_roll");
    expect(stepKey("squadrons", null, "us", null)).toBe("squadrons");
    const seen = new Set(slots.flatMap((s) => s.phases));
    const prolonged = freshGame();
    prolonged.scenario = "prolonged";
    prolonged.atoLimit = 5;
    for (const slot of progressSlots(prolonged)) for (const phase of slot.phases) seen.add(phase);
    const done = freshGame();
    done.phase = "game_over";
    done.ato = 2;
    for (const slot of progressSlots(done)) for (const phase of slot.phases) seen.add(phase);
    for (const phase of PHASES) expect(seen.has(phase), phase).toBe(true);
  });
});
