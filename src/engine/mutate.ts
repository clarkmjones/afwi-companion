import { ATTRITION, ENABLER_BY_ID, POSTURE_BY_ID, SCENARIO_BY_ID, SQUADRON_BY_ID, STANDARD, TOKEN_BY_ID, spawnKind, tokenGenerating } from "./data";
import { ownAirbase, ownBand1, ownStandoff } from "./range";
import type { Effect, Game, Grave, Loc, LogLine, ScenarioId, Side, Token, TokenId } from "./types";
import { emptyActions, other } from "./types";

export function actorSide(g: Game): Side {
  return g.active === "us" ? g.ourSide : other(g.ourSide);
}

export function who(g: Game, side: Side): "us" | "them" {
  return side === g.ourSide ? "us" : "them";
}

export function freshGame(): Game {
  const z = { US: 1, PRC: 1 } as Record<Side, number>;
  return {
    phase: "title",
    scenario: "sos",
    ourSide: "US",
    ato: 1,
    atoLimit: 2,
    turn: 1,
    active: "us",
    ato1First: null,
    firstThisAto: null,
    consecutivePasses: 0,
    cyber: { ...z },
    intel: { US: "normal", PRC: "normal" },
    mission: { US: null, PRC: null },
    theirMissionHidden: false,
    posture: { US: null, PRC: null },
    posturesUsed: { US: [], PRC: [] },
    squadrons: [],
    tokens: [],
    graveyard: [],
    kills: [],
    baseHits: [],
    hand: { US: [], PRC: [] },
    spentForever: [],
    theirUnknown: 6,
    theirHandCount: 0,
    theirVisible: [],
    theirSquadronCount: 4,
    played: [],
    activated: [],
    effects: [],
    actions: emptyActions(),
    pending: null,
    lastOpponent: null,
    log: [],
    seq: 1,
    error: null,
    narration: "C-45 AFWI APOCALYPSE DESTRUCTION BOT FTALTAD. This phone coaches only your team. The board, cards, and dice stay on the table.",
    winner: null,
    winReason: null,
    navalAtEnd: [],
    cyberAtEnd: [],
    eoHand: [],
    ruleOfLaw: [],
    enablerTokensThisTurn: 0,
    tieRolls: { US: [], PRC: [] },
    coach: true,
    sacMod: { US: 0, PRC: 0 },
    initRoll: { US: null, PRC: null },
    intelRoll: { US: null, PRC: null },
    intelNeedSeen: 0,
    intelNeedShown: 0,
    cyberRoller: null,
    decisions: [],
  };
}

export function say(g: Game, text: string): void {
  const line: LogLine = { id: g.seq++, ato: g.ato, turn: g.turn, text };
  g.log.push(line);
  if (g.log.length > 250) g.log.splice(0, g.log.length - 250);
  g.narration = text;
}

export function noteDecision(g: Game, text: string): void {
  g.decisions.push(`ATO ${g.ato}: ${text}`);
  if (g.decisions.length > 40) g.decisions.shift();
}

export function hasEffect(g: Game, id: Effect["id"]): boolean {
  return g.effects.some((e) => e.id === id);
}

export function liveOf(g: Game, type: TokenId): number {
  return g.tokens.filter((t) => t.type === type).length;
}

export function deadOf(g: Game, type: TokenId): number {
  return g.graveyard.filter((t) => t.type === type).length;
}

export function available(g: Game, type: TokenId): number {
  return TOKEN_BY_ID[type].inventory - liveOf(g, type) - deadOf(g, type);
}

export function token(g: Game, id: string): Token | undefined {
  return g.tokens.find((t) => t.id === id);
}

export function makeToken(g: Game, args: Omit<Token, "id">): Token {
  const t: Token = { ...args, id: `t${g.seq++}` };
  g.tokens.push(t);
  return t;
}

export function homeLoc(side: Side, home: "airbase" | "cl"): Loc {
  if (home === "cl") return "us_cl";
  return ownAirbase(side);
}

