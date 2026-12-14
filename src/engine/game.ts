import {
  acquireSentence,
  applyAllocation,
  applyMdChoice,
  continueAfterHit,
  maybeMdThenShot,
  mdOptions,
  modifiers,
  rebuildTarget,
  resolveAcquire,
  resolveDamage,
  resolveHit,
  type Weapon,
} from "./combat";
import { netMode } from "./dice";
import { applyCyberRoll, modeLabel, pAtLeast, pct } from "./dice";
import {
  ATTRITION,
  ENABLER_BY_ID,
  POSTURE_BY_ID,
  SCENARIO_BY_ID,
  SQUADRON_BY_ID,
  STANDARD,
  TOKEN_BY_ID,
} from "./data";
import {
  acquireTargets,
  bandChoicesForGenerate,
  campaignAllowsEnabler,
  canEnabler,
  canGenerate,
  canMas,
  enablerPickError,
  moveDestinations,
  relaunchable,
  responseCards,
  shootTargets,
  shipTargets,
  squadronPickError,
  theirPossibleResponse,
  triggerForOurCard,
  uasTargets,
  unacquired,
} from "./legal";
import {
  actorSide,
  addBaseHits,
  available,
  defaultMission,
  destroySquadron,
  destroyToken,
  freshGame,
  hasEffect,
  hitSquadron,
  holding,
  homeLoc,
  makeToken,
  markPlayed,
  noteDecision,
  noteTheirHandShrunk,
  raiseCyber,
  removeUnscored,
  say,
  sideName,
  spawnLocFor,
  token,
  who,
} from "./mutate";
import { ownAirbase, ownBand1, ownStandoff, locShort, BANDS, isLoc } from "./range";
import type { D4, Game, Loc, Pending, ScenarioId, Side, Target, Token } from "./types";
import { emptyActions, other } from "./types";

export type FixPatch = {
  tokenLoc?: { id: string; loc: Loc };
  tokenAcquired?: { id: string; acquired: boolean };
  removeToken?: string;
  squadronDamage?: { cardId: number; damage: number };
  baseHits?: { side: Side; hits: number };
  cyber?: { side: Side; rate: number };
  addToken?: { type: Token["type"]; side: Side; loc: Loc; acquired: boolean };
};

export type Ev =
  | { t: "side"; side: Side }
  | { t: "scenario"; id: ScenarioId }
  | { t: "mission"; cardId: number }
  | { t: "posture"; cardId: number }
  | { t: "squadrons"; picks: { cardId: number; home: "airbase" | "cl" }[] }
  | { t: "enablers"; cardIds: number[] }
  | { t: "their_setup"; squadrons: number; enablers: number; posture: number | null; visible?: number[] }
  | { t: "their_hand"; count: number; visible: number[] }
  | { t: "sacrifice"; cardIds: number[]; theirCount: number }
  | { t: "roll"; value: D4 }
  | { t: "first"; side: Side }
  | { t: "seen"; cardIds: number[] }
  | { t: "shown"; cardIds: number[] }
  | { t: "generate"; cardId: number; loc?: Loc }
  | { t: "play_enabler"; cardId: number }
  | { t: "move"; tokenId: string; to: Loc }
  | { t: "acquire"; tokenId: string; targetId: string }
  | { t: "shoot"; tokenId: string; target: Target }
  | { t: "relaunch"; cardId: number }
  | { t: "pass" }
  | { t: "end_turn" }
  | { t: "their_generate"; cardId: number; loc?: Loc }
  | { t: "their_enabler"; cardId: number }
  | { t: "their_move"; tokenId: string; to: Loc }
  | { t: "their_acquire"; targetId: string; tokenId?: string }
  | { t: "their_shoot"; tokenId: string; target: Target }
  | { t: "their_pass" }
  | { t: "their_end" }
  | { t: "respond"; id: string | null }
  | { t: "md"; id: string | null }
  | { t: "choose"; ids: string[] }
  | { t: "allocate"; picks: { id: string; n: number }[] }
  | { t: "ack" }
  | { t: "fix"; patch: FixPatch }
  | { t: "reveal_mission"; cardId: number }
  | { t: "tie"; side: Side; value: D4 }
  | { t: "coach"; on: boolean };

export function reduce(g0: Game, ev: Ev): Game {
  const g = structuredClone(g0);
  g.error = null;
  const err = apply(g, ev);
  if (err) {
    const back = structuredClone(g0);
    back.error = err;
    return back;
  }
  return g;
}

function apply(g: Game, ev: Ev): string | null {
  if (ev.t === "their_hand") return setTheirHand(g, ev.count, ev.visible);
  if (g.pending && !resolvesPending(ev)) return "Finish the step on screen first — or undo it.";
  if (g.pending) return resolvePending(g, ev);

  switch (ev.t) {
    case "side":
      g.ourSide = ev.side;
      g.phase = "scenario";
      say(g, ev.side === "US" ? "You are the US team. The PRC cards stay in their hands until you see them." : "You are the PRC team. Coach the red side only.");
      return null;
    case "scenario": {
      const sc = SCENARIO_BY_ID[ev.id];
      g.scenario = ev.id;
      g.atoLimit = sc.atos;
      g.ato = 1;
      if (sc.sosShape) {
        g.mission[g.ourSide] = ATTRITION[g.ourSide];
        g.mission[other(g.ourSide)] = ATTRITION[other(g.ourSide)];
        g.theirMissionHidden = false;
        g.posture[g.ourSide] = STANDARD[g.ourSide];
        g.posture[other(g.ourSide)] = STANDARD[other(g.ourSide)];
        g.phase = "squadrons";
        say(g, `${sc.name}: Attrition and Standard are face up. Pick 3 or 4 squadrons. The coach's package is the SOS sample, and you can change it.`);
      } else {
        g.theirMissionHidden = true;
        g.phase = "mission";
        say(g, sc.blurb);
      }
      return null;
    }
    case "mission":
      if (g.mission[g.ourSide] && SCENARIO_BY_ID[g.scenario].sosShape) return "This scenario locks Attrition.";
      g.mission[g.ourSide] = ev.cardId;
      g.phase = "posture";
      say(g, `${ENABLER_BY_ID[ev.cardId] ? "" : ""}${cardName(ev.cardId)} is your mission. It stays your scoring rule.`);
      return null;
    case "posture": {
      const p = POSTURE_BY_ID[ev.cardId];
      if (!p || p.side !== g.ourSide) return "That posture is for the other side.";
      if (g.posturesUsed[g.ourSide].includes(ev.cardId) && !p.repeat) return `${p.name} was already used. Only Standard can be repeated.`;
      if (SCENARIO_BY_ID[g.scenario].sosShape && ev.cardId !== STANDARD[g.ourSide]) return "SOS uses Standard.";
      g.posture[g.ourSide] = ev.cardId;
      g.phase = "squadrons";
      say(g, `${p.name}: ${p.text}`);
      return null;
    }
    case "squadrons":
      return commitSquadrons(g, ev.picks);
    case "enablers":
      return commitEnablers(g, ev.cardIds);
    case "their_setup":
      return commitTheirSetup(g, ev.squadrons, ev.enablers, ev.posture, ev.visible);
    case "sacrifice":
      return commitSacrifice(g, ev.cardIds, ev.theirCount);
    case "roll":
      return setupRoll(g, ev.value);
    case "first":
      return setFirst(g, ev.side);
    case "seen":
      return commitSeen(g, ev.cardIds);
    case "shown":
      return commitShown(g, ev.cardIds);
    case "generate":
      return beginGenerate(g, g.ourSide, ev.cardId, ev.loc, "us");
    case "their_generate":
      return beginGenerate(g, other(g.ourSide), ev.cardId, ev.loc, "them");
    case "play_enabler":
      return beginEnabler(g, g.ourSide, ev.cardId);
    case "their_enabler":
      return beginEnabler(g, other(g.ourSide), ev.cardId);
    case "move":
      return doMove(g, ev.tokenId, ev.to, "us");
    case "their_move":
      return doMove(g, ev.tokenId, ev.to, "them");
    case "acquire":
      return beginAcquire(g, ev.tokenId, ev.targetId, "us");
    case "their_acquire":
      return theirAcquire(g, ev.targetId, ev.tokenId);
    case "shoot":
      return beginShoot(g, ev.tokenId, ev.target, "us");
    case "their_shoot":
      return beginShoot(g, ev.tokenId, ev.target, "them");
    case "relaunch":
      return beginRelaunch(g, ev.cardId);
    case "pass":
      return passTurn(g, "us");
    case "their_pass":
      return passTurn(g, "them");
    case "end_turn":
      return finishTurn(g, "us");
    case "their_end":
      return finishTurn(g, "them");
    case "ack":
      return ack(g);
    case "fix":
      return applyFix(g, ev.patch);
    case "reveal_mission":
      g.mission[other(g.ourSide)] = ev.cardId;
      g.theirMissionHidden = false;
      say(g, `Their mission is ${cardName(ev.cardId)}. Scoresheet updated.`);
      return null;
    case "tie":
      return tieRoll(g, ev.side, ev.value);
    case "coach":
      g.coach = ev.on;
      return null;
    default:
      return "That doesn't fit this step.";
  }
}

function resolvesPending(ev: Ev): boolean {
  return ev.t === "roll" || ev.t === "respond" || ev.t === "md" || ev.t === "choose" || ev.t === "allocate" || ev.t === "ack";
}

