import { ENABLER_BY_ID, SQUADRON_BY_ID, TOKEN_BY_ID } from "./data";
import { acquireSentence, modifiers, thresholdFor } from "./combat";
import { netMode, pAtLeast, pct } from "./dice";
import { hasEffect, holding } from "./mutate";
import { acquireTargets, bandChoicesForGenerate, moveDestinations, relaunchable, shootTargets } from "./legal";
import { inRange, locShort, ownStandoff } from "./range";
import { annotateRecommendations } from "./hand";
import type { Game, Loc, Recommendation, Target, Token } from "./types";
import { other } from "./types";

const STEALTH = new Set(["J20", "F22", "F35A"]);

function us(g: Game): boolean {
  return g.ourSide === "US";
}

function lead(g: Game): string {
  return g.lastOpponent ? `They ${g.lastOpponent.text}. ` : "";
}

export function recommend(g: Game): Recommendation[] {
  if (g.phase !== "play" && g.phase !== "game_over") return [];
  const pending = pendingRecs(g);
  if (pending.length) return annotateRecommendations(g, pending.slice(0, 3));
  const recs = [...reactions(g), ...general(g)];
  recs.sort((a, b) => b.score - a.score);
  const out: Recommendation[] = [];
  const seen = new Set<string>();
  for (const rec of recs) {
    if (seen.has(rec.title)) continue;
    seen.add(rec.title);
    out.push(rec);
    if (out.length === 3) break;
  }
  return annotateRecommendations(g, out);
}

function pendingRecs(g: Game): Recommendation[] {
  const p = g.pending;
  if (!p) return [];
  const whyLead = lead(g);
  if (p.op === "cancel_damage" || (p.kind === "response" && p.options?.some((o) => o.id === "39" || o.id === "38"))) {
    const card = p.options?.find((o) => o.id === "39") ?? p.options?.find((o) => o.id === "38");
    return [
      {
        id: "play-save",
        title: card ? `Play ${card.label.replace("Play ", "")}` : "Cancel the damage",
        why: `${whyLead}The hit already happened. Resilient Bases or Red Horse erases every cube from this strike, including an unblockable hypersonic. Damage is not applied.`,
        odds: null,
        score: 200,
        kind: "response",
        action: { t: "respond", id: card?.id ?? "39" },
      },
      {
        id: "take-damage",
        title: "Take the damage",
        why: "Only if those cards are worth more later. A squadron dies at 2 hits, and each airbase box is 1 VP.",
        odds: null,
        score: 40,
        kind: "hold",
        action: { t: "respond", id: null },
      },
    ];
  }
  if (p.kind === "md" && p.who === "us") {
    const best = p.options?.find((o) => o.id !== "no");
    return [
      {
        id: "declare-md",
        title: best ? `Declare missile defense with ${best.label}` : "Declare missile defense",
        why: `${whyLead}Missile defense disadvantages only the hit roll. The damage die stays one plain D4. If Badger Surge gave them advantage, your defense cancels it.`,
        odds: "A 2+ hit falls from 75% to about 56% at disadvantage.",
        score: 200,
        kind: "md",
        action: best ? { t: "md", id: best.id } : null,
      },
      {
        id: "skip-md",
        title: "Don't defend",
        why: "Save a naval air salvo if the shot is unlikely to hurt. ADA spends nothing, so defending with ADA is usually free.",
        odds: null,
        score: 30,
        kind: "hold",
        action: { t: "md", id: null },
      },
    ];
  }
  return [];
}

function reactions(g: Game): Recommendation[] {
  const out: Recommendation[] = [];
  const last = g.lastOpponent;
  if (last?.kind === "generate" && last.tokenType && STEALTH.has(last.tokenType)) {
    const rec = acquireStealth(g, last.tokenType, last.loc);
    if (rec) out.push(rec);
  }
  if ((us(g) && hasEffect(g, "us_attack_dis")) || (!us(g) && hasEffect(g, "prc_attack_dis"))) {
    out.push(underDisadvantage(g));
  }
  if (badgerBomber(g)) out.push(badgerPlan(g));
  if (last?.kind === "pass") out.push(answeredPass(g));
  if (last?.kind === "acquire") out.push(answeredAcquire(g));
  return out;
}