export function spawnLocFor(side: Side, cardId: number, requested?: Loc): Loc | string {
  const sq = SQUADRON_BY_ID[cardId];
  const def = TOKEN_BY_ID[sq.token];
  const spawn = spawnKind(sq.token);
  const front = ownBand1(side);
  const stand = ownStandoff(side);
  if (spawn === "front") {
    if (requested && requested !== front) return `${def.name} tokens generate on your first band only (${front === "A" ? "US band 1" : "PRC band 1"}).`;
    return front;
  }
  if (spawn === "front_or_standoff") {
    if (!requested) return "choose";
    if (requested !== front && requested !== stand) return `${def.name} generates on the first band or in standoff.`;
    return requested;
  }
  if (spawn === "airbase") return ownAirbase(side);
  if (!requested) return "choose";
  if (requested !== "A" && requested !== "B" && requested !== "C" && requested !== "D" && requested !== "E") {
    return "Pick a range band.";
  }
  return requested;
}

export function onGroundLoc(loc: Loc, onCard: boolean): boolean {
  if (onCard) return true;
  return loc === "us_airbase" || loc === "prc_airbase" || loc === "us_cl";
}

export function destroyToken(g: Game, t: Token, reason: string, attacker: Side): void {
  const def = TOKEN_BY_ID[t.type];
  const onGround = onGroundLoc(t.loc, t.onCard) || t.loc === "us_airbase" || t.loc === "prc_airbase" || t.loc === "us_cl";
  const grave: Grave = {
    id: t.id,
    type: t.type,
    side: t.side,
    ato: g.ato,
    onGround: t.onCard || t.loc === ownAirbase(t.side) || t.loc === "us_cl",
    reason,
    squadronCardId: t.squadronCardId,
  };
  g.graveyard.push(grave);
  g.tokens = g.tokens.filter((x) => x.id !== t.id);
  // Enabler tokens that are removed without being shot do not score. Callers that remove unharmed should not use this.
  g.kills.push({
    ato: g.ato,
    victim: t.side,
    kind: def.score,
    onGround: grave.onGround,
    air: def.aircraft,
    label: def.name,
  });
  void attacker;
  void onGround;
}

export function removeUnscored(g: Game, t: Token): void {
  g.tokens = g.tokens.filter((x) => x.id !== t.id);
}

export function destroySquadron(g: Game, cardId: number, attacker: Side): void {
  const sq = g.squadrons.find((s) => s.cardId === cardId && s.side !== attacker);
  const owner = SQUADRON_BY_ID[cardId].side;
  const row = g.squadrons.find((s) => s.cardId === cardId && s.side === owner);
  if (!row || row.destroyed) return;
  row.destroyed = true;
  row.damage = 2;
  row.inPlay = false;
  g.kills.push({
    ato: g.ato,
    victim: owner,
    kind: "squadron",
    onGround: true,
    air: false,
    label: SQUADRON_BY_ID[cardId].name,
  });
  const sitting = g.tokens.filter((t) => t.squadronCardId === cardId && t.onCard);
  for (const t of sitting) destroyToken(g, t, "squadron card destroyed", attacker);
  void sq;
}

/** Apply hits to a squadron card. Two hits destroy it and every token still on the card. */
export function hitSquadron(g: Game, cardId: number, hits: number, attacker: Side): number {
  const owner = SQUADRON_BY_ID[cardId].side;
  const row = g.squadrons.find((s) => s.cardId === cardId && s.side === owner);
  if (!row || row.destroyed || hits <= 0) return 0;
  const room = 2 - row.damage;
  const used = Math.min(room, hits);
  row.damage += used;
  if (row.damage >= 2) destroySquadron(g, cardId, attacker);
  return used;
}

export function addBaseHits(g: Game, victim: Side, n: number): void {
  if (n <= 0) return;
  const prev = g.baseHits.filter((b) => b.victim === victim).reduce((s, b) => s + b.n, 0);
  const room = Math.max(0, 3 - prev);
  const used = Math.min(room, n);
  if (used <= 0) return;
  g.baseHits.push({ ato: g.ato, victim, n: used });
}

export function sideName(side: Side): string {
  return side === "US" ? "US" : "PRC";
}