function cardName(id: number): string {
  return ENABLER_BY_ID[id]?.name ?? POSTURE_BY_ID[id]?.name ?? SQUADRON_BY_ID[id]?.name ?? `card ${id}`;
}

function commitSquadrons(g: Game, picks: { cardId: number; home: "airbase" | "cl" }[]): string | null {
  const ids = picks.map((p) => p.cardId);
  const err = squadronPickError(g, g.ourSide, ids);
  if (err) return err;
  if (g.posture[g.ourSide] === 46 && picks.some((p) => p.home === "cl")) return "Surge cannot use the contingency location.";
  if (picks.some((p) => p.home === "cl" && g.ourSide !== "US")) return "Only the US has a contingency location.";
  g.squadrons = g.squadrons.filter((s) => s.destroyed || s.side !== g.ourSide);
  for (const p of picks) {
    g.squadrons.push({
      cardId: p.cardId,
      side: g.ourSide,
      home: p.home,
      inPlay: true,
      activated: false,
      damage: 0,
      destroyed: false,
      fieldedAto: g.ato,
    });
  }
  const post = g.posture[g.ourSide]!;
  if (!g.posturesUsed[g.ourSide].includes(post)) g.posturesUsed[g.ourSide].push(post);
  if (POSTURE_BY_ID[post]?.freeAdaToken) {
    const n = Math.min(1, available(g, "ADA_US"));
    if (n) {
      makeToken(g, blankToken("ADA_US", "US", "us_airbase", true, null));
      say(g, "Hedgehog: place one ADA token on your airbase, face down.");
    }
  }
  noteDecision(g, `Squadrons: ${picks.map((p) => SQUADRON_BY_ID[p.cardId].name).join(", ")}`);
  if (!SCENARIO_BY_ID[g.scenario].enablers) {
    g.phase = "their_setup";
    say(g, "No enablers this scenario. How many squadron cards did they set down?");
    return null;
  }
  g.phase = "enablers";
  say(g, "Pick up to 6 enablers and keep them hidden. Place the squadron cards face down, tokens on top.");
  return null;
}

function commitEnablers(g: Game, ids: number[]): string | null {
  const err = enablerPickError(g, g.ourSide, ids);
  if (err) return err;
  g.hand[g.ourSide] = ids.map((cardId) => ({ cardId, used: false, sacrificed: false, revealed: false }));
  noteDecision(g, `Enablers: ${ids.map(cardName).join(", ")}`);
  g.phase = "their_setup";
  say(g, "Enablers stay in your hand. Now tell the coach what you can see of their setup. You do not need their secret cards.");
  return null;
}

function commitTheirSetup(g: Game, squadrons: number, enablers: number, posture: number | null, visible?: number[]): string | null {
  if (squadrons < 1 || squadrons > 8) return "Check the number of squadron cards on their base.";
  g.theirSquadronCount = squadrons;
  g.theirUnknown = Math.max(0, enablers);
  const seen = (visible ?? []).filter((id, i, all) => ENABLER_BY_ID[id]?.side === other(g.ourSide) && all.indexOf(id) === i);
  g.theirVisible = seen;
  g.theirHandCount = Math.max(Math.max(0, enablers), seen.length);
  g.hand[other(g.ourSide)] = [];
  if (!SCENARIO_BY_ID[g.scenario].sosShape && posture) {
    const p = POSTURE_BY_ID[posture];
    if (!p || p.side !== other(g.ourSide)) return "That is not their posture.";
    g.posture[other(g.ourSide)] = posture;
  }
  if (g.ato > 1 && !SCENARIO_BY_ID[g.scenario].rebid) {
    g.intel.US = "normal";
    g.intel.PRC = "normal";
    g.phase = "intel_us";
    const first = other(g.ato1First ?? g.ourSide);
    g.firstThisAto = first;
    g.active = who(g, first);
    say(g, `ATO ${g.ato}: no bid and no cyber roll. Intel has no advantage. ${sideName(first)} goes first because they went second last time. Roll 1 D4 for intel.`);
    return null;
  }
  g.phase = SCENARIO_BY_ID[g.scenario].enablers ? "sacrifice" : "init_us";
  g.sacMod = { US: 0, PRC: 0 };
  g.initRoll = { US: null, PRC: null };
  say(g, g.phase === "sacrifice"
    ? "Bid for initiative. You may sacrifice enablers (+1 each). They go back to the deck for next ATO. Then each side rolls 1 D4."
    : "No enablers to sacrifice. Each side rolls 1 D4 for initiative.");
  return null;
}

function setTheirHand(g: Game, count: number, visible: number[]): string | null {
  if (!Number.isInteger(count) || count < 0 || count > 16) return "Card count should be 0 to 16.";
  const them = other(g.ourSide);
  const ids: number[] = [];
  for (const id of visible) {
    if (ids.includes(id)) continue;
    const card = ENABLER_BY_ID[id];
    if (!card || card.side !== them) return "That card is not in their deck.";
    if (g.spentForever.includes(id)) return `${card.name} is already used for the campaign.`;
    ids.push(id);
  }
  if (ids.length > count) return "You can see more cards than they hold.";
  g.theirHandCount = count;
  g.theirVisible = ids;
  const names = ids.map((id) => ENABLER_BY_ID[id].name);
  say(g, names.length ? `Opponent hand: ${count} cards. You can see ${names.join(", ")}.` : `Opponent hand: ${count} cards. None visible.`);
  return null;
}

function commitSacrifice(g: Game, ids: number[], theirCount: number): string | null {
  if (theirCount < 0 || theirCount > 6) return "Their sacrifice count should be 0 to 6.";
  for (const id of ids) {
    const card = g.hand[g.ourSide].find((c) => c.cardId === id && !c.used);
    if (!card) return "That card is not in your hand.";
    card.sacrificed = true;
  }
  g.sacMod[g.ourSide] = ids.length;
  g.sacMod[other(g.ourSide)] = theirCount;
  noteTheirHandShrunk(g, theirCount);
  g.phase = "init_us";
  say(g, `Your modifier is +${ids.length}. Theirs is +${theirCount}. Roll 1 D4 and add your modifier.`);
  if (ids.length) noteDecision(g, `Sacrificed ${ids.map(cardName).join(", ")} for initiative.`);
  return null;
}

function setupRoll(g: Game, value: D4): string | null {
  if (g.phase === "init_us") {
    g.initRoll[g.ourSide] = value;
    g.phase = "init_them";
    say(g, `You rolled ${value} (total ${value + g.sacMod[g.ourSide]}). What did they roll?`);
    return null;
  }
  if (g.phase === "init_them") {
    g.initRoll[other(g.ourSide)] = value;
    return finishBid(g);
  }
  if (g.phase === "cyber") {
    const roller = g.cyberRoller ?? g.ourSide;
    const before = g.cyber[roller];
    const res = applyCyberRoll(before, value);
    g.cyber[roller] = res.rate;
    if (res.instantWin) {
      g.winner = roller;
      g.winReason = "cyber";
      g.phase = "game_over";
      say(g, `${sideName(roller)} rolled ${value} and Cyber Rate hits 4. The campaign ends immediately.`);
      return null;
    }
    const need = before >= 4 ? 4 : [2, 3, 4, 4][before] ?? 4;
    say(g, res.raised
      ? `Cyber roll ${value} meets ${need}. ${sideName(roller)} is now rate ${res.rate}.`
      : `Cyber roll ${value} is short of ${need}. ${sideName(roller)} stays at ${before}.`);
    g.phase = "intel_us";
    const adv = g.intel[g.ourSide] === "advantage";
    say(g, `${g.narration} Now intel. ${adv ? "You have advantage: roll 2 D4 and tap the higher." : "Roll 1 D4."} That is how many of their enablers you may see. They keep at least one hidden.`);
    return null;
  }
  if (g.phase === "intel_us") {
    g.intelRoll[g.ourSide] = value;
    const hand = Math.max(1, g.theirUnknown + g.hand[other(g.ourSide)].length);
    g.intelNeedSeen = Math.min(value, Math.max(0, hand - 1));
    g.phase = "intel_them";
    const adv = g.intel[other(g.ourSide)] === "advantage";
    say(g, `You may see ${g.intelNeedSeen} of their enablers. Their intel roll: ${adv ? "they roll 2 D4 and keep the higher. Tap the die they keep." : "tap the D4 they rolled."}`);
    return null;
  }
  if (g.phase === "intel_them") {
    g.intelRoll[other(g.ourSide)] = value;
    const hand = g.hand[g.ourSide].filter((c) => !c.sacrificed).length;
    g.intelNeedShown = Math.min(value, Math.max(0, hand - 1));
    g.phase = "intel_seen";
    say(g, g.intelNeedSeen
      ? `Tap the ${g.intelNeedSeen} enabler${g.intelNeedSeen === 1 ? "" : "s"} you actually saw. Leave the rest blank if you don't remember the name.`
      : "Their hand stayed hidden. Next: the cards you showed them.");
    if (g.intelNeedSeen === 0) g.phase = "intel_shown";
    return null;
  }
  return "No roll is waiting.";
}