function acquireStealth(g: Game, type: Token["type"], loc?: Loc): Recommendation | null {
  const name = TOKEN_BY_ID[type].name;
  const where = loc ? locShort(loc, other(g.ourSide)) : "the board";
  const targets = g.tokens.filter((t) => t.type === type && !t.acquired && t.side !== g.ourSide);
  const target = targets[0];
  const sensors = g.tokens.filter((t) => t.side === g.ourSide && !t.onCard && !t.winchester && TOKEN_BY_ID[t.type].acqRange != null);
  const aew = sensors.find((t) => t.type === "AEW_US" || t.type === "AEW_PRC");
  const sensor = aew ?? sensors[0];
  const bombers = g.squadrons.some((s) => s.side === g.ourSide && (SQUADRON_BY_ID[s.cardId].token === "B52" || SQUADRON_BY_ID[s.cardId].token === "H6"));
  const before = bombers ? "before they acquire your bombers" : "before they acquire your high-value aircraft";
  if (sensor && target && acquireTargets(g, sensor).some((t) => t.id === target.id)) {
    const mode = netMode(0, sensor.side === "PRC" && hasEffect(g, "prc_acquire_dis") ? 1 : 0);
    const info = acquireSentence(sensor, target, mode);
    return {
      id: "acq-stealth",
      title: `Acquire a ${name} with your ${TOKEN_BY_ID[sensor.type].name}`,
      why: `They just generated their ${name} squadron on ${where}. Acquire one with your ${TOKEN_BY_ID[sensor.type].name} ${before}. ${info.text}`,
      odds: info.odds,
      score: 180,
      kind: "acquire",
      action: { t: "acquire", tokenId: sensor.id, targetId: target.id },
    };
  }
  if (sensor && target) {
    const dest = moveDestinations(g, sensor).find((d) => inRange(d, target.loc, TOKEN_BY_ID[sensor.type].acqRange ?? 0));
    if (dest) {
      return {
        id: "move-sensor",
        title: `Move ${TOKEN_BY_ID[sensor.type].name} to ${locShort(dest, g.ourSide)}`,
        why: `They just generated their ${name} on ${where}. Your ${TOKEN_BY_ID[sensor.type].name} cannot see them yet. Move it, then acquire ${before}.`,
        odds: `${TOKEN_BY_ID[sensor.type].name} radar ${TOKEN_BY_ID[sensor.type].acqRange}, ${name} needs ${TOKEN_BY_ID[type].av}+ before the bonus.`,
        score: 170,
        kind: "move",
        action: { t: "move", tokenId: sensor.id, to: dest },
      };
    }
  }
  const card = unactivated(g)[0];
  if (card) {
    return {
      id: "gen-answer-stealth",
      title: `Generate ${SQUADRON_BY_ID[card].name}`,
      why: `They just generated their ${name} squadron on ${where}. You have no sensor in range. Get a squadron up ${before}.`,
      odds: null,
      score: 160,
      kind: "generate",
      action: generateAction(g, card),
    };
  }
  return null;
}

function underDisadvantage(g: Game): Recommendation {
  const card = us(g) ? "Space-Based EW" : "Defensive EW";
  const gen = unactivated(g)[0];
  const shot = bestShot(g);
  const shotOdds = shot ? shot.odds : "A 2+ shot falls from 75% to about 56% at disadvantage.";
  if (gen) {
    return {
      id: "prefer-generate",
      title: `Generate ${SQUADRON_BY_ID[gen].name}`,
      why: `They played ${card} (your attacks are at disadvantage this ATO). Prioritize generating and acquiring over low-odds shots. ${shot ? `A shot now is only ${shotOdds}.` : ""}`,
      odds: shotOdds,
      score: 175,
      kind: "generate",
      action: generateAction(g, gen),
    };
  }
  const sensor = g.tokens.find((t) => t.side === g.ourSide && acquireTargets(g, t).length);
  const target = sensor ? acquireTargets(g, sensor)[0] : undefined;
  if (sensor && target) {
    const info = acquireSentence(sensor, target, "normal");
    return {
      id: "prefer-acquire",
      title: `Acquire ${TOKEN_BY_ID[target.type].name}`,
      why: `They played ${card} (your attacks are at disadvantage this ATO). Prioritize generating and acquiring over low-odds shots. Acquisition is not an attack roll.`,
      odds: info.odds,
      score: 175,
      kind: "acquire",
      action: { t: "acquire", tokenId: sensor.id, targetId: target.id },
    };
  }
  return {
    id: "hold-fire",
    title: "Hold low-odds shots",
    why: `They played ${card} (your attacks are at disadvantage this ATO). Prioritize generating and acquiring over low-odds shots.`,
    odds: shotOdds,
    score: 150,
    kind: "hold",
    action: null,
  };
}

function badgerBomber(g: Game): boolean {
  return hasEffect(g, "h6_adv") && g.tokens.some((t) => t.type === "H6" && t.loc === ownStandoff("PRC"));
}

