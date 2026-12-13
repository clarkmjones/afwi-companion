import { ENABLER_BY_ID, SQUADRON_BY_ID, TOKEN_BY_ID } from "./data";
import { acquireNeed, acquireSucceeds, attackOutcome, damageDiceCount, modeLabel, netMode, pAtLeast, pct, type WinchesterKind } from "./dice";
import { addBaseHits, destroyToken, hasEffect, hitSquadron, say, token } from "./mutate";
import { crossesWez, locShort, ownAirbase } from "./range";
import type { D4, Game, Loc, Pending, RollMode, Side, Target, Token } from "./types";

export type Weapon = "air" | "surf";

export function targetLoc(g: Game, target: Target): Loc | null {
  if (target.kind === "token") return token(g, target.id)?.loc ?? null;
  if (target.kind === "base") return target.loc;
  if (target.kind === "infantry") {
    const inf = g.effects.find((e) => e.id === "infantry" && e.side === target.side);
    return inf && inf.id === "infantry" ? inf.loc : null;
  }
  const sq = g.squadrons.find((s) => s.cardId === target.cardId);
  if (!sq) return null;
  return sq.home === "cl" ? "us_cl" : ownAirbase(sq.side);
}

export function targetSide(g: Game, target: Target): Side | null {
  if (target.kind === "token") return token(g, target.id)?.side ?? null;
  if (target.kind === "base" || target.kind === "infantry") return target.side;
  return SQUADRON_BY_ID[target.cardId]?.side ?? null;
}

export function shotKind(target: Target, weapon: Weapon): "air" | "surface" | "base" {
  if (target.kind === "base" || target.kind === "squadron" || target.kind === "infantry") return "base";
  return weapon === "air" ? "air" : "surface";
}

export function modifiers(g: Game, shooter: Token | null, shooterSide: Side, kind: "air" | "surface" | "base", target: Target): { adv: number; dis: number } {
  let adv = 0;
  let dis = 0;
  if (shooterSide === "US" && hasEffect(g, "us_attack_adv")) adv++;
  if (shooterSide === "US" && kind === "air" && hasEffect(g, "us_a2a_adv")) adv++;
  if (shooterSide === "PRC" && hasEffect(g, "prc_attack_dis")) dis++;
  if (shooterSide === "US" && hasEffect(g, "us_attack_dis")) dis++;
  if (shooterSide === "PRC" && kind === "base" && hasEffect(g, "prc_base_dis")) dis++;
  if (shooter?.type === "H6" && hasEffect(g, "h6_adv")) adv++;
  if (shooterSide === "PRC" && kind === "air" && hasEffect(g, "elite")) adv++;
  if (shooterSide === "PRC" && kind === "air" && hasEffect(g, "sma_a2a")) adv++;
  const tSide = targetSide(g, target);
  if (g.posture.US === 45 && kind === "base" && tSide === "US") dis++;
  if (shooter && shooterSide === "PRC") {
    const ec = g.tokens.find((t) => t.type === "EC130" && t.loc === shooter.loc);
    if (ec) dis++;
  }
  return { adv, dis };
}

export function acquireMode(g: Game, shooter: Token): RollMode {
  const dis = shooter.side === "PRC" && hasEffect(g, "prc_acquire_dis") ? 1 : 0;
  return netMode(0, dis);
}

export function mdOptions(g: Game, defender: Side, from: Loc, to: Loc): Token[] {
  return g.tokens.filter((t) => {
    if (t.side !== defender || t.onCard) return false;
    const def = TOKEN_BY_ID[t.type];
    if (!def.md) return false;
    if (def.airSalvos != null && t.airSalvosUsed >= def.airSalvos) return false;
    return crossesWez(t.loc, from, to, def.wez);
  });
}