function finishBid(g: Game): string | null {
  const us = (g.initRoll.US ?? 0) + g.sacMod.US;
  const prc = (g.initRoll.PRC ?? 0) + g.sacMod.PRC;
  if (us === prc) {
    g.initRoll = { US: null, PRC: null };
    g.phase = "init_us";
    say(g, `Initiative ties at ${us}. Roll again. Modifiers stay.`);
    return null;
  }
  const winner: Side = us > prc ? "US" : "PRC";
  g.cyberRoller = winner;
  g.intel[winner] = "advantage";
  g.intel[other(winner)] = "normal";
  const ours = winner === g.ourSide;
  g.phase = ours ? "choose_first" : "they_chose";
  say(g, ours
    ? `You win the bid ${us}–${prc}. Choose who takes the first turn. You will roll cyber and you have Intel Advantage.`
    : `They win the bid. Ask who they send first. They roll to raise cyber, and they have Intel Advantage.`);
  void us;
  void prc;
  return null;
}

function setFirst(g: Game, side: Side): string | null {
  g.firstThisAto = side;
  if (g.ato === 1) g.ato1First = side;
  g.active = who(g, side);
  g.phase = "cyber";
  const roller = g.cyberRoller ?? side;
  const need = [2, 3, 4, 4][g.cyber[roller]] ?? 4;
  say(g, `${sideName(side)} goes first. ${sideName(roller)} rolls 1 D4 to raise cyber (need ${need}+ to go from ${g.cyber[roller]} to ${g.cyber[roller] + 1}).`);
  noteDecision(g, `${sideName(side)} has the first turn.`);
  return null;
}

function commitSeen(g: Game, ids: number[]): string | null {
  if (ids.length > g.intelNeedSeen) return `You can record up to ${g.intelNeedSeen}.`;
  for (const id of ids) {
    const card = ENABLER_BY_ID[id];
    if (!card || card.side === g.ourSide) return "That is not their enabler.";
    if (!g.hand[card.side].some((c) => c.cardId === id)) {
      g.hand[card.side].push({ cardId: id, used: false, sacrificed: false, revealed: true });
      g.theirUnknown = Math.max(0, g.theirUnknown - 1);
    }
    if (!g.theirVisible.includes(id)) g.theirVisible.push(id);
  }
  if (g.theirHandCount < g.theirVisible.length) g.theirHandCount = g.theirVisible.length;
  g.phase = "intel_shown";
  say(g, g.intelNeedShown
    ? `You choose which ${g.intelNeedShown} of your enablers they see. At least one stays hidden.`
    : "They don't get to see a card. Starting the ATO.");
  if (g.intelNeedShown === 0) return startPlay(g);
  return null;
}

function commitShown(g: Game, ids: number[]): string | null {
  if (ids.length > g.intelNeedShown) return `Show at most ${g.intelNeedShown}.`;
  for (const c of g.hand[g.ourSide]) c.revealed = ids.includes(c.cardId);
  return startPlay(g);
}

function startPlay(g: Game): string | null {
  g.phase = "play";
  g.turn = 1;
  g.consecutivePasses = 0;
  g.actions = emptyActions();
  const first = g.firstThisAto ?? g.ourSide;
  g.active = who(g, first);
  beginTurn(g);
  say(g, g.active === "us"
    ? "Your turn. One enabler, and either generate a squadron or move / acquire / shoot. The coach's pick is at the top."
    : "Their turn. Tap what they just did. The coach will answer with your next move.");
  return null;
}

function beginTurn(g: Game): void {
  const side = actorSide(g);
  const notes: string[] = [];
  for (const t of g.tokens.filter((tk) => tk.side === side && tk.winchester)) {
    const def = TOKEN_BY_ID[t.type];
    const sq = t.squadronCardId ? g.squadrons.find((s) => s.cardId === t.squadronCardId) : undefined;
    if (t.fromEnabler || def.ship || def.id === "J15" || !sq || sq.destroyed) {
      if (!t.fromEnabler && !def.ship && sq?.destroyed) {
        destroyToken(g, t, "squadron gone", other(side));
        notes.push(`${def.name} has no squadron to land on, so it is surrendered for points.`);
      } else {
        removeUnscored(g, t);
        notes.push(`${def.name} leaves the board. It came from a card or ship magazine, so it scores nothing if it wasn't shot down.`);
      }
    } else {
      t.onCard = true;
      t.loc = homeLoc(side, sq.home);
      t.rtb = true;
      t.winchester = false;
      t.acquired = false;
      notes.push(`Return Winchester ${def.name} to the ${SQUADRON_BY_ID[sq.cardId].name} card.`);
    }
  }
  g.actions = emptyActions();
  g.enablerTokensThisTurn = 0;
  if (notes.length) say(g, notes.join(" "));
}

function passTurn(g: Game, by: "us" | "them"): string | null {
  if (g.phase !== "play" || g.active !== by) return by === "us" ? "It isn't your turn." : "Record their actions on their turn.";
  if (acted(g)) return "You already took an action. End the turn instead of passing.";
  g.consecutivePasses += 1;
  if (by === "them") g.lastOpponent = { kind: "pass", text: "passed" };
  say(g, by === "us" ? "You pass." : "They pass.");
  if (g.consecutivePasses >= 2) return endAto(g);
  switchTurn(g);
  return null;
}

function finishTurn(g: Game, by: "us" | "them"): string | null {
  if (g.phase !== "play" || g.active !== by) return "It isn't that side's turn.";
  if (!acted(g)) return passTurn(g, by);
  g.consecutivePasses = 0;
  say(g, by === "us" ? "Your turn ends." : "Their turn ends.");
  switchTurn(g);
  return null;
}

function acted(g: Game): boolean {
  const a = g.actions;
  return a.enabler || a.activated || a.moved || a.acquired || a.shot;
}

function switchTurn(g: Game): void {
  recordRule(g, actorSide(g));
  g.active = g.active === "us" ? "them" : "us";
  g.turn += 1;
  beginTurn(g);
  if (g.active === "us" && g.lastOpponent) {
    say(g, `${g.narration} Your turn — the coach is reacting to: they ${g.lastOpponent.text}.`);
  }
}

function recordRule(g: Game, side: Side): void {
  if (g.mission[side] !== 54) return;
  const sq = g.activated.filter((a) => a.side === side && a.ato === g.ato && a.cardId).length;
  // Count only this turn's activations: those with this turn number. activated doesn't store a flag per turn beyond g.turn.
  const thisTurnSq = g.activated.filter((a) => a.ato === g.ato && a.side === side).length;
  void sq;
  g.ruleOfLaw.push({ ato: g.ato, turn: g.turn, side, squadrons: thisTurnSq > 0 && g.actions.activated ? 1 : 0, tokens: side === actorSide(g) ? g.enablerTokensThisTurn : 0 });
}

function endAto(g: Game): string | null {
  for (const side of ["US", "PRC"] as Side[]) {
    g.cyberAtEnd.push({ ato: g.ato, side, rate: g.cyber[side] });
    const naval = g.tokens.filter((t) => t.side === side && (TOKEN_BY_ID[t.type].ship || t.type === "J15")).length;
    g.navalAtEnd.push({ ato: g.ato, side, n: naval });
    const fielded = g.squadrons.filter((s) => s.side === side && s.inPlay);
    const unactivated = fielded.filter((s) => !g.activated.some((a) => a.cardId === s.cardId && a.ato === g.ato)).length;
    const unused = side === g.ourSide
      ? g.hand[side].filter((c) => !c.used && !c.sacrificed && ENABLER_BY_ID[c.cardId]?.generates).length
      : 0;
    const intact = fielded.filter((s) => !s.destroyed).length;
    g.eoHand.push({ ato: g.ato, side, unactivated, unusedTokenEnablers: unused, intactSquadrons: intact });
  }
  for (const t of [...g.tokens]) {
    const def = TOKEN_BY_ID[t.type];
    const sq = t.squadronCardId ? g.squadrons.find((s) => s.cardId === t.squadronCardId) : undefined;
    if (t.fromEnabler || def.ship || !sq) removeUnscored(g, t);
    else if (sq.destroyed) destroyToken(g, t, "ATO end, squadron destroyed", other(t.side));
    else removeUnscored(g, t);
  }
  for (const s of g.squadrons) {
    if (!s.destroyed) s.damage = 0;
    s.activated = false;
    s.inPlay = false;
  }
  g.effects = [];
  g.hand[g.ourSide] = g.hand[g.ourSide].filter((c) => !c.sacrificed);
  for (const c of g.hand[g.ourSide]) c.used = false;
  g.hand[other(g.ourSide)] = [];
  g.theirVisible = [];
  g.theirHandCount = 0;
  if (g.ato >= g.atoLimit) return finishGame(g);
  g.ato += 1;
  g.phase = "ato_break";
  g.pending = null;
  say(g, `Both sides passed. ATO ${g.ato - 1} is over. Clear every band, base, and standoff. Cyber stays. Destroyed cards stay out. Tap to pick the ATO ${g.ato} package.`);
  return null;
}

function finishGame(g: Game): string | null {
  g.phase = "game_over";
  g.pending = null;
  if (g.winner && g.winReason === "cyber") return null;
  const { tieWinner, totalVp } = requireScore();
  const us = totalVp(g, "US");
  const prc = totalVp(g, "PRC");
  const w = tieWinner(g);
  if (w === "dice") {
    g.pending = {
      kind: "tie",
      who: "us",
      op: "tie",
      prompt: "Victory points and the tie-breaks are even. Roll best of three.",
      detail: "Each side rolls 3 D4. Higher total wins and takes +1 VP.",
      bag: {},
      options: [],
    };
    say(g, `Tied ${us}–${prc} after the tie-break list. Best of three D4.`);
    return null;
  }
  g.winner = w;
  g.winReason = us === prc ? "tiebreak" : "vp";
  say(g, `${sideName(w!)} wins ${Math.max(us, prc)}–${Math.min(us, prc)}.`);
  return null;
}

