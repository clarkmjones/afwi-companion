import { ENABLER_BY_ID, SQUADRON_BY_ID } from "./data";
import { totalVp } from "./scoring";
import type { Game } from "./types";
import { other } from "./types";

export type Debrief = {
  well: string[];
  poorly: string[];
  questions: string[];
};

export function debrief(g: Game): Debrief {
  const us = g.ourSide;
  const them = other(us);
  const mine = totalVp(g, us);
  const theirs = totalVp(g, them);
  const well: string[] = [];
  const poorly: string[] = [];
  const packageSq = g.squadrons.filter((s) => s.side === us).map((s) => SQUADRON_BY_ID[s.cardId].name);
  if (packageSq.length) well.push(`You brought ${packageSq.slice(0, 4).join(", ")}.`);
  if (mine > theirs) well.push(`You finished ahead ${mine}–${theirs}.`);
  else if (theirs > mine) poorly.push(`They finished ahead ${theirs}–${mine}.`);
  else well.push(`The VP tally is level at ${mine}.`);
  if (g.winReason === "cyber") {
    (g.winner === us ? well : poorly).push(`${g.winner === us ? "You" : "They"} won by reaching Cyber Rate 4. That ends the campaign immediately.`);
  }
  const ourKills = g.kills.filter((k) => k.victim !== us);
  const high = ourKills.filter((k) => k.kind === "ship" || k.kind === "bomber" || k.kind === "ada" || k.kind === "aew");
  if (high.length) well.push(`High-value kills: ${high.map((k) => k.label).join(", ")}. Those are 3 VP each under Attrition.`);
  else poorly.push("No ship, bomber, ADA, or AEW kills. Attrition pays 3 VP for those and only 1 for a fighter.");
  const lostSq = g.squadrons.filter((s) => s.side === us && s.destroyed);
  if (lostSq.length) poorly.push(`Lost squadron cards: ${lostSq.map((s) => SQUADRON_BY_ID[s.cardId].name).join(", ")}. A card dies at 2 hits, and tokens still on it score for them.`);
  else well.push("No squadron card was destroyed. Two hits is all a card can take.");
  const saves = g.played.filter((p) => p.side === us && (p.cardId === 38 || p.cardId === 39));
  if (saves.length) well.push(`You played ${saves.map((p) => ENABLER_BY_ID[p.cardId].name).join(" and ")} and erased a base strike.`);
  const cyber = g.cyber[us];
  if (cyber >= 3) well.push(`Cyber Rate ${cyber} made your cyber cards multiply. Rate 4 would have ended it.`);
  else poorly.push(`Cyber stayed at ${cyber}. The access numbers are 3, then 4, then 4. A card that raises cyber is a whole turn.`);
  if (g.decisions.length) well.push(`Key calls: ${g.decisions.slice(0, 4).join(" ")}`);
  const questions = [
    "Which domain did you assume would decide it — air, cyber, or a missile strike — and did the other team punish that?",
    "Where did one card (cyber, a ship, Badger, Resilient Bases) matter more than another squadron?",
    "What would be harder in the real Indo-Pacific than on this table: logistics, allies, or not seeing their hand?",
  ];
  return { well: well.slice(0, 5), poorly: poorly.slice(0, 4), questions };
}
