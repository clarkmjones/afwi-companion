import { ENABLER_BY_ID, MOBILITY_IDS, isCyberCard, isSofCard, isSpaceCard } from "./data";
import type { Game, Phase, RecAction, Recommendation, Side } from "./types";
import { other } from "./types";

const SHIP_CARDS = new Set([37, 42, 86, 87, 88]);

type Counter = {
  id: number;
  side: Side;
  when: (action: RecAction) => boolean;
  hedge: string;
  altTitle: string;
};

/**
 * Response cards that can cancel a planned move. Names and effects come from the card list.
 * The hedge is what to do instead, based on that printed effect.
 */
const COUNTERS: Counter[] = [
  {
    id: 11, side: "US",
    when: (a) => a?.t === "play_enabler" && isSofCard(a.cardId),
    hedge: "Generate a squadron or shoot. AC-130 Gunship Attack only cancels a SOF card.",
    altTitle: "Don't play that SOF card",
  },
  {
    id: 23, side: "US",
    when: (a) => a?.t === "play_enabler" && isCyberCard(a.cardId),
    hedge: "Generate or shoot first. Defensive Cyber cancels a cyber card, or it can drop your Cyber Rate.",
    altTitle: "Don't play that cyber card yet",
  },
  {
    id: 29, side: "US",
    when: (a) => a?.t === "shoot" || (a?.t === "md" && a.id != null),
    hedge: "A shot can still send their plane home if the attack roll is under 4, because Air Launched Decoy cancels the hit and not the Winchester. For missile defense, you can skip it.",
    altTitle: "Don't rely on the hit sticking",
  },
  {
    id: 32, side: "US",
    when: (a) => a?.t === "play_enabler" && isSpaceCard(a.cardId),
    hedge: "Play a card that is not a space card, or generate. Counter Space only cancels a space card.",
    altTitle: "Don't play that space card",
  },
  {
    id: 38, side: "US",
    when: (a) => a?.t === "shoot" && a.target.kind === "base",
    hedge: "Shoot a token or a squadron card instead. Red Horse Squadron only cancels damage on the airbase or contingency location.",
    altTitle: "Don't strike the airbase",
  },
  {
    id: 39, side: "US",
    when: (a) => a?.t === "shoot" && a.target.kind === "base",
    hedge: "Shoot a token or a squadron card instead. Resilient Bases only cancels damage on the airbase or contingency location.",
    altTitle: "Don't strike the airbase",
  },
  {
    id: 43, side: "US",
    when: (a) => a?.t === "play_enabler" && (a.cardId === 89 || SHIP_CARDS.has(a.cardId)),
    hedge: "Hold the ship. Submarine Strike destroys one surface ship, or it cancels a submarine card.",
    altTitle: "Don't put the ship out",
  },
  {
    id: 65, side: "PRC",
    when: (a) => a?.t === "play_enabler" && MOBILITY_IDS.has(a.cardId),
    hedge: "Play a card that is not mobility or maintenance, or generate. Anti-Access/Area Denial only cancels those.",
    altTitle: "Don't play that mobility card",
  },
  {
    id: 79, side: "PRC",
    when: (a) => a?.t === "md" && a.id != null,
    hedge: "Defend with ADA if you have it. ADA spends nothing. Decoy Warheads cancels the defense, and a naval salvo you already marked is still spent.",
    altTitle: "Don't spend a ship salvo on defense",
  },
  {
    id: 82, side: "PRC",
    when: (a) => a?.t === "play_enabler" && isCyberCard(a.cardId),
    hedge: "Generate or shoot first. Defensive Cyber Operations cancels a cyber card, or it can drop your Cyber Rate.",
    altTitle: "Don't play that cyber card yet",
  },
  {
    id: 89, side: "PRC",
    when: (a) => a?.t === "play_enabler" && (a.cardId === 43 || SHIP_CARDS.has(a.cardId)),
    hedge: "Hold the ship. Diesel-Submarine Strike destroys one surface ship, or it cancels a submarine card.",
    altTitle: "Don't put the ship out",
  },
  {
    id: 92, side: "PRC",
    when: (a) => a?.t === "play_enabler" && isSpaceCard(a.cardId),
    hedge: "Play a card that is not a space card, or generate. Counter Space only cancels a space card.",
    altTitle: "Don't play that space card",
  },
  {
    id: 93, side: "PRC",
    when: (a) => a?.t === "play_enabler" && isSpaceCard(a.cardId),
    hedge: "Play a card that is not a space card, or generate. Anti-Satellite Strike only cancels a space card.",
    altTitle: "Don't play that space card",
  },
];