function requireScore(): typeof import("./scoring") {
  return scoreApi;
}

import * as scoreApi from "./scoring";

function ack(g: Game): string | null {
  if (g.phase !== "ato_break") return "Nothing to continue.";
  g.phase = "squadrons";
  if (!SCENARIO_BY_ID[g.scenario].sosShape) g.phase = "posture";
  say(g, `ATO ${g.ato}. Pick from what is left. Single-use cards you played are gone. Destroyed squadrons are gone.`);
  return null;
}

function tieRoll(g: Game, side: Side, value: D4): string | null {
  g.tieRolls[side].push(value);
  if (g.tieRolls.US.length < 3 || g.tieRolls.PRC.length < 3) {
    say(g, `Tie-break dice — US ${g.tieRolls.US.join(", ") || "…"} / PRC ${g.tieRolls.PRC.join(", ") || "…"}.`);
    return null;
  }
  const us = g.tieRolls.US.reduce((s, n) => s + n, 0);
  const prc = g.tieRolls.PRC.reduce((s, n) => s + n, 0);
  const winner: Side = us === prc ? (value && side) : us > prc ? "US" : "PRC";
  if (us === prc) return "Still tied. The board says roll again — undo these dice and roll another set.";
  g.winner = winner;
  g.winReason = "tiebreak";
  g.kills.push({ ato: g.ato, victim: other(winner), kind: "other", onGround: false, air: false, label: "Tie-break +1 VP" });
  g.pending = null;
  say(g, `${sideName(winner)} wins the dice ${Math.max(us, prc)}–${Math.min(us, prc)} and takes +1 VP.`);
  return null;
}

function beginGenerate(g: Game, side: Side, cardId: number, loc: Loc | undefined, by: "us" | "them"): string | null {
  if (g.phase !== "play" || g.active !== by) return "Wrong turn.";
  if (g.actions.activated) return "A squadron was already activated this turn.";
  if (g.actions.moved || g.actions.acquired || g.actions.shot) return "Activate or move/acquire/shoot — not both.";
  const sqDef = SQUADRON_BY_ID[cardId];
  if (!sqDef || sqDef.side !== side) return "That squadron is not theirs.";
  let row = g.squadrons.find((s) => s.cardId === cardId && s.side === side);
  if (by === "us") {
    if (!row || !row.inPlay) return "That squadron was not in your package.";
    if (row.destroyed) return "That squadron is destroyed.";
    if (row.activated) return "Already generated this ATO.";
  } else {
    if (row?.destroyed) return "That squadron was destroyed.";
    if (row?.activated && row.inPlay) return "They already generated that squadron.";
    const ban = campaignAllowsEnabler.length;
    void ban;
    if (!row) {
      row = { cardId, side, home: "airbase", inPlay: true, activated: false, damage: 0, destroyed: false, fieldedAto: g.ato };
      g.squadrons.push(row);
    }
    row.inPlay = true;
  }
  const spot = spawnLocFor(side, cardId, loc);
  if (spot === "choose") {
    const choices = bandChoicesForGenerate(side, cardId) ?? [];
    g.pending = {
      kind: "choose",
      who: by,
      op: "gen_loc",
      prompt: `Where do the ${TOKEN_BY_ID[sqDef.token].name} tokens go?`,
      detail: sqDef.token === "B52" || sqDef.token === "H6" || sqDef.token === "AEW_US" || sqDef.token === "AEW_PRC"
        ? "Bombers and AEW may use the first band or standoff."
        : "UAS may use any band. Fighters only use the first band, so you should not be choosing.",
      options: choices.map((c) => ({ id: c, label: locShort(c, side) })),
      min: 1,
      max: 1,
      bag: { cardId, by, side },
    };
    return null;
  }
  if (!isLoc(spot)) return spot;
  return placeGenerated(g, side, cardId, spot, by);
}

function placeGenerated(g: Game, side: Side, cardId: number, loc: Loc, by: "us" | "them"): string | null {
  const sqDef = SQUADRON_BY_ID[cardId];
  const row = g.squadrons.find((s) => s.cardId === cardId && s.side === side)!;
  const def = TOKEN_BY_ID[sqDef.token];
  const cap = Math.min(sqDef.count, available(g, sqDef.token));
  if (cap <= 0) return `No ${def.name} tokens left in the box.`;
  const home = row.home;
  const skipRoll = home === "cl" && (g.posture.US === 45 || hasEffect(g, "fcc"));
  if (home === "cl" && !skipRoll) {
    g.pending = {
      kind: "die",
      who: by,
      mode: "normal",
      op: "cl_gen",
      prompt: "Contingency location: roll 1 D4. That many aircraft launch. The rest stay on the card all ATO.",
      detail: "ACE and Flying Crew Chief skip this roll. A 1 still launches one.",
      bag: { cardId, side, by, loc, cap },
    };
    return null;
  }
  launch(g, side, cardId, loc, cap, 0);
  row.activated = true;
  g.actions.activated = true;
  g.activated.push({ cardId, ato: g.ato, side });
  const text = `generated ${sqDef.name} (${cap}× ${def.name}) on ${locShort(loc, side)}`;
  if (by === "them") g.lastOpponent = { kind: "generate", text, cardId, tokenType: sqDef.token, loc };
  say(g, `${by === "us" ? "Place" : "They place"} ${cap} ${def.name} token${cap === 1 ? "" : "s"} face down on ${locShort(loc, side)}. Flip the squadron card face up.`);
  noteDecision(g, text);
  return null;
}

function launch(g: Game, side: Side, cardId: number, loc: Loc, up: number, down: number): void {
  const type = SQUADRON_BY_ID[cardId].token;
  for (let i = 0; i < up; i++) makeToken(g, blankToken(type, side, loc, false, cardId));
  const home = g.squadrons.find((s) => s.cardId === cardId)?.home ?? "airbase";
  for (let i = 0; i < down; i++) {
    const t = makeToken(g, blankToken(type, side, homeLoc(side, home), false, cardId));
    t.onCard = true;
    t.suppressed = true;
  }
}

function blankToken(type: Token["type"], side: Side, loc: Loc, fromEnabler: boolean, squadronCardId: number | null): Omit<Token, "id"> {
  const def = TOKEN_BY_ID[type];
  return {
    type, side, loc, acquired: false, fromEnabler, squadronCardId,
    onCard: false, rtb: false, suppressed: false,
    airSpent: false, surfSpent: false, airSalvosUsed: 0, surfSalvosUsed: 0, winchester: false,
  };
  void def;
}

function doMove(g: Game, tokenId: string, to: Loc, by: "us" | "them"): string | null {
  if (g.phase !== "play" || g.active !== by) return "Wrong turn.";
  if (g.actions.activated) return "A squadron was activated this turn, so no move.";
  if (g.actions.moved) return "Only one move per turn.";
  const t = token(g, tokenId);
  if (!t) return "That token isn't on the board.";
  if (t.side !== actorSide(g)) return "You can only move the active side's token.";
  const dests = moveDestinations(g, t);
  if (!dests.includes(to)) return `${TOKEN_BY_ID[t.type].name} cannot reach ${locShort(to)} (move ${TOKEN_BY_ID[t.type].move}).`;
  const from = t.loc;
  if (to === ownAirbase(t.side) && TOKEN_BY_ID[t.type].canLand) {
    t.loc = to;
    t.onCard = true;
    t.acquired = false;
    say(g, `${TOKEN_BY_ID[t.type].name} lands on its airbase and is grounded for the rest of the ATO.`);
  } else {
    t.loc = to;
    t.onCard = false;
    say(g, `Move ${TOKEN_BY_ID[t.type].name} from ${locShort(from)} to ${locShort(to)}.`);
  }
  g.actions.moved = true;
  if (by === "them") g.lastOpponent = { kind: "move", text: `moved ${TOKEN_BY_ID[t.type].name} to ${locShort(to, t.side)}`, tokenId, tokenType: t.type, loc: to };
  return null;
}

function beginAcquire(g: Game, tokenId: string, targetId: string, by: "us" | "them"): string | null {
  if (g.phase !== "play" || g.active !== by) return "Wrong turn.";
  const block = by === "us" ? canMas(g) : null;
  if (block) return block;
  if (g.actions.acquired) return "Only one acquire action per turn.";
  const shooter = token(g, tokenId);
  const target = token(g, targetId);
  if (!shooter || !target) return "Pick a sensor and a face-down target.";
  if (!acquireTargets(g, shooter).some((t) => t.id === targetId)) return "That target is out of radar range, already face up, or cannot be acquired.";
  const mode = netMode(0, shooter.side === "PRC" && hasEffect(g, "prc_acquire_dis") ? 1 : 0);
  const info = acquireSentence(shooter, target, mode);
  const rolls = TOKEN_BY_ID[shooter.type].acqRolls;
  g.pending = {
    kind: "die",
    who: by,
    mode,
    op: "acquire_die",
    prompt: info.text,
    detail: `${info.odds}. ${rolls > 1 ? `This sensor may roll ${rolls} times this acquire step (one target twice, or two targets).` : "One roll."}`,
    bag: { shooterId: tokenId, targetId, by, rollsLeft: rolls },
  };
  return null;
}

