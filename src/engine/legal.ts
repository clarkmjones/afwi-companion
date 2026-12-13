import {
  ENABLER_BY_ID,
  ENABLERS,
  isCyberCard,
  isLongRangeMissile,
  isSofCard,
  isSpaceCard,
  POSTURE_BY_ID,
  SCENARIO_BY_ID,
  SQUADRON_BY_ID,
  SQUADRONS,
  TOKEN_BY_ID,
  spawnKind,
} from "./data";
import { chooseWeapon, rangeFor } from "./combat";
import { actorSide, countsAsSquadron, freeSquadron, who } from "./mutate";
import { BANDS, distance, inRange, isBand, locShort, ownAirbase, ownBand1, ownStandoff } from "./range";
import type { Game, Loc, Side, Target, Token } from "./types";
import { other } from "./types";

export function campaignAllowsSquadron(g: Game, cardId: number): string | null {
  const sc = SCENARIO_BY_ID[g.scenario];
  const sq = SQUADRON_BY_ID[cardId];
  const def = TOKEN_BY_ID[sq.token];
  if (g.scenario === "world" && (def.id === "B52" || def.id === "H6")) return "The World Watches bans long-range bombers.";
  if (g.scenario === "reserves" && (def.fifthGen || def.id === "B52" || def.id === "H6" || def.id === "ADA_LR")) {
    return "Reserves bans 5th-generation fighters, bombers, and PRC long-range ADA.";
  }
  const posture = g.posture[sq.side];
  if (posture && POSTURE_BY_ID[posture]?.flyingOnly && !sq.flying) return "Joint Operations squadrons must be flying units.";
  void sc;
  return null;
}

export function campaignAllowsEnabler(g: Game, cardId: number): string | null {
  const card = ENABLER_BY_ID[cardId];
  if (!card) return "Unknown card.";
  if (g.scenario === "world") {
    if (card.sof || isLongRangeMissile(cardId) || card.klass === "Missile") return "The World Watches bans SOF and long-range missiles.";
  }
  const posture = g.posture[card.side];
  if (posture && POSTURE_BY_ID[posture]?.plaafOnly && !card.plaaf) return "PLAAF posture: every enabler must be a PLAAF card.";
  return null;
}

export function squadronPickError(g: Game, side: Side, ids: number[]): string | null {
  const sc = SCENARIO_BY_ID[g.scenario];
  const posture = g.posture[side];
  if (!posture) return "Pick a posture first.";
  const p = POSTURE_BY_ID[posture];
  const unique = new Set(ids);
  if (unique.size !== ids.length) return "That squadron is already selected.";
  for (const id of ids) {
    const sq = SQUADRON_BY_ID[id];
    if (!sq || sq.side !== side) return "That squadron belongs to the other side.";
    if (g.squadrons.some((s) => s.cardId === id && s.destroyed)) return `${sq.name} was destroyed and is out for the campaign.`;
    const ban = campaignAllowsSquadron(g, id);
    if (ban) return ban;
    if (g.posturesUsed[side].includes(posture) && !p.repeat && g.ato > 1) return `${p.name} cannot be used again.`;
  }
  const forced = sc.forced[side];
  if (forced && !ids.includes(forced)) return `${SQUADRON_BY_ID[forced].name} is required in this scenario.`;
  const counting = ids.filter((id) => countsAsSquadron(posture, id)).length;
  const max = sc.sosShape ? 4 : p.squadrons;
  const min = sc.sosShape ? Math.min(3, max) : Math.max(1, max - 1);
  if (counting > max) return `That posture allows ${max} squadrons${ids.some((id) => freeSquadron(posture, id)) ? " plus the free cards" : ""}.`;
  if (counting < min) return `Bring at least ${min} squadron${min === 1 ? "" : "s"}.`;
  // Two B-52 cards share an inventory of 2, which is fine (1 each).
  return null;
}