export function chooseWeapon(shooter: Token, target: Target, victimType?: import("./types").TokenId): Weapon | string {
  const def = TOKEN_BY_ID[shooter.type];
  const airTarget = target.kind === "token" && victimType ? TOKEN_BY_ID[victimType].aircraft || TOKEN_BY_ID[victimType].score === "ada" : false;
  if (airTarget) {
    if (def.airRange == null) return `${def.name} has no air-to-air weapon.`;
    if (shooter.airSpent) return `${def.name} is Winchester for air-to-air.`;
    if (def.airSalvos != null && shooter.airSalvosUsed >= def.airSalvos) return `${def.name} has no air salvos left.`;
    return "air";
  }
  if (def.surfRange == null) return `${def.name} has no surface weapon for that target.`;
  if (shooter.surfSpent) return `${def.name} is Winchester for surface attack.`;
  if (def.surfSalvos != null && shooter.surfSalvosUsed >= def.surfSalvos) return `${def.name} has no surface salvos left.`;
  return "surf";
}

export function rangeFor(shooter: Token, weapon: Weapon, squadronCardId: number | null, g: Game): number | null {
  const def = TOKEN_BY_ID[shooter.type];
  let range = weapon === "air" ? def.airRange : def.surfRange;
  if (range == null) return null;
  if (weapon === "air" && squadronCardId && hasEffect(g, "munitions")) {
    const eff = g.effects.find((e) => e.id === "munitions");
    if (eff && eff.id === "munitions" && eff.cardId === squadronCardId && shooter.side === "PRC") range = Math.max(range, 4);
  }
  return range;
}

export function thresholdFor(shooter: Token, weapon: Weapon): number {
  const def = TOKEN_BY_ID[shooter.type];
  return (weapon === "air" ? def.airHit : def.surfHit) ?? 2;
}

export function winKind(shooter: Token, weapon: Weapon): WinchesterKind {
  void weapon;
  const def = TOKEN_BY_ID[shooter.type];
  if (def.win === "never") return "never";
  if (def.win === "uas") return "uas";
  if (def.win === "salvo") return "salvo";
  return "standard";
}

export function winchesterSentence(shooter: Token, weapon: Weapon): string {
  const def = TOKEN_BY_ID[shooter.type];
  if (def.win === "never") return `${def.name} never goes Winchester.`;
  if (def.win === "uas") return `Attack UAS goes Winchester only on a 1 or 2. A hit (3+) does not Winchester it.`;
  if (def.win === "salvo") return `A roll of 4 saves a salvo. Any other roll covers one ${weapon === "air" ? "air" : "surface"} salvo block.`;
  if (def.airRange != null && def.surfRange != null && def.win === "standard") {
    return `This weapon Winchesters on a roll below 4. The other weapon still works until it is spent too.`;
  }
  return `${def.name} goes Winchester on a roll below 4. Only a 4 stays fully armed.`;
}

function bagNum(bag: Pending["bag"], key: string): number {
  const v = bag[key];
  return typeof v === "number" ? v : Number(v ?? 0);
}