function theirAcquire(g: Game, targetId: string, tokenId?: string): string | null {
  if (g.phase !== "play" || g.active !== "them") return "It isn't their turn.";
  if (g.actions.activated) return "They activated a squadron, so they can't also acquire.";
  const target = token(g, targetId);
  if (!target || target.side !== g.ourSide) return "Pick one of your tokens.";
  target.acquired = true;
  g.actions.acquired = true;
  const sensor = tokenId ? token(g, tokenId) : undefined;
  const how = sensor ? `${TOKEN_BY_ID[sensor.type].name} acquired` : "They acquired";
  g.lastOpponent = { kind: "acquire", text: `${how} your ${TOKEN_BY_ID[target.type].name}`, tokenId, tokenType: target.type };
  say(g, `Flip your ${TOKEN_BY_ID[target.type].name} face up. They can shoot it for the rest of the ATO.`);
  return null;
}

function beginShoot(g: Game, tokenId: string, target: Target, by: "us" | "them"): string | null {
  if (g.phase !== "play" || g.active !== by) return "Wrong turn.";
  if (g.actions.activated) return "Activated squadrons cannot also shoot this turn.";
  if (g.actions.shot) return "Only one shot per turn.";
  const shooter = token(g, tokenId);
  if (!shooter) return "That shooter isn't on the board.";
  const legal = shootTargets(g, shooter);
  const hit = legal.find((o) => JSON.stringify(o.target) === JSON.stringify(target));
  if (!hit) return "That shot is out of range, the target isn't acquired, or the weapon is Winchester.";
  const source = TOKEN_BY_ID[shooter.type].name;
  if (by === "them") {
    const where = target.kind === "base"
      ? (target.loc === "us_cl" ? "your contingency location" : "your airbase")
      : target.kind === "squadron"
        ? SQUADRON_BY_ID[target.cardId].name
        : "one of your tokens";
    g.lastOpponent = { kind: "shoot", text: `shot at ${where} with ${source}`, tokenId: shooter.id, tokenType: shooter.type };
  }
  if (by === "us" && hit.weapon === "surf" && holding(g, 13) && !g.actions.enabler) {
    g.pending = {
      kind: "response",
      who: "us",
      op: "fo_shot",
      prompt: "Play Forward Observers? The surface strike hits automatically and does not Winchester.",
      detail: ENABLER_BY_ID[13].effect,
      options: [{ id: "13", label: "Play Forward Observers" }, { id: "no", label: "Roll it normally" }],
      bag: shotBag(g, by, shooter, target, hit.weapon, source),
    };
    return null;
  }
  maybeMdThenShot(g, {
    by, shooterId: shooter.id, target, weapon: hit.weapon, from: shooter.loc, source,
    defender: other(shooter.side),
  });
  return null;
}

function shotBag(g: Game, by: "us" | "them", shooter: Token, target: Target, weapon: Weapon, source: string): Pending["bag"] {
  void g;
  return {
    by, shooterId: shooter.id, weapon, source, from: shooter.loc,
    targetKind: target.kind,
    targetId: target.kind === "token" ? target.id : "",
    targetCard: target.kind === "squadron" ? target.cardId : 0,
    targetSide: target.kind === "base" || target.kind === "infantry" ? target.side : target.kind === "squadron" ? SQUADRON_BY_ID[target.cardId].side : "US",
    targetLoc: (target.kind === "base" ? target.loc : shooter.loc) as string,
  };
}

function beginRelaunch(g: Game, cardId: number): string | null {
  const block = canGenerate(g);
  if (block) return block;
  if (!relaunchable(g).includes(cardId)) return "Only fighters that just returned Winchester can relaunch, and the squadron card must still be alive.";
  g.pending = {
    kind: "die",
    who: "us",
    mode: "normal",
    op: "relaunch",
    prompt: `Relaunch ${SQUADRON_BY_ID[cardId].name}. Roll 1 D4.`,
    detail: "A 1 breaks every aircraft token on that card right now and gives them to the enemy for points. Any other roll puts them back on your first band, face down and rearmed. This uses your activate action.",
    bag: { cardId },
  };
  return null;
}

function beginEnabler(g: Game, side: Side, cardId: number): string | null {
  if (g.phase !== "play" || actorSide(g) !== side) return "Wrong turn for that card.";
  if (g.actions.enabler) return "Only one enabler per turn.";
  const card = ENABLER_BY_ID[cardId];
  if (!card || card.side !== side) return "That card is not in this side's deck.";
  if (!card.ownTurn) return `${card.name} is a response card. It will be offered when its trigger happens.`;
  if (g.spentForever.includes(cardId)) return `${card.name} is already used for the campaign.`;
  if (g.played.some((p) => p.cardId === cardId && p.ato === g.ato)) return `${card.name} was already played this ATO.`;
  const ban = campaignAllowsEnabler(g, cardId);
  if (ban) return ban;
  markPlayed(g, side, cardId);
  noteDecision(g, `Played ${card.name}.`);
  if (side !== g.ourSide) g.lastOpponent = { kind: "enabler", text: `played ${card.name} (${card.effect})`, cardId };
  if (side === g.ourSide) {
    const trig = triggerForOurCard(cardId);
    const answers = trig ? theirPossibleResponse(g, trig) : [];
    if (answers.length) {
      g.pending = {
        kind: "choose",
        who: "them",
        op: "their_cancel",
        prompt: "Did they play a response to cancel it?",
        detail: "If they cancel, your card is still spent and the effect does not happen.",
        options: [
          ...answers.map((id) => ({ id: String(id), label: ENABLER_BY_ID[id].name, detail: ENABLER_BY_ID[id].effect })),
          { id: "no", label: "No response" },
        ],
        min: 1,
        max: 1,
        bag: { cardId, side },
      };
      return null;
    }
  }
  return startEffect(g, side, cardId);
}

function startEffect(g: Game, side: Side, cardId: number): string | null {
  const card = ENABLER_BY_ID[cardId];
  const enemy = other(side);
  const flag = (id: Parameters<typeof hasEffect>[1]) => {
    if (!hasEffect(g, id)) g.effects.push({ id } as never);
  };
  switch (cardId) {
    case 19: flag("us_a2a_adv"); say(g, "Improved Munitions: your air-to-air hit rolls are at advantage this ATO. Damage dice stay a single D4."); return null;
    case 26: flag("prc_acquire_dis"); say(g, "EW Spoofing: their acquisition rolls are at disadvantage this ATO."); return null;
    case 27: flag("prc_attack_dis"); say(g, "Defensive EW: their attack rolls are at disadvantage this ATO. Damage is unchanged."); return null;
    case 28: flag("us_attack_adv"); say(g, "Offensive EW: your attack rolls are at advantage this ATO. Damage is unchanged."); return null;
    case 35: flag("prc_base_dis"); say(g, "Space-Based EW: their attacks on bases and squadron cards are at disadvantage this ATO."); return null;
    case 71: flag("h6_adv"); say(g, "Badger Surge: the H-6K hit roll is at advantage this ATO. The damage die is still one plain D4. Missile defense can cancel that advantage."); return null;
    case 90: flag("us_attack_dis"); say(g, "Space-Based EW: every US attack roll is at disadvantage this ATO, bases and tokens. Damage dice are not."); return null;
    case 69: flag("elite"); say(g, "Elite Pilots: the next PRC air-to-air attack is at advantage."); return null;
    case 33: {
      const n = dropCyber(g, enemy, 2);
      say(g, `Joint Defensive Cyber: their Cyber Rate drops by ${n} to ${g.cyber[enemy]}.`);
      return null;
    }
    case 23:
    case 82: {
      const n = dropCyber(g, enemy, 1);
      say(g, `${card.name}: their Cyber Rate drops by ${n} to ${g.cyber[enemy]}.`);
      return null;
    }
    case 15: case 22: case 80: case 97:
      return askDie(g, side, "cyber_card", `${card.name}: roll 1 D4 and compare it to the access value between ${g.cyber[side]} and ${Math.min(4, g.cyber[side] + 1)}.`, { cardId, side });
    case 14: case 31: case 70: case 73: case 94: case 98:
      return askDie(g, side, "acquire_roll", `${card.name}: roll 1 D4. You acquire that many enemy tokens.`, { cardId, side, cyberOn4: cardId === 14 || cardId === 98 ? 1 : 0 });
    case 21:
    case 83:
      return askPickTokens(g, side, "flip", g.cyber[side], `Cyber Reconnaissance acquires ${g.cyber[side]} face-down token${g.cyber[side] === 1 ? "" : "s"}. Grounded aircraft are immune.`, unacquired(g, enemy));
    case 25:
    case 84:
      return askPickTokens(g, side, "kill", g.cyber[side], `Destroy up to ${g.cyber[side]} airborne enemy UAS.`, uasTargets(g, enemy));
    case 34:
      return askPickTokens(g, side, "kill", g.cyber[side] * 2, `Remove up to ${g.cyber[side] * 2} airborne enemy tokens (twice your Cyber Rate).`, g.tokens.filter((t) => t.side === enemy && !t.onCard));
    case 24:
    case 81:
      g.pending = {
        kind: "choose", who: who(g, side), op: "cyber_mode", prompt: `${card.name}: remove tokens, or force a discard?`,
        detail: "They choose which enablers to discard. Grounded tokens cannot be removed.",
        options: [{ id: "tokens", label: `Remove ${g.cyber[side]} tokens` }, { id: "discard", label: `They discard ${g.cyber[side]} enablers` }],
        min: 1, max: 1, bag: { side, n: g.cyber[side], cardId },
      };
      return null;
    case 72:
      g.pending = {
        kind: "choose", who: "them", op: "sma", prompt: "Special Mission Aircraft: which did they choose?",
        detail: card.effect,
        options: [{ id: "acquire", label: "Roll and acquire" }, { id: "adv", label: "Next air-to-air at advantage" }],
        min: 1, max: 1, bag: { side },
      };
      return null;
    case 30: case 37: case 86: case 87: case 88:
      return askBand(g, side, card.generates!, 1, card.name);
    case 85:
      return askBand(g, side, "J15", 4, "Place all 4 J-15s on one band, face down.");
    case 42:
      return askBand(g, side, "DDG115", 1, "Place DDG 115, then the Tomahawk strikes the airbase.");
    case 36:
      g.pending = {
        kind: "choose", who: who(g, side), op: "ada_home", prompt: "Place the ADA token.",
        detail: "The box only has two US ADA tokens.",
        options: [{ id: "us_airbase", label: "US airbase" }, { id: "us_cl", label: "Contingency location" }],
        min: 1, max: 1, bag: { side },
      };
      return null;
    case 40:
      g.pending = {
        kind: "choose", who: who(g, side), op: "infantry", prompt: "Where does Infantry Battalion sit?",
        detail: card.effect,
        options: [{ id: "us_airbase", label: "Airbase" }, { id: "us_cl", label: "Contingency location" }],
        min: 1, max: 1, bag: { side },
      };
      return null;
    case 16:
    case 66:
      return askExtraSquadron(g, side);
    case 20: {
      const cls = g.squadrons.filter((s) => s.side === "US" && s.home === "cl" && s.inPlay && !s.activated);
      if (!cls.length) return noteOnly(g, "Flying Crew Chief is in play, but no contingency squadron is waiting to generate. It will still max-generate the next CL squadron you launch this ATO.");
      g.effects.push({ id: "fcc", cardId: cls[0]!.cardId });
      say(g, `Flying Crew Chief: ${SQUADRON_BY_ID[cls[0]!.cardId].name} will generate every aircraft.`);
      return null;
    }
    case 74: {
      const ftrs = g.squadrons.filter((s) => s.side === "PRC" && s.inPlay && !s.destroyed && TOKEN_BY_ID[SQUADRON_BY_ID[s.cardId].token].fighter);
      g.pending = {
        kind: "choose", who: "them", op: "munitions", prompt: "Which fighter squadron gets air-to-air range 4?",
        detail: card.effect, min: 1, max: 1, bag: {},
        options: ftrs.map((s) => ({ id: String(s.cardId), label: SQUADRON_BY_ID[s.cardId].name })),
      };
      return null;
    }
    case 41: case 75: case 76:
      return beginBaseStrike(g, side, card.name, true, false, false);
    case 78:
      return beginBaseStrike(g, side, card.name, false, true, false);
    case 95: case 96:
      return beginBaseStrike(g, side, card.name, false, true, true);
    case 43: case 44: case 77: case 89:
      return askShip(g, side, card.name);
    case 91: {
      const spent = g.spentForever.filter((id) => ENABLER_BY_ID[id]?.plassf && id !== 91);
      if (!spent.length) return noteOnly(g, "No spent PLASSF card to bring back.");
      g.pending = {
        kind: "choose", who: "them", op: "reconstitute", prompt: "Which spent PLASSF card returns next ATO?",
        detail: card.effect, min: 1, max: 1, bag: {},
        options: spent.map((id) => ({ id: String(id), label: ENABLER_BY_ID[id].name })),
      };
      return null;
    }
    default:
      say(g, card.effect);
      return null;
  }
}