function stillPossible(g: Game, id: number): boolean {
  if (g.spentForever.includes(id)) return false;
  if (g.played.some((p) => p.cardId === id && p.ato === g.ato)) return false;
  return true;
}

function hedgeAction(g: Game): RecAction {
  const busy = g.actions.enabler || g.actions.activated || g.actions.moved || g.actions.acquired || g.actions.shot;
  if (!busy && !g.pending) {
    const sq = g.squadrons.find((s) => s.side === g.ourSide && s.inPlay && !s.activated && !s.destroyed);
    if (sq) return { t: "generate", cardId: sq.cardId };
  }
  if (g.pending?.kind === "md") return { t: "md", id: null };
  if (g.pending?.kind === "response") return { t: "respond", id: null };
  return { t: "pass" };
}

/** Ask for the hand on setup, when cards are drawn, and whenever a card can be played. */
export function shouldAskHand(phase: Phase, active: "us" | "them", pendingKind: string | null, pendingOp: string | null, draft: string | null): boolean {
  if (phase === "enablers" || phase === "sacrifice" || phase === "intel_seen" || phase === "intel_shown" || phase === "ato_break") return true;
  if (phase !== "play") return false;
  if (active === "them") return true;
  if (draft === "en") return true;
  if (pendingKind === "response" || pendingKind === "md" || pendingOp === "their_cancel") return true;
  return false;
}

export function threatFor(g: Game, action: RecAction): { text: string; alt: Recommendation | null } | null {
  if (!action || g.theirHandCount <= 0) return null;
  const them = other(g.ourSide);
  const visible = g.theirVisible.filter((id) => ENABLER_BY_ID[id]?.side === them);
  const hidden = Math.max(0, g.theirHandCount - visible.length);
  const hits = COUNTERS.filter((c) => c.side === them && c.when(action) && stillPossible(g, c.id));
  const seen = hits.filter((c) => visible.includes(c.id));
  const possible = hits.filter((c) => !visible.includes(c.id) && hidden > 0);
  const seenNames = visible.map((id) => ENABLER_BY_ID[id].name);
  if (seen.length) {
    const bits = seen.map((c) => `${ENABLER_BY_ID[c.id].name}. ${ENABLER_BY_ID[c.id].effect} ${c.hedge}`);
    const alt = seen[0];
    return {
      text: `They hold ${g.theirHandCount} cards. You can see ${bits.join(" Also ")}`,
      alt: {
        id: `hedge-${alt.id}`,
        title: alt.altTitle,
        why: alt.hedge,
        odds: null,
        score: 1,
        kind: "hold",
        action: hedgeAction(g),
      },
    };
  }
  if (possible[0]) {
    const card = ENABLER_BY_ID[possible[0].id];
    return {
      text: `They still hold ${g.theirHandCount} cards, and ${hidden} ${hidden === 1 ? "is" : "are"} hidden. A hidden card could be ${card.name}. ${card.effect} Hedge: ${possible[0].hedge}`,
      alt: null,
    };
  }
  const seenBit = seenNames.length ? ` You can see ${seenNames.join(", ")}.` : " You cannot see which ones.";
  return {
    text: `They still hold ${g.theirHandCount} cards.${seenBit} A hidden response card can cancel a play. Hedge: keep a second action ready.`,
    alt: null,
  };
}

export function annotateRecommendations(g: Game, recs: Recommendation[]): Recommendation[] {
  const top = recs[0];
  if (!top) return recs;
  const note = threatFor(g, top.action);
  if (!note) return recs;
  const next = [{ ...top, why: `${top.why} ${note.text}` }, ...recs.slice(1)];
  if (note.alt && !next.some((r) => r.title === note.alt!.title)) next.splice(1, 0, note.alt);
  return next.slice(0, 3);
}