function badgerPlan(g: Game): Recommendation {
  const h6 = g.tokens.find((t) => t.type === "H6");
  const hold = holding(g, 39) || holding(g, 38);
  const ada = g.tokens.find((t) => t.side === g.ourSide && TOKEN_BY_ID[t.type].md);
  const why = `Their H-6K is in standoff${hasEffect(g, "h6_adv") ? " with Badger Surge" : ""}. Declare missile defense if they strike — it cancels Badger's advantage on the hit roll only — or play Resilient Bases to erase the damage.`;
  if (h6 && !h6.acquired) {
    const sensor = g.tokens.find((t) => t.side === g.ourSide && acquireTargets(g, t).some((x) => x.id === h6.id));
    if (sensor) {
      const info = acquireSentence(sensor, h6, "normal");
      return {
        id: "acq-h6",
        title: `Acquire the H-6K with ${TOKEN_BY_ID[sensor.type].name}`,
        why: `${why} It only needs a ${TOKEN_BY_ID["H6"].av}+ to flip, and it is worth 3 VP.`,
        odds: info.odds,
        score: 185,
        kind: "acquire",
        action: { t: "acquire", tokenId: sensor.id, targetId: h6.id },
      };
    }
  }
  return {
    id: "ready-md",
    title: hold ? "Hold Resilient Bases for the H-6K strike" : ada ? `Be ready to defend with ${TOKEN_BY_ID[ada.type].name}` : "Be ready for the H-6K",
    why,
    odds: "Badger makes the hit roll advantage (about 94% to roll 2+). Missile defense cancels that back to 75%. Damage is still one plain D4.",
    score: 185,
    kind: "hold",
    action: null,
  };
}

function answeredPass(g: Game): Recommendation {
  const shot = bestShot(g);
  if (shot && shot.p >= 0.5) return { ...shot.rec, score: 130, why: `They passed. ${shot.rec.why}` };
  return {
    id: "pass-back",
    title: "Pass to end the ATO",
    why: "They passed. If you also pass, both passes are in a row and the ATO ends. Do it when you are ahead, or when another shot is a bad trade.",
    odds: null,
    score: 90,
    kind: "pass",
    action: { t: "pass" },
  };
}

function answeredAcquire(g: Game): Recommendation {
  const name = g.lastOpponent?.text ?? "acquired one of your tokens";
  const shot = bestShot(g);
  if (shot) return { ...shot.rec, score: 140, why: `They ${name}. Shoot them before they shoot the token they just flipped. ${shot.rec.why}` };
  return {
    id: "after-acquire",
    title: "Move the acquired token or generate cover",
    why: `They ${name}. A face-up token can be shot. Move it out of range if you can, or generate a fighter.`,
    odds: null,
    score: 120,
    kind: "move",
    action: null,
  };
}

function general(g: Game): Recommendation[] {
  const out: Recommendation[] = [];
  if (g.active !== "us" || g.pending) return out;
  const disadvantaged = (us(g) && hasEffect(g, "us_attack_dis")) || (!us(g) && hasEffect(g, "prc_attack_dis"));
  for (const id of unactivated(g)) {
    out.push({
      id: `gen-${id}`,
      title: `Generate ${SQUADRON_BY_ID[id].name}`,
      why: `${lead(g)}Get ${TOKEN_BY_ID[SQUADRON_BY_ID[id].token].name} onto the board. You cannot move its tokens until the card is face up.`,
      odds: null,
      score: 58 + (SQUADRON_BY_ID[id].token === "B52" || SQUADRON_BY_ID[id].token === "H6" ? 8 : 0),
      kind: "generate",
      action: generateAction(g, id),
    });
  }
  for (const sensor of g.tokens.filter((t) => t.side === g.ourSide)) {
    for (const target of acquireTargets(g, sensor).slice(0, 3)) {
      const mode = netMode(0, sensor.side === "PRC" && hasEffect(g, "prc_acquire_dis") ? 1 : 0);
      const info = acquireSentence(sensor, target, mode);
      const av = TOKEN_BY_ID[target.type].av;
      out.push({
        id: `acq-${sensor.id}-${target.id}`,
        title: `Acquire ${TOKEN_BY_ID[target.type].name}`,
        why: `${lead(g)}Acquire before you shoot. ${info.text}`,
        odds: info.odds,
        score: 50 + av * 4,
        kind: "acquire",
        action: { t: "acquire", tokenId: sensor.id, targetId: target.id },
      });
    }
  }
  const shot = bestShot(g);
  if (shot) out.push({ ...shot.rec, score: shot.rec.score - (disadvantaged ? 40 : 0) });
  if (holding(g, 28) || holding(g, 19)) {
    const id = holding(g, 28) ? 28 : 19;
    out.push({
      id: `en-${id}`,
      title: `Play ${ENABLER_BY_ID[id].name}`,
      why: `${lead(g)}Play this before a strike package. It advantages the hit roll only, not the damage die.`,
      odds: "A 2+ hit goes from 75% to about 94%.",
      score: 64,
      kind: "enabler",
      action: { t: "play_enabler", cardId: id },
    });
  }
  if (relaunchable(g).length && !g.actions.activated && !g.actions.moved) {
    const id = relaunchable(g)[0]!;
    out.push({
      id: "relaunch",
      title: `Relaunch ${SQUADRON_BY_ID[id].name}`,
      why: "Winchester fighters can try to launch again. A 1 breaks every aircraft on that card.",
      odds: "75% to relaunch (anything but a 1).",
      score: 52,
      kind: "relaunch",
      action: { t: "relaunch", cardId: id },
    });
  }
  out.push({
    id: "pass",
    title: g.actions.enabler || g.actions.activated || g.actions.moved || g.actions.acquired || g.actions.shot ? "End the turn" : "Pass",
    why: lead(g) + (g.consecutivePasses ? "They already passed. Another pass ends the ATO." : "Pass when you have nothing worth spending a token on."),
    odds: null,
    score: 20,
    kind: "pass",
    action: { t: "pass" },
  });
  return out;
}