function noteOnly(g: Game, text: string): string | null {
  say(g, text);
  return null;
}

function dropCyber(g: Game, side: Side, n: number): number {
  const before = g.cyber[side];
  g.cyber[side] = Math.max(0, before - n);
  return before - g.cyber[side];
}

function askDie(g: Game, side: Side, op: string, prompt: string, bag: Pending["bag"]): string | null {
  g.pending = { kind: "die", who: who(g, side), mode: "normal", op, prompt, detail: "Tap the face on the physical die, or use Roll for me.", bag };
  return null;
}

function askBand(g: Game, side: Side, type: Token["type"], n: number, prompt: string): string | null {
  g.pending = {
    kind: "choose", who: who(g, side), op: "spawn_band", prompt, detail: `The box has ${available(g, type)} ${TOKEN_BY_ID[type].name} left.`,
    options: BANDS.map((b) => ({ id: b, label: locShort(b, side) })),
    min: 1, max: 1, bag: { side, type, n },
  };
  return null;
}

function askPickTokens(g: Game, side: Side, op: "flip" | "kill", n: number, prompt: string, pool: Token[]): string | null {
  if (!pool.length || n <= 0) return noteOnly(g, `${prompt} There is no legal target, so the card has no effect.`);
  g.pending = {
    kind: "choose", who: who(g, side), op: op === "flip" ? "flip_tokens" : "kill_tokens",
    prompt, detail: "Grounded tokens are immune to cyber removal.",
    options: pool.map((t) => ({ id: t.id, label: `${TOKEN_BY_ID[t.type].name} · ${locShort(t.loc)}`, detail: t.acquired ? "face up" : "face down" })),
    min: 1, max: Math.min(n, pool.length), bag: { side, n },
  };
  return null;
}

function askExtraSquadron(g: Game, side: Side): string | null {
  const have = new Set(g.squadrons.filter((s) => s.side === side && (s.inPlay || s.destroyed)).map((s) => s.cardId));
  const opts = Object.values(SQUADRON_BY_ID).filter((s) => s.side === side && !have.has(s.id) && !g.squadrons.some((r) => r.cardId === s.id && r.destroyed));
  if (!opts.length) return noteOnly(g, "No squadron card left to add.");
  g.pending = {
    kind: "choose", who: who(g, side), op: "extra_sq", prompt: "Which extra squadron comes onto the airbase?",
    detail: "It does not count against the posture limit. Place it face down, ready to generate.",
    options: opts.map((s) => ({ id: String(s.id), label: s.name, detail: TOKEN_BY_ID[s.token].name })),
    min: 1, max: 1, bag: { side },
  };
  return null;
}

function askShip(g: Game, side: Side, name: string): string | null {
  const pool = shipTargets(g, other(side));
  if (!pool.length) return noteOnly(g, `${name}: no enemy surface combatant is on the board.`);
  g.pending = {
    kind: "choose", who: who(g, side), op: "kill_ship", prompt: `${name}: which ship is destroyed?`,
    detail: "This hits automatically. Ships are worth 3 VP.",
    options: pool.map((t) => ({ id: t.id, label: `${TOKEN_BY_ID[t.type].name} · ${locShort(t.loc)}` })),
    min: 1, max: 1, bag: { side },
  };
  return null;
}

function beginBaseStrike(g: Game, side: Side, source: string, toHit: boolean, unblockable: boolean, sof: boolean): string | null {
  const enemy = other(side);
  const loc = ownAirbase(enemy);
  const from = ownStandoff(side);
  const bag: Pending["bag"] = { side, source, sof: sof ? 1 : 0, unblockable: unblockable ? 1 : 0, toHit: toHit ? 1 : 0, from, targetLoc: loc, targetSide: enemy, targetKind: "base", by: who(g, side) };
  if (!unblockable) {
    const mds = mdOptions(g, enemy, from, loc);
    if (mds.length) {
      g.pending = {
        kind: "md", who: who(g, enemy), op: "md_base",
        prompt: enemy === g.ourSide ? "Declare missile defense before this strike rolls?" : "Did they declare missile defense?",
        detail: "Only the hit roll is disadvantaged. Damage is one plain D4.",
        options: [...mds.map((t) => ({ id: t.id, label: TOKEN_BY_ID[t.type].name, detail: locShort(t.loc) })), { id: "no", label: "No defense" }],
        bag,
      };
      return null;
    }
  }
  return openBaseDie(g, bag, toHit);
}

function openBaseDie(g: Game, bag: Pending["bag"], toHit: boolean): string | null {
  const side = String(bag.side) as Side;
  if (toHit) {
    const target = rebuildTarget({ ...bag, targetKind: "base", targetLoc: bag.targetLoc, targetSide: bag.targetSide });
    const mods = modifiers(g, null, side, "base", target);
    const mode = netMode(mods.adv + (bagNum(bag, "md") ? 0 : 0), mods.dis + (bagNum(bag, "mdDis")));
    g.pending = { kind: "die", who: who(g, side), mode, op: "base_to_hit", prompt: `${bag.source} needs 2+ to hit. Roll ${modeLabel(mode)}.`, detail: "If it hits, you roll one more D4 for damage. That die is never modified.", bag: { ...bag, threshold: 2 } };
    return null;
  }
  g.pending = { kind: "die", who: who(g, side), mode: "normal", op: "base_damage_direct", prompt: `${bag.source}: roll 1 D4. That is the damage.`, detail: "Unblockable by missile defense. Red Horse or Resilient Bases can still cancel the damage after you see it. Infantry shields squadrons from SOF.", bag };
  return null;
}

function bagNum(bag: Pending["bag"], key: string): number {
  const v = bag[key];
  return typeof v === "number" ? v : Number(v ?? 0);
}

