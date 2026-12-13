import type { Loc, Side } from "./types";

/**
 * Adjacency matches the reference engine's board graph:
 * own airbase, contingency location, and standoff are each one step from band 1,
 * and airbase is adjacent to standoff. CL is not a voluntary parking spot.
 */
const NEXT: Record<Loc, Loc[]> = {
  us_standoff: ["A", "us_airbase", "us_cl"],
  us_airbase: ["A", "us_standoff"],
  us_cl: ["A", "us_standoff"],
  A: ["us_airbase", "us_cl", "us_standoff", "B"],
  B: ["A", "C"],
  C: ["B", "D"],
  D: ["C", "E"],
  E: ["D", "prc_airbase", "prc_standoff"],
  prc_airbase: ["E", "prc_standoff"],
  prc_standoff: ["E", "prc_airbase"],
};

const NODES = Object.keys(NEXT) as Loc[];

export function distance(a: Loc, b: Loc): number {
  if (a === b) return 0;
  const dist = new Map<Loc, number>([[a, 0]]);
  const q: Loc[] = [a];
  while (q.length) {
    const cur = q.shift()!;
    for (const n of NEXT[cur]) {
      if (!dist.has(n)) {
        dist.set(n, dist.get(cur)! + 1);
        q.push(n);
      }
    }
  }
  const d = dist.get(b);
  if (d == null) throw new Error(`No path ${a} -> ${b}`);
  return d;
}

/** The band a token is on does not cost a step. Distance 0 (same place) is in range. */
export function inRange(from: Loc, to: Loc, range: number): boolean {
  return distance(from, to) <= range;
}

export function shortestPath(from: Loc, to: Loc): Loc[] {
  const prev = new Map<Loc, Loc | null>([[from, null]]);
  const q: Loc[] = [from];
  while (q.length) {
    const cur = q.shift()!;
    if (cur === to) break;
    for (const n of NEXT[cur]) {
      if (!prev.has(n)) {
        prev.set(n, cur);
        q.push(n);
      }
    }
  }
  const path: Loc[] = [];
  let cur: Loc | null | undefined = to;
  if (!prev.has(to) && from !== to) return [from, to];
  while (cur) {
    path.push(cur);
    cur = prev.get(cur) ?? null;
  }
  path.reverse();
  return path;
}

/**
 * Missile defense applies when the shot's path comes within the defender's WEZ.
 * Works forward or aft, unlike a one-direction "shoot toward the enemy" mask.
 */
export function crossesWez(defender: Loc, attacker: Loc, target: Loc, wez: number): boolean {
  const path = shortestPath(attacker, target);
  return path.some((node) => distance(defender, node) <= wez);
}

export function ownBand1(side: Side): Loc {
  return side === "US" ? "A" : "E";
}

export function ownAirbase(side: Side): Loc {
  return side === "US" ? "us_airbase" : "prc_airbase";
}

export function ownStandoff(side: Side): Loc {
  return side === "US" ? "us_standoff" : "prc_standoff";
}

export function isBand(loc: Loc): boolean {
  return loc === "A" || loc === "B" || loc === "C" || loc === "D" || loc === "E";
}

export const BANDS: Loc[] = ["A", "B", "C", "D", "E"];

export function allLocs(): Loc[] {
  return NODES.slice();
}

const LOC_SET = new Set<string>(NODES);

export function isLoc(value: string): value is Loc {
  return LOC_SET.has(value);
}

/** Labels from both sides, since the same column is US 1 and PRC 5. */
export function locLabel(loc: Loc): string {
  switch (loc) {
    case "us_standoff":
      return "US standoff";
    case "us_airbase":
      return "US airbase";
    case "us_cl":
      return "US contingency location";
    case "prc_airbase":
      return "PRC airbase";
    case "prc_standoff":
      return "PRC standoff";
    case "A":
      return "US band 1 · PRC band 5";
    case "B":
      return "US band 2 · PRC band 4";
    case "C":
      return "US band 3 · PRC band 3";
    case "D":
      return "US band 4 · PRC band 2";
    case "E":
      return "US band 5 · PRC band 1";
  }
}

export function locShort(loc: Loc, side?: Side): string {
  if (loc === "A" || loc === "B" || loc === "C" || loc === "D" || loc === "E") {
    const us = { A: 1, B: 2, C: 3, D: 4, E: 5 }[loc];
    const prc = 6 - us;
    if (side === "US") return `US band ${us}`;
    if (side === "PRC") return `PRC band ${prc}`;
    return `US ${us}/PRC ${prc}`;
  }
  return locLabel(loc).replace("contingency location", "CL");
}