export function enablerPickError(g: Game, side: Side, ids: number[]): string | null {
  const sc = SCENARIO_BY_ID[g.scenario];
  if (!sc.enablers) {
    return ids.length ? "This scenario uses no enablers." : null;
  }
  const posture = g.posture[side]!;
  const p = POSTURE_BY_ID[posture];
  const max = sc.sosShape ? 6 : p.enablers;
  let freePlarf = false;
  let counting = 0;
  for (const id of ids) {
    const card = ENABLER_BY_ID[id];
    if (!card || card.side !== side) return "That enabler belongs to the other side.";
    if (g.spentForever.includes(id)) return `${card.name} was already used and is out for the campaign.`;
    const ban = campaignAllowsEnabler(g, id);
    if (ban) return ban;
    if (p.freePlarf && card.plarf && !freePlarf) freePlarf = true;
    else counting++;
  }
  if (counting > max) return `You can take up to ${max} enablers${p.freePlarf ? " plus one free PLARF card" : ""}.`;
  if (new Set(ids).size !== ids.length) return "Duplicate enabler.";
  return null;
}

export function moveDestinations(_g: Game, t: Token): Loc[] {
  const def = TOKEN_BY_ID[t.type];
  if (t.winchester || t.onCard || t.suppressed || def.move <= 0) return [];
  const locs: Loc[] = [...BANDS];
  if (!def.bandsOnly && def.canLand) locs.push(ownAirbase(t.side));
  if (def.standoff) locs.push(ownStandoff(t.side));
  return locs.filter((loc) => loc !== t.loc && distance(t.loc, loc) <= def.move);
}

export function acquireTargets(g: Game, shooter: Token): Token[] {
  const def = TOKEN_BY_ID[shooter.type];
  if (def.acqRange == null || shooter.onCard || shooter.winchester || shooter.suppressed) return [];
  return g.tokens.filter((t) => {
    if (t.side === shooter.side || t.acquired) return false;
    if (t.onCard && t.type !== "ADA_US" && t.type !== "ADA_LR" && t.type !== "ADA_MR") return false;
    if (TOKEN_BY_ID[t.type].score === "ada" && t.onCard) return false;
    return inRange(shooter.loc, t.loc, def.acqRange!);
  });
}