function resolvePending(g: Game, ev: Ev): string | null {
  const p = g.pending!;
  if (ev.t === "md" && (p.op === "md_then_shot" || p.op === "md_base")) {
    if (p.op === "md_then_shot") {
      applyMdChoice(g, ev.id);
      return null;
    }
    const dis = ev.id && ev.id !== "no" ? 1 : 0;
    if (ev.id && ev.id !== "no") {
      const t = token(g, ev.id);
      if (t && TOKEN_BY_ID[t.type].airSalvos != null) t.airSalvosUsed += 1;
    }
    return openBaseDie(g, { ...p.bag, mdDis: dis }, bagNum(p.bag, "toHit") === 1);
  }
  if (ev.t === "roll" && p.kind === "die") return resolveDie(g, ev.value);
  if (ev.t === "respond") return resolveRespond(g, ev.id);
  if (ev.t === "choose") return resolveChoose(g, ev.ids);
  if (ev.t === "allocate") {
    const err = applyAllocation(g, ev.picks);
    return err;
  }
  if (ev.t === "ack") return "Use the buttons on this step.";
  return "Use the buttons on this step.";
}

function resolveDie(g: Game, roll: D4): string | null {
  const p = g.pending!;
  const bag = p.bag;
  if (p.op === "hit_roll") {
    resolveHit(g, roll);
    return null;
  }
  if (p.op === "damage_roll") {
    resolveDamage(g, roll);
    return null;
  }
  if (p.op === "acquire_die") {
    const ok = resolveAcquire(g, roll, String(bag.shooterId), String(bag.targetId));
    let left = bagNum(bag, "rollsLeft") - 1;
    g.actions.acquired = true;
    const shooter = token(g, String(bag.shooterId));
    if (!ok && shooter && (shooter.type === "ATK_US" || shooter.type === "ATK_PRC" || shooter.type === "RECON_US" || shooter.type === "RECON_PRC") && holding(g, 68)) {
      g.pending = { kind: "response", who: "us", op: "uas_pro", prompt: "Play UAS Proliferation for another acquisition roll?", detail: ENABLER_BY_ID[68].effect, options: [{ id: "68", label: "Play it" }, { id: "no", label: "No" }], bag };
      return null;
    }
    if (left > 0 && shooter) {
      const more = acquireTargets(g, shooter);
      if (more.length) {
        g.pending = {
          kind: "choose", who: String(bag.by) as "us" | "them", op: "acquire_again",
          prompt: "This sensor still has a roll. Acquire again?",
          detail: "You may target the same token or a different one.",
          options: [...more.map((t) => ({ id: t.id, label: `${TOKEN_BY_ID[t.type].name} · ${locShort(t.loc)}` })), { id: "no", label: "Stop" }],
          min: 1, max: 1, bag: { ...bag, rollsLeft: left },
        };
        return null;
      }
    }
    g.pending = null;
    return null;
  }
  if (p.op === "cl_gen") {
    const cap = bagNum(bag, "cap");
    const up = Math.min(roll, cap);
    const cardId = bagNum(bag, "cardId");
    const side = String(bag.side) as Side;
    const loc = String(bag.loc) as Loc;
    launch(g, side, cardId, loc, up, cap - up);
    const row = g.squadrons.find((s) => s.cardId === cardId)!;
    row.activated = true;
    g.actions.activated = true;
    g.activated.push({ cardId, ato: g.ato, side });
    g.pending = null;
    say(g, `CL roll ${roll}: launch ${up}. ${cap - up ? `${cap - up} stay on the card and cannot fly this ATO.` : "All aircraft launch."}`);
    return null;
  }
  if (p.op === "relaunch") {
    const cardId = bagNum(bag, "cardId");
    const sitting = g.tokens.filter((t) => t.squadronCardId === cardId && t.onCard);
    g.actions.activated = true;
    g.pending = null;
    if (roll === 1) {
      for (const t of sitting) destroyToken(g, t, "broken on relaunch", other(g.ourSide));
      say(g, `Relaunch rolls 1. All ${sitting.length} aircraft on ${SQUADRON_BY_ID[cardId].name} are broken and go to the enemy for points.`);
    } else {
      const loc = ownBand1(g.ourSide);
      for (const t of sitting) {
        t.onCard = false; t.rtb = false; t.loc = loc; t.acquired = false; t.airSpent = false; t.surfSpent = false; t.winchester = false; t.suppressed = false;
      }
      say(g, `Relaunch rolls ${roll}. Put ${sitting.length} fighters face down on ${locShort(loc, g.ourSide)}, rearmed.`);
    }
    return null;
  }
  if (p.op === "cyber_card") {
    const side = String(bag.side) as Side;
    const before = g.cyber[side];
    const res = applyCyberRoll(before, roll);
    g.cyber[side] = res.rate;
    g.pending = null;
    if (res.instantWin) {
      g.winner = side; g.winReason = "cyber"; g.phase = "game_over";
      say(g, `Roll ${roll}. Cyber Rate 4. ${sideName(side)} wins the campaign now.`);
      return null;
    }
    const need = [2, 3, 4, 4][before] ?? 4;
    say(g, res.raised ? `Roll ${roll} meets ${need}. Cyber Rate is now ${res.rate}.` : `Roll ${roll} is short of ${need}. Cyber Rate stays ${before}.`);
    return null;
  }
  if (p.op === "acquire_roll") {
    const side = String(bag.side) as Side;
    const n = roll;
    if ((bagNum(bag, "cyberOn4") === 1) && roll === 4) {
      if (raiseCyber(g, side, 1)) return null;
      say(g, "A 4 also raises your Cyber Rate by 1.");
    }
    return askPickTokens(g, side, "flip", n, `Acquire ${n} face-down enemy token${n === 1 ? "" : "s"}.`, unacquired(g, other(side)));
  }
  if (p.op === "base_to_hit") {
    const need = 2;
    if (roll < need) {
      g.pending = null;
      say(g, `${bag.source} rolls ${roll}. Miss — needed ${need}+.`);
      return null;
    }
    g.pending = { kind: "die", who: p.who, mode: "normal", op: "base_damage_direct", prompt: `Hit with ${roll}. Roll 1 D4 for damage.`, detail: "Damage is a single unmodified D4.", bag };
    return null;
  }
  if (p.op === "base_damage_direct") {
    const enemy = other(String(bag.side) as Side);
    if (enemy === g.ourSide && g.ourSide === "US" && bagNum(bag, "horseAsked") !== 1) {
      const cards = responseCards(g, "base");
      if (cards.length) {
        g.pending = {
          kind: "response", who: "us", op: "cancel_damage",
          prompt: `They rolled ${roll} damage on your base. Play a card to cancel all of it?`,
          detail: "It hit, but no cubes are placed. This also stops an unblockable hypersonic.",
          options: [...cards.map((id) => ({ id: String(id), label: ENABLER_BY_ID[id].name })), { id: "no", label: "Take the damage" }],
          bag: { ...bag, damage: roll },
        };
        return null;
      }
    }
    return allocateBase(g, bag, roll);
  }
  return "That roll doesn't match the step.";
}

function allocateBase(g: Game, bag: Pending["bag"], hits: number): string | null {
  const enemy = String(bag.targetSide ?? other(String(bag.side) as Side)) as Side;
  const loc = String(bag.targetLoc ?? ownAirbase(enemy)) as Loc;
  g.pending = {
    kind: "allocate", who: String(bag.by ?? "them") as "us" | "them", op: "allocate", hits,
    prompt: `Place ${hits} damage.`,
    detail: "Squadron cards take 2. Tokens take 1. Airbase boxes are 1 VP each and do not harm units. Damage stays on this base.",
    options: baseOptions(g, enemy, loc, bagNum(bag, "sof") === 1),
    bag: { ...bag, damage: hits, targetSide: enemy, targetLoc: loc, targetKind: "base", source: bag.source ?? "Strike" },
  };
  return null;
}

function baseOptions(g: Game, side: Side, loc: Loc, sof: boolean): Pending["options"] {
  const opts: NonNullable<Pending["options"]> = [];
  const room = Math.max(0, 3 - g.baseHits.filter((b) => b.victim === side).reduce((s, b) => s + b.n, 0));
  if (room && (loc === "us_airbase" || loc === "prc_airbase")) opts.push({ id: "base", label: "Airbase VP boxes", detail: `${room} left`, max: room });
  const infantry = g.effects.find((e) => e.id === "infantry" && e.side === side && e.loc === loc);
  const shield = sof && infantry;
  if (!shield) {
    for (const sq of g.squadrons.filter((s) => s.side === side && s.inPlay && !s.destroyed && (s.home === "cl" ? loc === "us_cl" : loc === ownAirbase(side)))) {
      const left = 2 - sq.damage;
      if (left > 0) opts.push({ id: `sq:${sq.cardId}`, label: SQUADRON_BY_ID[sq.cardId].name, max: left, detail: `${sq.damage}/2` });
    }
  }
  if (infantry && infantry.id === "infantry" && infantry.damage < 2) opts.push({ id: "infantry", label: "Infantry Battalion", max: 2 - infantry.damage });
  return opts;
}