function unactivated(g: Game): number[] {
  if (g.actions.activated || g.actions.moved || g.actions.acquired || g.actions.shot) return [];
  return g.squadrons.filter((s) => s.side === g.ourSide && s.inPlay && !s.activated && !s.destroyed).map((s) => s.cardId);
}

function generateAction(g: Game, cardId: number): Recommendation["action"] {
  const choices = bandChoicesForGenerate(g.ourSide, cardId);
  if (!choices) return { t: "generate", cardId };
  const stand = ownStandoff(g.ourSide);
  const loc = choices.includes(stand) && (SQUADRON_BY_ID[cardId].token === "B52" || SQUADRON_BY_ID[cardId].token === "H6") ? stand : choices[0];
  return { t: "generate", cardId, loc };
}

function bestShot(g: Game): { rec: Recommendation; odds: string; p: number } | null {
  let best: { rec: Recommendation; odds: string; p: number } | null = null;
  for (const shooter of g.tokens.filter((t) => t.side === g.ourSide && !t.onCard && !t.winchester)) {
    for (const opt of shootTargets(g, shooter).slice(0, 4)) {
      const kind = opt.target.kind === "token" ? (opt.weapon === "air" ? "air" : "surface") : "base";
      const mods = modifiers(g, shooter, shooter.side, kind, opt.target as Target);
      const mode = netMode(mods.adv, mods.dis);
      const need = thresholdFor(shooter, opt.weapon);
      const p = pAtLeast(need, mode);
      const titleTarget = describe(g, opt.target);
      const vp = opt.target.kind === "squadron" ? 2 : opt.target.kind === "base" ? 1 : opt.target.kind === "token" ? vpOf(g, opt.target) : 1;
      const odds = `${pct(p)} to hit (need ${need}+${mode === "normal" ? "" : `, ${mode}`}). ${winLine(shooter)}`;
      const rec: Recommendation = {
        id: `shot-${shooter.id}-${JSON.stringify(opt.target)}`,
        title: `Shoot ${titleTarget} with ${TOKEN_BY_ID[shooter.type].name}`,
        why: `${lead(g)}${TOKEN_BY_ID[shooter.type].name} can reach ${titleTarget}. Worth about ${vp} VP if it dies.`,
        odds,
        score: 40 + vp * 8 + p * 20,
        kind: "shoot",
        action: { t: "shoot", tokenId: shooter.id, target: opt.target },
      };
      if (!best || rec.score > best.rec.score) best = { rec, odds, p };
    }
  }
  return best;
}

function describe(g: Game, target: Target): string {
  if (target.kind === "token") {
    const t = g.tokens.find((x) => x.id === target.id);
    return t ? TOKEN_BY_ID[t.type].name : "token";
  }
  if (target.kind === "squadron") return SQUADRON_BY_ID[target.cardId].name;
  if (target.kind === "base") return target.loc === "us_cl" ? "the contingency location" : `${target.side} airbase`;
  return "Infantry";
}

function vpOf(g: Game, target: Target & { kind: "token" }): number {
  const t = g.tokens.find((x) => x.id === target.id);
  if (!t) return 1;
  const k = TOKEN_BY_ID[t.type].score;
  return k === "other" ? 1 : 3;
}

function winLine(shooter: Token): string {
  const def = TOKEN_BY_ID[shooter.type];
  if (def.win === "uas") return "Attack UAS goes Winchester only on a 1 or 2.";
  if (def.win === "never") return "This token never goes Winchester.";
  if (def.win === "salvo") return "A 4 saves a salvo.";
  return `${def.name} goes Winchester on less than 4.`;
}