export function postureId(side: Side, scenario: ScenarioId): number {
  return STANDARD[side];
  void scenario;
}

export function defaultMission(side: Side): number {
  return ATTRITION[side];
}

export function scenarioLocks(scenario: ScenarioId): boolean {
  return SCENARIO_BY_ID[scenario].sosShape;
}

/** A card left the opponent's hand because it was played. Drop it from the visible list and lower the count, but never below the cards we can still see. */
export function noteTheirCardPlayed(g: Game, cardId: number): void {
  g.theirVisible = g.theirVisible.filter((id) => id !== cardId);
  g.theirHandCount = Math.max(g.theirVisible.length, g.theirHandCount - 1);
}

/** Cards left the hand without us learning which ones (a sacrifice, or a forced discard). */
export function noteTheirHandShrunk(g: Game, n: number): void {
  if (n <= 0) return;
  g.theirHandCount = Math.max(g.theirVisible.length, g.theirHandCount - n);
}

export function markPlayed(g: Game, side: Side, cardId: number): void {
  const card = ENABLER_BY_ID[cardId];
  g.played.push({ cardId, side, ato: g.ato, turn: g.turn });
  if (side === g.ourSide) {
    const hand = g.hand[side].find((c) => c.cardId === cardId && !c.used && !c.sacrificed);
    if (hand) hand.used = true;
  } else {
    const known = g.hand[side].find((c) => c.cardId === cardId && !c.used);
    if (known) known.used = true;
    else if (g.theirUnknown > 0) g.theirUnknown -= 1;
    noteTheirCardPlayed(g, cardId);
  }
  if (card?.usage === "1U") {
    if (!g.spentForever.includes(cardId)) g.spentForever.push(cardId);
  }
  g.actions.enabler = true;
}

export function ourHandIds(g: Game): number[] {
  return g.hand[g.ourSide].filter((c) => !c.used && !c.sacrificed).map((c) => c.cardId);
}

export function holding(g: Game, cardId: number): boolean {
  return ourHandIds(g).includes(cardId);
}

export function degradeCyber(g: Game, side: Side, n: number): number {
  const before = g.cyber[side];
  g.cyber[side] = Math.max(0, before - n);
  return before - g.cyber[side];
}

export function raiseCyber(g: Game, side: Side, n = 1): boolean {
  g.cyber[side] = Math.min(4, g.cyber[side] + n);
  if (g.cyber[side] >= 4) {
    g.winner = side;
    g.winReason = "cyber";
    g.phase = "game_over";
    g.pending = null;
    say(g, `${sideName(side)} Cyber Rate is 4. That wins the campaign immediately.`);
    return true;
  }
  return false;
}

export function fighterSquadron(cardId: number): boolean {
  const sq = SQUADRON_BY_ID[cardId];
  return TOKEN_BY_ID[sq.token].fighter;
}

export function freeSquadron(postureIdNum: number, cardId: number): boolean {
  const p = POSTURE_BY_ID[postureIdNum];
  const sq = SQUADRON_BY_ID[cardId];
  if (!p || !sq) return false;
  if (p.freeBombers && (sq.token === "B52" || sq.token === "H6")) return true;
  if (p.freeAdaSquadrons && (sq.token === "ADA_LR" || sq.token === "ADA_MR")) return true;
  return false;
}

export function countsAsSquadron(postureIdNum: number, cardId: number): boolean {
  return !freeSquadron(postureIdNum, cardId);
}

export function enablerCounts(postureIdNum: number, cardId: number, alreadyFreePlarf: boolean): { counts: boolean; usedFreePlarf: boolean } {
  const p = POSTURE_BY_ID[postureIdNum];
  const card = ENABLER_BY_ID[cardId];
  if (p?.freePlarf && card?.plarf && !alreadyFreePlarf) return { counts: false, usedFreePlarf: true };
  return { counts: true, usedFreePlarf: alreadyFreePlarf };
}

export function tokenGeneratingIds(ids: number[]): number[] {
  return ids.filter((id) => tokenGenerating(id));
}