function resolveRespond(g: Game, id: string | null): string | null {
  const p = g.pending!;
  const play = id && id !== "no" ? Number(id) : null;
  if (p.op === "cancel_damage") {
    if (play) {
      markPlayed(g, g.ourSide, play);
      g.pending = null;
      say(g, `${ENABLER_BY_ID[play].name} cancels the damage. It hit, but place no cubes.`);
      noteDecision(g, `Played ${ENABLER_BY_ID[play].name} to save the base.`);
      return null;
    }
    return allocateBase(g, p.bag, bagNum(p.bag, "damage"));
  }
  if (p.op === "decoy_hit") {
    if (play) {
      markPlayed(g, "US", 29);
      g.pending = null;
      g.actions.shot = true;
      say(g, "Air Launched Decoy cancels the hit. No damage. Winchester from the attack roll still stands.");
      return null;
    }
    continueAfterHit(g, bagNum(p.bag, "hitRoll") as D4);
    return null;
  }
  if (p.op === "fo_shot") {
    const bag = p.bag;
    const shooter = token(g, String(bag.shooterId))!;
    const target = rebuildTarget(bag);
    const weapon = String(bag.weapon) as Weapon;
    if (play) {
      markPlayed(g, "US", 13);
      maybeMdThenShot(g, { by: "us", shooterId: shooter.id, target, weapon, from: shooter.loc, source: String(bag.source), defender: other(shooter.side), auto: true });
      return null;
    }
    maybeMdThenShot(g, { by: "us", shooterId: shooter.id, target, weapon, from: shooter.loc, source: String(bag.source), defender: other(shooter.side) });
    return null;
  }
  if (p.op === "uas_pro") {
    if (play) markPlayed(g, "PRC", 68);
    g.pending = null;
    if (play) say(g, "UAS Proliferation: take the extra acquisition as another acquire on a later note — roll again if the table did.");
    return null;
  }
  g.pending = null;
  return null;
}

function resolveChoose(g: Game, ids: string[]): string | null {
  const p = g.pending!;
  if (p.min && ids.filter((id) => id !== "no").length < p.min && !ids.includes("no")) return `Pick at least ${p.min}.`;
  if (p.max && ids.length > p.max) return `Pick at most ${p.max}.`;
  const bag = p.bag;
  if (ids[0] === "no" && p.op !== "cyber_mode" && p.op !== "their_cancel") {
    g.pending = null;
    say(g, "No further action.");
    return null;
  }
  if (p.op === "gen_loc") return placeGenerated(g, String(bag.side) as Side, bagNum(bag, "cardId"), ids[0] as Loc, String(bag.by) as "us" | "them");
  if (p.op === "their_cancel") {
    if (ids[0] !== "no") {
      markPlayed(g, other(g.ourSide), Number(ids[0]));
      g.pending = null;
      say(g, `They play ${cardName(Number(ids[0]))} and cancel your card. Both cards are spent.`);
      return null;
    }
    g.pending = null;
    return startEffect(g, String(bag.side) as Side, bagNum(bag, "cardId"));
  }
  if (p.op === "flip_tokens") {
    for (const id of ids) {
      const t = token(g, id);
      if (t) t.acquired = true;
    }
    g.pending = null;
    say(g, `Flip ${ids.length} token${ids.length === 1 ? "" : "s"} face up.`);
    return null;
  }
  if (p.op === "kill_tokens" || p.op === "kill_ship") {
    const attacker = String(bag.side ?? other(g.ourSide)) as Side;
    const names: string[] = [];
    for (const id of ids) {
      const t = token(g, id);
      if (!t) continue;
      names.push(TOKEN_BY_ID[t.type].name);
      destroyToken(g, t, "enabler", attacker === t.side ? other(t.side) : attacker);
    }
    g.pending = null;
    say(g, `Destroyed: ${names.join(", ")}. Score them for the attacker.`);
    return null;
  }
  if (p.op === "cyber_mode") {
    const side = String(bag.side) as Side;
    const n = bagNum(bag, "n");
    if (ids[0] === "discard") {
      g.pending = null;
      if (side === g.ourSide) noteTheirHandShrunk(g, n);
      g.theirUnknown = Math.max(0, g.theirUnknown - (side === g.ourSide ? n : 0));
      say(g, `They discard ${n} enabler${n === 1 ? "" : "s"}. They choose which. Write the names in the log if you saw them.`);
      return null;
    }
    return askPickTokens(g, side, "kill", n, `Remove ${n} airborne tokens.`, g.tokens.filter((t) => t.side === other(side) && !t.onCard));
  }
  if (p.op === "sma") {
    g.pending = null;
    if (ids[0] === "adv") {
      g.effects.push({ id: "sma_a2a" });
      say(g, "Next PRC air-to-air attack is at advantage.");
      return null;
    }
    return askDie(g, "PRC", "acquire_roll", "Special Mission Aircraft: roll 1 D4 and acquire that many.", { side: "PRC", cyberOn4: 0 });
  }
  if (p.op === "spawn_band") {
    const type = String(bag.type) as Token["type"];
    const side = String(bag.side) as Side;
    const n = Math.min(bagNum(bag, "n"), available(g, type));
    for (let i = 0; i < n; i++) makeToken(g, blankToken(type, side, ids[0] as Loc, true, null));
    g.enablerTokensThisTurn += n;
    g.pending = null;
    say(g, `Place ${n} ${TOKEN_BY_ID[type].name} on ${locShort(ids[0] as Loc, side)}, face down.`);
    if (type === "DDG115") return beginBaseStrike(g, side, "Tomahawk", true, false, false);
    return null;
  }
  if (p.op === "ada_home") {
    const loc = ids[0] as Loc;
    if (available(g, "ADA_US") <= 0) {
      g.pending = null;
      return "Both US ADA tokens are already out or destroyed.";
    }
    makeToken(g, blankToken("ADA_US", "US", loc, true, null));
    g.enablerTokensThisTurn += 1;
    g.pending = null;
    say(g, `Place one ADA on ${locShort(loc)}, face down. It can shoot and provide missile defense.`);
    return null;
  }
  if (p.op === "infantry") {
    g.effects.push({ id: "infantry", side: "US", loc: ids[0] as Loc, damage: 0 });
    g.pending = null;
    say(g, `Infantry Battalion is on ${locShort(ids[0] as Loc)}. SOF cannot attack squadrons there.`);
    return null;
  }
  if (p.op === "extra_sq") {
    const side = String(bag.side) as Side;
    const cardId = Number(ids[0]);
    g.squadrons.push({ cardId, side, home: "airbase", inPlay: true, activated: false, damage: 0, destroyed: false, fieldedAto: g.ato });
    g.pending = null;
    say(g, `Add ${SQUADRON_BY_ID[cardId].name} face down on the airbase. It can generate later.`);
    return null;
  }
  if (p.op === "munitions") {
    g.effects.push({ id: "munitions", cardId: Number(ids[0]) });
    g.pending = null;
    say(g, `${SQUADRON_BY_ID[Number(ids[0])].name} shoots air-to-air at range 4 this ATO.`);
    return null;
  }
  if (p.op === "reconstitute") {
    const id = Number(ids[0]);
    g.spentForever = g.spentForever.filter((c) => c !== id);
    g.pending = null;
    say(g, `${cardName(id)} can be taken again next ATO.`);
    return null;
  }
  if (p.op === "acquire_again") {
    const left = bagNum(bag, "rollsLeft");
    g.pending = {
      kind: "die", who: String(bag.by) as "us" | "them", mode: "normal", op: "acquire_die",
      prompt: "Roll the extra acquisition.",
      detail: "Equal or higher than the target's acquire value, plus any bonus.",
      bag: { shooterId: bag.shooterId, targetId: ids[0], by: bag.by, rollsLeft: left },
    };
    return null;
  }
  g.pending = null;
  return null;
}

function applyFix(g: Game, patch: FixPatch): string | null {
  if (patch.tokenLoc) {
    const t = token(g, patch.tokenLoc.id);
    if (!t) return "No such token.";
    t.loc = patch.tokenLoc.loc;
    t.onCard = false;
  }
  if (patch.tokenAcquired) {
    const t = token(g, patch.tokenAcquired.id);
    if (!t) return "No such token.";
    t.acquired = patch.tokenAcquired.acquired;
  }
  if (patch.removeToken) {
    g.tokens = g.tokens.filter((t) => t.id !== patch.removeToken);
  }
  if (patch.squadronDamage) {
    const row = g.squadrons.find((s) => s.cardId === patch.squadronDamage!.cardId);
    if (!row) return "No such squadron.";
    row.damage = Math.max(0, Math.min(2, patch.squadronDamage.damage));
    row.destroyed = row.damage >= 2;
  }
  if (patch.baseHits) {
    g.baseHits = g.baseHits.filter((b) => b.victim !== patch.baseHits!.side);
    if (patch.baseHits.hits > 0) g.baseHits.push({ ato: g.ato, victim: patch.baseHits.side, n: Math.min(3, patch.baseHits.hits) });
  }
  if (patch.cyber) g.cyber[patch.cyber.side] = Math.max(0, Math.min(4, patch.cyber.rate));
  if (patch.addToken) {
    makeToken(g, blankToken(patch.addToken.type, patch.addToken.side, patch.addToken.loc, false, null));
    const t = g.tokens[g.tokens.length - 1]!;
    t.acquired = patch.addToken.acquired;
  }
  say(g, "Board corrected. This did not award victory points — use the turn entry if something was actually destroyed.");
  return null;
}

export { freshGame, actorSide };

// Silence a few intentional re-exports used by the UI layer.
void destroySquadron;
void hitSquadron;
void addBaseHits;
void defaultMission;
void ownBand1;
void continueAfterHit;
void pct;
void pAtLeast;
void canGenerate;
void canEnabler;