export function putShot(g: Game, args: {
  by: "us" | "them";
  shooterId: string;
  target: Target;
  weapon: Weapon;
  from: Loc;
  auto?: boolean;
  sof?: boolean;
  unblockable?: boolean;
  source: string;
}): void {
  const shooter = token(g, args.shooterId);
  if (!shooter) return;
  const to = targetLoc(g, args.target);
  if (!to) return;
  const kind = shotKind(args.target, args.weapon);
  const mods = modifiers(g, shooter, shooter.side, kind, args.target);
  const mode = netMode(mods.adv, mods.dis);
  const threshold = thresholdFor(shooter, args.weapon);
  const def = TOKEN_BY_ID[shooter.type];
  const exploding = args.weapon === "surf" && def.exploding;
  const tSide = targetSide(g, args.target)!;
  g.pending = {
    kind: "die",
    who: args.by,
    mode,
    op: "hit_roll",
    prompt: args.auto
      ? "Forward Observers makes this an automatic hit. No attack roll."
      : `${args.source} needs ${threshold}+ to hit. Roll ${modeLabel(mode)}.`,
    detail: `${winchesterSentence(shooter, args.weapon)} Hit chance ${pct(pAtLeast(threshold, mode))} (${pct(pAtLeast(threshold, "normal"))} on a normal die). ${damageDiceCount() === 1 ? "If it explodes, damage is one plain D4 — missile defense and advantage do not touch that die." : ""}`,
    bag: {
      by: args.by,
      shooterId: args.shooterId,
      weapon: args.weapon,
      targetKind: args.target.kind,
      targetId: args.target.kind === "token" ? args.target.id : "",
      targetCard: args.target.kind === "squadron" ? args.target.cardId : 0,
      targetSide: tSide,
      targetLoc: to,
      threshold,
      exploding: exploding ? 1 : 0,
      win: winKind(shooter, args.weapon),
      auto: args.auto ? 1 : 0,
      sof: args.sof ? 1 : 0,
      unblockable: args.unblockable ? 1 : 0,
      source: args.source,
      from: args.from,
      adv: mods.adv,
      dis: mods.dis,
    },
    options: [],
  };
  if (args.auto) {
    // Still show a confirm die pad? Auto hit skips the attack roll. Use a synthetic roll of 4 so salvo/winchester logic sees auto via bag.auto.
    g.pending.kind = "die";
    g.pending.prompt = "Forward Observers: the strike hits and this aircraft does not go Winchester. Tap any die to roll damage, or confirm.";
    g.pending.op = "hit_roll";
  }
}

export function maybeMdThenShot(g: Game, args: Parameters<typeof putShot>[1] & { defender: Side }): void {
  if (args.unblockable) {
    putShot(g, args);
    return;
  }
  const to = targetLoc(g, args.target);
  if (!to) return;
  const options = mdOptions(g, args.defender, args.from, to);
  if (options.length === 0) {
    putShot(g, args);
    return;
  }
  const ours = args.defender === g.ourSide;
  g.pending = {
    kind: "md",
    who: ours ? "us" : "them",
    op: "md_then_shot",
    prompt: ours
      ? "Declare missile defense before they roll?"
      : "Did they declare missile defense before you roll?",
    detail: "Missile defense makes the hit roll disadvantaged only. Damage is still one plain D4. A ship spends one air salvo. ADA spends nothing.",
    options: [
      ...options.map((t) => ({
        id: t.id,
        label: TOKEN_BY_ID[t.type].name,
        detail: `${locShort(t.loc)} · WEZ ${TOKEN_BY_ID[t.type].wez}${TOKEN_BY_ID[t.type].airSalvos != null ? ` · air salvos left ${TOKEN_BY_ID[t.type].airSalvos! - t.airSalvosUsed}` : ""}`,
      })),
      { id: "no", label: ours ? "Don't defend" : "They did not defend", detail: "The hit roll stays as it is." },
    ],
    bag: {
      by: args.by,
      shooterId: args.shooterId,
      weapon: args.weapon,
      targetKind: args.target.kind,
      targetId: args.target.kind === "token" ? args.target.id : "",
      targetCard: args.target.kind === "squadron" ? args.target.cardId : 0,
      targetSide: targetSide(g, args.target) ?? "US",
      targetLoc: to,
      from: args.from,
      source: args.source,
      sof: args.sof ? 1 : 0,
      unblockable: 0,
      auto: args.auto ? 1 : 0,
    },
  };
}

export function rebuildTarget(bag: Pending["bag"]): Target {
  const kind = String(bag.targetKind);
  if (kind === "token") return { kind: "token", id: String(bag.targetId) };
  if (kind === "squadron") return { kind: "squadron", cardId: bagNum(bag, "targetCard") };
  if (kind === "infantry") return { kind: "infantry", side: String(bag.targetSide) as Side };
  const side = String(bag.targetSide) as Side;
  const loc = String(bag.targetLoc) as "us_airbase" | "us_cl" | "prc_airbase";
  return { kind: "base", side, loc };
}

