import type { D4, RollMode } from "./types";

/** Cyber access values printed on the board: 0→1 needs 2, 1→2 needs 3, 2→3 needs 4, 3→4 needs 4. */
export const CYBER_ACCESS: Record<number, number> = { 0: 2, 1: 3, 2: 4, 3: 4 };

export function cyberAccess(rate: number): number | null {
  if (rate >= 4) return null;
  return CYBER_ACCESS[rate] ?? null;
}

/** Raise cyber if the kept die meets the access value. Rate 4 wins the campaign immediately. */
export function applyCyberRoll(rate: number, roll: number): { rate: number; raised: boolean; instantWin: boolean } {
  const need = cyberAccess(rate);
  if (need == null) return { rate, raised: false, instantWin: rate >= 4 };
  if (roll >= need) {
    const next = rate + 1;
    return { rate: next, raised: true, instantWin: next >= 4 };
  }
  return { rate, raised: false, instantWin: false };
}

/**
 * Advantage and disadvantage cancel one-for-one.
 * Extra copies do not add dice — the roll is still one D4, or two D4 keeping high or low.
 */
export function netMode(advantage: number, disadvantage: number): RollMode {
  const net = advantage - disadvantage;
  if (net > 0) return "advantage";
  if (net < 0) return "disadvantage";
  return "normal";
}

export function keepDie(a: D4, b: D4 | null, mode: RollMode): D4 {
  if (mode === "normal" || b == null) return a;
  return (mode === "advantage" ? Math.max(a, b) : Math.min(a, b)) as D4;
}

/** P(kept die >= need). need <= 1 is certain; need > 4 is impossible. */
export function pAtLeast(need: number, mode: RollMode): number {
  if (need <= 1) return 1;
  if (need > 4) return 0;
  const faces: D4[] = [1, 2, 3, 4];
  if (mode === "normal") return faces.filter((f) => f >= need).length / 4;
  let ok = 0;
  for (const a of faces) {
    for (const b of faces) {
      const kept = mode === "advantage" ? Math.max(a, b) : Math.min(a, b);
      if (kept >= need) ok++;
    }
  }
  return ok / 16;
}

export function pct(p: number): string {
  return `${Math.round(p * 100)}%`;
}

/** Acquisition succeeds on roll + bonus >= the target's hidden value (equal or higher). */
export function acquireSucceeds(roll: number, bonus: number, acquisitionValue: number): boolean {
  return roll + bonus >= acquisitionValue;
}

export function acquireNeed(acquisitionValue: number, bonus: number): number {
  return acquisitionValue - bonus;
}

export function hitSucceeds(roll: number, threshold: number): boolean {
  return roll >= threshold;
}

export type WinchesterKind = "standard" | "uas" | "never" | "salvo";

/**
 * Standard tokens go Winchester when the kept attack roll is less than 4.
 * Attack UAS (infinity) go Winchester only on a 1 or 2 — a hit never Winchesters them.
 * ADA never does. Ships spend a salvo on any roll other than 4.
 */
export function attackOutcome(args: {
  roll: number;
  threshold: number;
  winchester: WinchesterKind;
  /** Forward Observers: the strike hits and the aircraft does not go Winchester. */
  autoHit?: boolean;
}): { hit: boolean; winchester: boolean; salvoSpent: boolean } {
  if (args.autoHit) return { hit: true, winchester: false, salvoSpent: false };
  const hit = hitSucceeds(args.roll, args.threshold);
  if (args.winchester === "never") return { hit, winchester: false, salvoSpent: false };
  if (args.winchester === "uas") {
    // A successful hit never Winchesters an Attack UAS. Rolls of 1–2 miss and Winchester.
    return { hit, winchester: args.roll <= 2, salvoSpent: false };
  }
  if (args.winchester === "salvo") {
    return { hit, winchester: false, salvoSpent: args.roll !== 4 };
  }
  return { hit, winchester: args.roll < 4, salvoSpent: false };
}

/** Damage is always a single unmodified D4, even if the hit roll had advantage or disadvantage. */
export function damageDiceCount(): number {
  return 1;
}

export function modeLabel(mode: RollMode): string {
  if (mode === "advantage") return "advantage — roll 2 D4 and tap the higher one";
  if (mode === "disadvantage") return "disadvantage — roll 2 D4 and tap the lower one";
  return "a normal D4";
}

export function rollVirtual(mode: RollMode): { kept: D4; dice: D4[] } {
  const one = (): D4 => ((crypto.getRandomValues(new Uint32Array(1))[0]! % 4) + 1) as D4;
  if (mode === "normal") {
    const a = one();
    return { kept: a, dice: [a] };
  }
  const a = one();
  const b = one();
  return { kept: keepDie(a, b, mode), dice: [a, b] };
}