export function shootTargets(g: Game, shooter: Token): { target: Target; weapon: "air" | "surf"; reason?: string }[] {
  const def = TOKEN_BY_ID[shooter.type];
  if (shooter.onCard || shooter.winchester || shooter.suppressed) return [];
  const out: { target: Target; weapon: "air" | "surf" }[] = [];
  const sqId = shooter.squadronCardId;
  for (const t of g.tokens) {
    if (t.side === shooter.side) continue;
    if (!t.acquired && TOKEN_BY_ID[t.type].aircraft) continue;
    if (!t.acquired && (TOKEN_BY_ID[t.type].ship || TOKEN_BY_ID[t.type].score === "ada")) continue;
    const weapon = chooseWeapon(shooter, { kind: "token", id: t.id }, t.type);
    if (typeof weapon !== "string") {
      const range = rangeFor(shooter, weapon, sqId, g);
      if (range != null && inRange(shooter.loc, t.loc, range)) out.push({ target: { kind: "token", id: t.id }, weapon });
    } else if (def.surfRange != null && (t.loc === ownStandoff(t.side)) && !shooter.surfSpent) {
      const range = rangeFor(shooter, "surf", sqId, g);
      if (range != null && inRange(shooter.loc, t.loc, range)) {
        // Surface attack into a standoff container damages that squadron card.
        if (t.squadronCardId) out.push({ target: { kind: "squadron", cardId: t.squadronCardId }, weapon: "surf" });
      }
    }
  }
  if (def.surfRange != null && !shooter.surfSpent) {
    const range = rangeFor(shooter, "surf", sqId, g)!;
    const enemy = other(shooter.side);
    const base = ownAirbase(enemy);
    if (inRange(shooter.loc, base, range)) {
      out.push({ target: { kind: "base", side: enemy, loc: base === "us_airbase" ? "us_airbase" : "prc_airbase" }, weapon: "surf" });
      for (const sq of g.squadrons.filter((s) => s.side === enemy && s.inPlay && !s.destroyed && s.home === "airbase")) {
        out.push({ target: { kind: "squadron", cardId: sq.cardId }, weapon: "surf" });
      }
    }
    if (enemy === "US" && inRange(shooter.loc, "us_cl", range)) {
      out.push({ target: { kind: "base", side: "US", loc: "us_cl" }, weapon: "surf" });
      for (const sq of g.squadrons.filter((s) => s.side === "US" && s.inPlay && !s.destroyed && s.home === "cl")) {
        out.push({ target: { kind: "squadron", cardId: sq.cardId }, weapon: "surf" });
      }
    }
  }
  // Dedupe squadron targets
  const seen = new Set<string>();
  return out.filter((o) => {
    const key = JSON.stringify(o.target);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function plausibleTheirSquadrons(g: Game): number[] {
  const side = other(g.ourSide);
  return SQUADRONS.filter((s) => s.side === side && !g.squadrons.some((row) => row.cardId === s.id && (row.destroyed || row.inPlay))).filter((s) => !campaignAllowsSquadron({ ...g, posture: { ...g.posture, [side]: g.posture[side] } }, s.id)).map((s) => s.id);
}

export function plausibleTheirEnablers(g: Game): number[] {
  const side = other(g.ourSide);
  const knownLeft = g.hand[side].filter((c) => !c.used && !c.sacrificed).map((c) => c.cardId);
  const pool = ENABLERS.filter((e) => e.side === side && !g.spentForever.includes(e.id) && !g.played.some((p) => p.cardId === e.id && p.ato === g.ato));
  const legal = pool.filter((e) => !campaignAllowsEnabler(g, e.id));
  if (g.theirUnknown <= 0 && knownLeft.length) return knownLeft.filter((id) => legal.some((e) => e.id === id));
  const ids = legal.map((e) => e.id);
  return [...knownLeft.filter((id) => ids.includes(id)), ...ids.filter((id) => !knownLeft.includes(id))];
}

export function ourTurnBlocked(g: Game): string | null {
  if (g.phase !== "play") return "The ATO is not in the turn loop.";
  if (g.pending) return "Finish the step on screen first.";
  if (g.active !== "us") return "It is their turn. Enter what they did.";
  return null;
}

export function canGenerate(g: Game): string | null {
  const block = ourTurnBlocked(g);
  if (block) return block;
  if (g.actions.activated) return "You already activated a squadron this turn.";
  if (g.actions.moved || g.actions.acquired || g.actions.shot) return "You already moved, acquired, or shot. That replaces activating a squadron.";
  return null;
}

export function canMas(g: Game): string | null {
  const block = ourTurnBlocked(g);
  if (block) return block;
  if (g.actions.activated) return "You activated a squadron this turn, so you cannot also move, acquire, or shoot.";
  return null;
}

export function canEnabler(g: Game): string | null {
  const block = ourTurnBlocked(g);
  if (block) return block;
  if (g.actions.enabler) return "Only one enabler on your turn.";
  return null;
}

export function relaunchable(g: Game): number[] {
  return g.squadrons
    .filter((s) => s.side === g.ourSide && s.inPlay && !s.destroyed && s.activated)
    .filter((s) => TOKEN_BY_ID[SQUADRON_BY_ID[s.cardId].token].fighter)
    .filter((s) => g.tokens.some((t) => t.squadronCardId === s.cardId && t.onCard && t.rtb && !t.suppressed))
    .map((s) => s.cardId);
}

export function bandChoicesForGenerate(side: Side, cardId: number): Loc[] | null {
  const spawn = spawnKind(SQUADRON_BY_ID[cardId].token);
  if (spawn === "front") return null;
  if (spawn === "airbase") return null;
  if (spawn === "front_or_standoff") return [ownBand1(side), ownStandoff(side)];
  return [...BANDS];
}

export function describeTarget(g: Game, target: Target): string {
  if (target.kind === "token") {
    const t = g.tokens.find((x) => x.id === target.id);
    return t ? `${TOKEN_BY_ID[t.type].name} at ${locShort(t.loc)}` : "token";
  }
  if (target.kind === "squadron") return SQUADRON_BY_ID[target.cardId]?.name ?? "squadron";
  if (target.kind === "infantry") return "Infantry Battalion";
  return target.loc === "us_cl" ? "US contingency location" : `${target.side} airbase`;
}

export function responseCards(g: Game, trigger: string): number[] {
  const have = (id: number) => g.hand[g.ourSide].some((c) => c.cardId === id && !c.used && !c.sacrificed);
  const ids: number[] = [];
  if (trigger === "sof" && g.ourSide === "US" && have(11)) ids.push(11);
  if (trigger === "space") {
    if (g.ourSide === "US" && have(32)) ids.push(32);
    if (g.ourSide === "PRC" && have(92)) ids.push(92);
    if (g.ourSide === "PRC" && have(93)) ids.push(93);
  }
  if (trigger === "cyber") {
    if (g.ourSide === "US" && have(23)) ids.push(23);
    if (g.ourSide === "PRC" && have(82)) ids.push(82);
  }
  if (trigger === "mobility" && g.ourSide === "PRC" && have(65)) ids.push(65);
  if (trigger === "base" && g.ourSide === "US") {
    if (have(38)) ids.push(38);
    if (have(39)) ids.push(39);
  }
  if (trigger === "hit" && g.ourSide === "US" && have(29)) ids.push(29);
  if (trigger === "md") {
    if (g.ourSide === "US" && have(29)) ids.push(29);
    if (g.ourSide === "PRC" && have(79)) ids.push(79);
  }
  if (trigger === "lost_aircraft" && g.ourSide === "US") {
    if (have(12)) ids.push(12);
    if (have(17)) ids.push(17);
  }
  if (trigger === "lost_card" && g.ourSide === "US" && have(18)) ids.push(18);
  if (trigger === "surface" && g.ourSide === "US" && have(13)) ids.push(13);
  if (trigger === "wiped" && g.ourSide === "PRC" && have(67)) ids.push(67);
  if (trigger === "uas" && g.ourSide === "PRC" && have(68)) ids.push(68);
  if (trigger === "sub") {
    if (g.ourSide === "US" && have(43)) ids.push(43);
    if (g.ourSide === "PRC" && have(89)) ids.push(89);
  }
  return ids;
}

export function theirPossibleResponse(g: Game, trigger: string): number[] {
  const side = other(g.ourSide);
  const maybe = (id: number) => {
    if (g.spentForever.includes(id)) return false;
    if (g.played.some((p) => p.cardId === id && p.ato === g.ato)) return false;
    if (ENABLER_BY_ID[id]?.side !== side) return false;
    if (g.theirUnknown <= 0) return g.hand[side].some((c) => c.cardId === id && !c.used);
    return true;
  };
  const ids: number[] = [];
  if (trigger === "sof" && maybe(11)) ids.push(11);
  if (trigger === "mobility" && maybe(65)) ids.push(65);
  if (trigger === "space") {
    if (maybe(32)) ids.push(32);
    if (maybe(92)) ids.push(92);
    if (maybe(93)) ids.push(93);
  }
  if (trigger === "cyber") {
    if (maybe(23)) ids.push(23);
    if (maybe(82)) ids.push(82);
  }
  if (trigger === "md") {
    if (maybe(29)) ids.push(29);
    if (maybe(79)) ids.push(79);
  }
  if (trigger === "sub") {
    if (maybe(43)) ids.push(43);
    if (maybe(89)) ids.push(89);
  }
  return ids;
}

export function triggerForOurCard(cardId: number): string | null {
  if (isSofCard(cardId)) return "sof";
  if (isSpaceCard(cardId)) return "space";
  if (isCyberCard(cardId)) return "cyber";
  if ([12, 16, 17, 18, 20, 38, 39].includes(cardId)) return "mobility";
  if (cardId === 43 || cardId === 89) return "sub";
  return null;
}

export function actorIs(g: Game, side: Side): boolean {
  return actorSide(g) === side && who(g, side) === g.active;
}

export function shipTargets(g: Game, victim: Side): Token[] {
  return g.tokens.filter((t) => t.side === victim && TOKEN_BY_ID[t.type].ship);
}

export function uasTargets(g: Game, victim: Side): Token[] {
  return g.tokens.filter((t) => t.side === victim && !t.onCard && (t.type === "ATK_US" || t.type === "ATK_PRC" || t.type === "RECON_US" || t.type === "RECON_PRC"));
}

export function unacquired(g: Game, victim: Side): Token[] {
  return g.tokens.filter((t) => t.side === victim && !t.acquired && !t.onCard);
}

export function isBandLoc(loc: Loc): boolean {
  return isBand(loc);
}

export { locShort };