export function applyMdChoice(g: Game, id: string | null): void {
  const bag = g.pending?.bag ?? {};
  let extraDis = 0;
  if (id && id !== "no") {
    const t = token(g, id);
    if (t) {
      const def = TOKEN_BY_ID[t.type];
      if (def.airSalvos != null) t.airSalvosUsed += 1;
      extraDis = 1;
      say(g, `${def.name} declares missile defense${def.airSalvos != null ? " and spends one air salvo" : ""}. The hit roll is at disadvantage. Damage will still be a single D4.`);
      noteIfShipEmpty(g, t);
    }
  }
  const shooter = token(g, String(bag.shooterId));
  const target = rebuildTarget(bag);
  if (!shooter) {
    g.pending = null;
    return;
  }
  const weapon = String(bag.weapon) as Weapon;
  const kind = shotKind(target, weapon);
  const mods = modifiers(g, shooter, shooter.side, kind, target);
  const mode = netMode(mods.adv, mods.dis + extraDis);
  const threshold = thresholdFor(shooter, weapon);
  const exploding = weapon === "surf" && TOKEN_BY_ID[shooter.type].exploding;
  g.pending = {
    kind: "die",
    who: String(bag.by) as "us" | "them",
    mode,
    op: "hit_roll",
    prompt: `${bag.source} needs ${threshold}+ to hit. Roll ${modeLabel(mode)}.`,
    detail: `${winchesterSentence(shooter, weapon)} Hit chance ${pct(pAtLeast(threshold, mode))}. ${exploding ? "On a hit, roll one more D4 for damage. That die ignores advantage, disadvantage, and missile defense." : "A hit does 1 damage."}`,
    bag: { ...bag, threshold, exploding: exploding ? 1 : 0, win: winKind(shooter, weapon), auto: bag.auto ?? 0 },
  };
}

function noteIfShipEmpty(g: Game, t: Token): void {
  const def = TOKEN_BY_ID[t.type];
  const airOut = def.airSalvos == null || t.airSalvosUsed >= def.airSalvos;
  const surfOut = def.surfSalvos == null || t.surfSalvosUsed >= (def.surfSalvos ?? 0);
  if (def.win === "salvo" && airOut && surfOut) {
    t.winchester = true;
    say(g, `${def.name} has every salvo covered. It leaves at the start of their next turn and, if it came from an enabler, scores nothing.`);
  }
}

export function spendWeapon(g: Game, shooter: Token, weapon: Weapon, outcome: { winchester: boolean; salvoSpent: boolean }): void {
  const def = TOKEN_BY_ID[shooter.type];
  if (def.win === "salvo") {
    if (outcome.salvoSpent) {
      if (weapon === "air") shooter.airSalvosUsed += 1;
      else shooter.surfSalvosUsed += 1;
    }
    noteIfShipEmpty(g, shooter);
    return;
  }
  if (def.win === "never") return;
  if (def.win === "uas") {
    if (outcome.winchester) shooter.winchester = true;
    return;
  }
  // Standard, including multi-role (both weapons).
  if (!outcome.winchester) return;
  if (def.airRange != null && def.surfRange != null) {
    if (weapon === "air") shooter.airSpent = true;
    else shooter.surfSpent = true;
    if (shooter.airSpent && shooter.surfSpent) shooter.winchester = true;
    return;
  }
  shooter.winchester = true;
  if (weapon === "air") shooter.airSpent = true;
  else shooter.surfSpent = true;
}

export function resolveHit(g: Game, roll: D4): void {
  const p = g.pending;
  if (!p) return;
  const bag = p.bag;
  const auto = bagNum(bag, "auto") === 1;
  const threshold = bagNum(bag, "threshold");
  const win = String(bag.win) as WinchesterKind;
  const outcome = attackOutcome({ roll: auto ? 4 : roll, threshold, winchester: win, autoHit: auto });
  const shooter = token(g, String(bag.shooterId));
  const weapon = String(bag.weapon) as Weapon;
  if (shooter) {
    if (shooter.side === "PRC" && shotKind(rebuildTarget(bag), weapon) === "air") {
      g.effects = g.effects.filter((e) => e.id !== "elite" && e.id !== "sma_a2a");
    }
    spendWeapon(g, shooter, weapon, outcome);
  }
  const source = String(bag.source);
  if (!outcome.hit) {
    say(g, `${source} rolls ${roll}. Miss — needed ${threshold}+. ${shooter && shooter.winchester ? `${TOKEN_BY_ID[shooter.type].name} is Winchester and will return at the start of that side's turn.` : ""}`);
    g.pending = null;
    g.actions.shot = true;
    return;
  }
  // Air Launched Decoy can cancel a PRC hit against US, if we hold it and they are shooting us.
  const byThem = String(bag.by) === "them";
  if (byThem && g.ourSide === "US" && holdingDecoy(g) && bagNum(bag, "decoyAsked") !== 1) {
    g.pending = {
      ...p,
      kind: "response",
      op: "decoy_hit",
      prompt: "They rolled a hit. Play Air Launched Decoy to cancel it?",
      detail: "The attack roll still stands for Winchester. Decoy erases the hit, so there is no damage.",
      options: [{ id: "29", label: "Play Air Launched Decoy", detail: "Cancel the hit." }, { id: "no", label: "Let the hit stand" }],
      bag: { ...bag, hitRoll: roll },
    };
    return;
  }
  continueAfterHit(g, roll);
}

function holdingDecoy(g: Game): boolean {
  return g.hand[g.ourSide].some((c) => c.cardId === 29 && !c.used && !c.sacrificed);
}

export function continueAfterHit(g: Game, roll: number): void {
  const p = g.pending;
  if (!p) return;
  const bag: Pending["bag"] = { ...p.bag, hitRoll: roll };
  const exploding = bagNum(bag, "exploding") === 1;
  const target = rebuildTarget(bag);
  const baseish = target.kind !== "token";
  if (exploding || baseish) {
    g.pending = {
      kind: "die",
      who: String(bag.by) as "us" | "them",
      mode: "normal",
      op: "damage_roll",
      prompt: "Hit. Roll 1 D4 for damage.",
      detail: "This damage die is never rolled at advantage or disadvantage. Missile defense does not apply to it.",
      bag,
    };
    g.actions.shot = true;
    return;
  }
  // Flat 1 damage on a token.
  applyFlatOrAllocated(g, bag, 1);
}

export function resolveDamage(g: Game, roll: D4): void {
  const bag = g.pending?.bag ?? {};
  const target = rebuildTarget(bag);
  if (target.kind === "token") {
    applyFlatOrAllocated(g, bag, 1);
    say(g, `${bag.source} hits. Damage roll ${roll}. The token only has one hit box, so it is destroyed. (Exploding pips above 1 do not splash off a single token.)`);
    return;
  }
  // Ask to cancel damage if we hold Red Horse / Resilient Bases and they struck our base.
  const byThem = String(bag.by) === "them";
  const tSide = String(bag.targetSide) as Side;
  if (byThem && tSide === g.ourSide && g.ourSide === "US" && bagNum(bag, "horseAsked") !== 1) {
    const cards = [38, 39].filter((id) => g.hand.US.some((c) => c.cardId === id && !c.used && !c.sacrificed));
    if (cards.length) {
      g.pending = {
        kind: "response",
        who: "us",
        op: "cancel_damage",
        prompt: `They hit your base for ${roll} damage. Cancel it?`,
        detail: "Red Horse and Resilient Bases erase the whole attack after the damage roll. It still 'hit', but no cubes are placed. Hypersonic is unblockable by missile defense, and these cards still stop it.",
        options: cards.map((id) => ({ id: String(id), label: `Play ${ENABLER_BY_ID[id].name}`, detail: ENABLER_BY_ID[id].effect })),
        bag: { ...bag, damage: roll },
        min: 0,
        max: 1,
      };
      g.pending.options!.push({ id: "no", label: "Take the damage" });
      return;
    }
  }
  startAllocate(g, { ...bag, damage: roll }, roll);
}

export function applyFlatOrAllocated(g: Game, bag: Pending["bag"], hits: number): void {
  const target = rebuildTarget(bag);
  const attacker: Side = token(g, String(bag.shooterId))?.side ?? (String(bag.by) === "us" ? g.ourSide : (g.ourSide === "US" ? "PRC" : "US"));
  if (target.kind === "token") {
    const t = token(g, target.id);
    if (t) {
      const name = TOKEN_BY_ID[t.type].name;
      destroyToken(g, t, "shot", attacker);
      say(g, `${bag.source} destroys the ${name}. Give that token to the shooter for victory points.`);
    }
  }
  g.pending = null;
  g.actions.shot = true;
  void hits;
}

export function startAllocate(g: Game, bag: Pending["bag"], hits: number): void {
  const target = rebuildTarget(bag);
  const side = String(bag.targetSide) as Side;
  const loc = String(bag.targetLoc) as Loc;
  const sof = bagNum(bag, "sof") === 1;
  const infantry = g.effects.find((e) => e.id === "infantry" && e.side === side && e.loc === loc);
  const shield = sof && Boolean(infantry);
  const options: Pending["options"] = [];
  const baseRoom = Math.max(0, 3 - g.baseHits.filter((b) => b.victim === side).reduce((s, b) => s + b.n, 0));
  if (baseRoom > 0 && (loc === "us_airbase" || loc === "prc_airbase")) {
    options.push({ id: "base", label: "Airbase VP boxes", detail: `${baseRoom} empty. Each box is 1 VP and does not hurt squadrons.`, max: baseRoom });
  }
  if (!shield) {
    for (const sq of g.squadrons.filter((s) => s.side === side && s.inPlay && !s.destroyed && (s.home === "cl" ? loc === "us_cl" : loc === ownAirbase(side)))) {
      const room = 2 - sq.damage;
      if (room > 0) options.push({ id: `sq:${sq.cardId}`, label: SQUADRON_BY_ID[sq.cardId].name, detail: `${sq.damage}/2 damage. Two hits destroy the card and tokens still on it.`, max: room });
    }
    for (const t of g.tokens.filter((t) => t.side === side && (t.onCard || t.loc === loc) && (loc === ownAirbase(side) || loc === "us_cl" || t.loc === loc))) {
      if (t.loc !== loc && !t.onCard) continue;
      if (target.kind === "squadron" && t.squadronCardId !== target.cardId && t.onCard) continue;
      options.push({ id: `tk:${t.id}`, label: `${TOKEN_BY_ID[t.type].name}${t.onCard ? " (on the card)" : ""}`, detail: "One hit destroys it.", max: 1 });
    }
  } else {
    options.push({ id: "note", label: "Infantry is shielding squadrons from this SOF attack", detail: "You can still mark airbase boxes or shoot the infantry card.", max: 0 });
  }
  if (infantry && infantry.id === "infantry") {
    const room = 2 - infantry.damage;
    if (room > 0) options.push({ id: "infantry", label: "Infantry Battalion card", detail: `${infantry.damage}/2 damage.`, max: room });
  }
  // A direct squadron-only standoff attack still offers that card first, but allocation is the Annex A rule for base strikes.
  g.pending = {
    kind: "allocate",
    who: String(bag.by) as "us" | "them",
    op: "allocate",
    hits,
    prompt: `Place ${hits} damage on the ${loc === "us_cl" ? "contingency location" : "airbase"}.`,
    detail: shield
      ? "Infantry Battalion stops SOF from damaging squadrons here. Extra damage can still go on the VP boxes."
      : "You choose where uncancelled damage lands. It cannot jump between the airbase and the contingency location. A squadron card dies at 2 hits.",
    options,
    bag: { ...bag, damage: hits },
  };
  g.actions.shot = true;
}

export function applyAllocation(g: Game, picks: { id: string; n: number }[]): string | null {
  const bag = g.pending?.bag ?? {};
  const hits = bagNum(bag, "damage");
  const sum = picks.reduce((s, p) => s + p.n, 0);
  if (sum !== hits) return `Assign all ${hits} damage. You assigned ${sum}.`;
  const attacker: Side = token(g, String(bag.shooterId))?.side ?? (String(bag.by) === "us" ? g.ourSide : otherSide(g));
  const victim = String(bag.targetSide) as Side;
  const bits: string[] = [];
  for (const pick of picks) {
    if (pick.n <= 0 || pick.id === "note") continue;
    if (pick.id === "base") {
      addBaseHits(g, victim, pick.n);
      bits.push(`${pick.n} on the airbase VP boxes (+${pick.n} VP)`);
    } else if (pick.id === "infantry") {
      const inf = g.effects.find((e) => e.id === "infantry" && e.side === victim);
      if (inf && inf.id === "infantry") {
        inf.damage += pick.n;
        bits.push(`${pick.n} on Infantry Battalion (${inf.damage}/2)`);
        if (inf.damage >= 2) {
          g.effects = g.effects.filter((e) => e !== inf);
          bits.push("Infantry Battalion is destroyed");
        }
      }
    } else if (pick.id.startsWith("sq:")) {
      const cardId = Number(pick.id.slice(3));
      const used = hitSquadron(g, cardId, pick.n, attacker);
      const row = g.squadrons.find((s) => s.cardId === cardId);
      bits.push(`${used} on ${SQUADRON_BY_ID[cardId].name}${row?.destroyed ? " — squadron destroyed" : ` (${row?.damage ?? 0}/2)`}`);
    } else if (pick.id.startsWith("tk:")) {
      const t = token(g, pick.id.slice(3));
      if (t && pick.n > 0) {
        const name = TOKEN_BY_ID[t.type].name;
        destroyToken(g, t, "base damage", attacker);
        bits.push(`${name} destroyed`);
      }
    }
  }
  say(g, `${bag.source} damage: ${bits.join("; ") || "no effect"}.`);
  g.pending = null;
  g.actions.shot = true;
  return null;
}

function otherSide(g: Game): Side {
  return g.ourSide === "US" ? "PRC" : "US";
}

export function acquireSentence(shooter: Token, target: Token, mode: RollMode): { need: number; text: string; odds: string } {
  const sdef = TOKEN_BY_ID[shooter.type];
  const tdef = TOKEN_BY_ID[target.type];
  const need = acquireNeed(tdef.av, sdef.acqBonus);
  const one = pAtLeast(need, mode);
  const rolls = sdef.acqRolls;
  const combined = rolls > 1 ? 1 - Math.pow(1 - one, rolls) : one;
  const odds = `${pct(one)} each roll${rolls > 1 ? `, about ${pct(combined)} if you use all ${rolls} rolls on this token` : ""}`;
  const text = `${sdef.name} needs ${Math.max(1, need)}+ ${sdef.acqBonus ? `(the die gets +${sdef.acqBonus}, and ${tdef.name} is acquired on ${tdef.av}+)` : `to acquire ${tdef.name} (hidden value ${tdef.av})`}. ${mode !== "normal" ? `Roll at ${mode}.` : ""}`;
  return { need: Math.max(1, need), text, odds };
}

export function resolveAcquire(g: Game, roll: D4, shooterId: string, targetId: string): boolean {
  const shooter = token(g, shooterId);
  const target = token(g, targetId);
  if (!shooter || !target) return false;
  const sdef = TOKEN_BY_ID[shooter.type];
  const tdef = TOKEN_BY_ID[target.type];
  const ok = acquireSucceeds(roll, sdef.acqBonus, tdef.av);
  if (ok) {
    target.acquired = true;
    say(g, `Roll ${roll}${sdef.acqBonus ? ` + ${sdef.acqBonus}` : ""} meets ${tdef.av}. Flip the ${tdef.name} face up. It stays visible for the rest of the ATO.`);
  } else {
    say(g, `Roll ${roll}${sdef.acqBonus ? ` + ${sdef.acqBonus}` : ""} is short of ${tdef.av}. ${tdef.name} stays face down.`);
  }
  return ok;
}
