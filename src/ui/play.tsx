import { useEffect, useState } from "react";
import { ENABLER_BY_ID, SQUADRON_BY_ID, TOKEN_BY_ID } from "../engine/data";
import type { Ev } from "../engine/game";
import {
  acquireTargets,
  bandChoicesForGenerate,
  canEnabler,
  canGenerate,
  canMas,
  describeTarget,
  moveDestinations,
  plausibleTheirEnablers,
  plausibleTheirSquadrons,
  relaunchable,
  shootTargets,
} from "../engine/legal";
import { recommend } from "../engine/recommend";
import { locShort } from "../engine/range";
import type { Game, Loc, Recommendation, Target } from "../engine/types";
import { other } from "../engine/types";
import { stepKey } from "../kid/explain";
import { KidPanel, KidRec } from "../kid/KidUi";
import { Choice, DiePad } from "./bits";
import { HandAsk } from "./hand";

const TIPS: Record<string, string> = {
  acquire_die: "Acquisition: add any bonus to the D4. Meet or beat the number on the token's back and flip it. Equal counts. The band you occupy does not cost a step.",
  hit_roll: "The hit roll must meet the weapon's number. Most aircraft go Winchester below 4. Attack UAS only Winchester on a 1 or 2. Advantage and disadvantage cancel one-for-one and never touch the damage die.",
  damage_roll: "Exploding damage is a second, plain D4. Missile defense does not change it. You place the pips on that base. A squadron card dies at 2.",
  md: "Declare missile defense before the hit roll. The attacker keeps the lower of two D4s. A ship spends one air salvo. ADA does not.",
  cancel_damage: "Red Horse and Resilient Bases erase the cubes after the damage roll. The attack still 'hit'. They also stop an unblockable hypersonic.",
  cyber: "Cyber starts at 1. The steps are 2, then 3, then 4, then 4. Rate 4 wins the campaign immediately.",
  intel: "The die is how many enemy enablers you may see. They always keep one hidden, and they choose which cards to show.",
};

export function Play({ g, send, kid = false, helpNonce = 0 }: { g: Game; send: (ev: Ev) => void; kid?: boolean; helpNonce?: number }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [alloc, setAlloc] = useState<Record<string, number>>({});
  const [tipSeen, setTipSeen] = useState<Record<string, boolean>>(() => {
    try { return JSON.parse(localStorage.getItem("c45-tips") || "{}"); } catch { return {}; }
  });
  useEffect(() => { setDraft(null); setPicked([]); setAlloc({}); }, [g.turn, g.active, g.pending?.op]);

  const recs = recommend(g);
  const tipKey = g.pending?.op || (g.phase === "cyber" ? "cyber" : g.phase.startsWith("intel") ? "intel" : g.pending?.kind === "md" ? "md" : "");
  const tip = g.coach && tipKey && TIPS[tipKey] && !tipSeen[tipKey] ? TIPS[tipKey] : "";

  function dismiss() {
    const next = { ...tipSeen, [tipKey]: true };
    setTipSeen(next);
    localStorage.setItem("c45-tips", JSON.stringify(next));
  }

  function doRec(rec: Recommendation) {
    const a = rec.action;
    if (!a) return;
    if (a.t === "pass") send(acted(g) ? { t: "end_turn" } : { t: "pass" });
    else if (a.t === "respond") send({ t: "respond", id: a.id });
    else if (a.t === "md") send({ t: "md", id: a.id });
    else send(a);
  }

  return (
    <>
      {kid && <KidPanel step={stepKey(g.phase, g.pending?.op ?? null, g.active, draft)} pending={g.pending} game={g} helpNonce={helpNonce} />}
      <HandAsk g={g} send={send} kid={kid} draft={draft} />
      {tip && (
        <div className="tip">
          <strong>First time: </strong>{tip}
          <div><button className="ghost" onClick={dismiss}>Got it</button></div>
        </div>
      )}
      {recs[0] && (
        <section className="coach" aria-label="Coach recommendation">
          <div className="tag">C-45 · after their last move</div>
          <h2>{recs[0].title}</h2>
          <p>{recs[0].why}</p>
          {kid && <KidRec rec={recs[0]} />}
          {recs[0].odds && <p className="odds"><strong>{recs[0].odds}</strong></p>}
          {recs[0].action && g.active === "us" && !g.pending && (
            <button className="primary" onClick={() => doRec(recs[0])}>We'll do this</button>
          )}
          {recs[0].action && g.pending && (recs[0].kind === "response" || recs[0].kind === "md") && (
            <button className="primary" onClick={() => doRec(recs[0])}>{recs[0].title}</button>
          )}
          <div className="stack" style={{ marginTop: 8 }}>
            {recs.slice(1).map((rec) => (
              <button key={rec.id} className="alt" onClick={() => doRec(rec)} disabled={!rec.action || (g.active !== "us" && !g.pending)}>
                <strong>{rec.title}</strong>
                <small>{rec.why}</small>
              </button>
            ))}
          </div>
        </section>
      )}
      {g.pending ? (
        <Pending g={g} send={send} picked={picked} setPicked={setPicked} alloc={alloc} setAlloc={setAlloc} />
      ) : g.active === "us" ? (
        <OurMenu g={g} send={send} draft={draft} setDraft={setDraft} />
      ) : (
        <TheirMenu g={g} send={send} draft={draft} setDraft={setDraft} />
      )}
      <Log g={g} />
    </>
  );
}

function acted(g: Game): boolean {
  const a = g.actions;
  return a.enabler || a.activated || a.moved || a.acquired || a.shot;
}

function Pending({
  g, send, picked, setPicked, alloc, setAlloc,
}: {
  g: Game;
  send: (ev: Ev) => void;
  picked: string[];
  setPicked: (ids: string[]) => void;
  alloc: Record<string, number>;
  setAlloc: (v: Record<string, number>) => void;
}) {
  const p = g.pending!;
  const sum = Object.values(alloc).reduce((s, n) => s + n, 0);
  return (
    <section className="card stack">
      <h2>{p.prompt}</h2>
      <p>{p.detail}</p>
      {(p.kind === "die" || p.kind === "tie") && <DiePad mode={p.mode} onRoll={(n) => send(p.kind === "tie" ? { t: "tie", side: g.tieRolls.US.length <= g.tieRolls.PRC.length ? "US" : "PRC", value: n } : { t: "roll", value: n })} />}
      {p.kind === "md" && p.options?.map((o) => (
        <Choice key={o.id} title={o.label} detail={o.detail} suggest={o.id !== "no"} onClick={() => send({ t: "md", id: o.id === "no" ? null : o.id })} />
      ))}
      {p.kind === "response" && p.options?.map((o) => (
        <Choice key={o.id} title={o.label} detail={o.detail} suggest={o.id !== "no"} onClick={() => send({ t: "respond", id: o.id === "no" ? null : o.id })} />
      ))}
      {(p.kind === "choose" || p.kind === "warn") && (
        <>
          {p.options?.map((o) => {
            const on = picked.includes(o.id);
            const multi = (p.max ?? 1) > 1;
            return (
              <Choice key={o.id} title={o.label} detail={o.detail} on={on} onClick={() => {
                if (!multi || o.id === "no") send({ t: "choose", ids: [o.id] });
                else setPicked(on ? picked.filter((id) => id !== o.id) : [...picked, o.id].slice(0, p.max ?? 1));
              }} />
            );
          })}
          {(p.max ?? 1) > 1 && <button className="primary" onClick={() => send({ t: "choose", ids: picked })}>Confirm {picked.length}</button>}
        </>
      )}
      {p.kind === "allocate" && (
        <>
          {p.options?.filter((o) => (o.max ?? 0) > 0).map((o) => (
            <div key={o.id} className="choice">
              <strong>{o.label}</strong>
              <small>{o.detail} · assigned {alloc[o.id] ?? 0}</small>
              <div className="row">
                <button className="ghost" onClick={() => setAlloc({ ...alloc, [o.id]: Math.max(0, (alloc[o.id] ?? 0) - 1) })}>−</button>
                <button className="ghost" onClick={() => setAlloc({ ...alloc, [o.id]: Math.min(o.max ?? 1, (alloc[o.id] ?? 0) + 1) })}>+</button>
              </div>
            </div>
          ))}
          <button className="primary" disabled={sum !== (p.hits ?? 0)} onClick={() => send({ t: "allocate", picks: Object.entries(alloc).map(([id, n]) => ({ id, n })) })}>
            Place {sum} / {p.hits}
          </button>
        </>
      )}
    </section>
  );
}

function OurMenu({ g, send, draft, setDraft }: { g: Game; send: (ev: Ev) => void; draft: string | null; setDraft: (v: string | null) => void }) {
  const genWhy = canGenerate(g);
  const masWhy = canMas(g);
  const enWhy = canEnabler(g);
  const ours = g.tokens.filter((t) => t.side === g.ourSide && !t.onCard);
  if (draft === "gen") {
    return (
      <section className="card stack">
        <h2>Which squadron did you generate?</h2>
        {g.squadrons.filter((s) => s.side === g.ourSide && s.inPlay && !s.activated && !s.destroyed).map((s) => (
          <Choice key={s.cardId} title={SQUADRON_BY_ID[s.cardId].name} detail={TOKEN_BY_ID[SQUADRON_BY_ID[s.cardId].token].name} onClick={() => {
            const bands = bandChoicesForGenerate(g.ourSide, s.cardId);
            if (!bands) send({ t: "generate", cardId: s.cardId });
            else setDraft(`gen:${s.cardId}`);
          }} />
        ))}
        <button className="ghost" onClick={() => setDraft(null)}>Back</button>
      </section>
    );
  }
  if (draft?.startsWith("gen:")) {
    const cardId = Number(draft.slice(4));
    const bands = bandChoicesForGenerate(g.ourSide, cardId) ?? [];
    return (
      <section className="card stack">
        <h2>Where did you place them?</h2>
        {bands.map((loc) => <Choice key={loc} title={locShort(loc, g.ourSide)} onClick={() => send({ t: "generate", cardId, loc })} />)}
        <button className="ghost" onClick={() => setDraft("gen")}>Back</button>
      </section>
    );
  }
  if (draft === "en") {
    const hand = g.hand[g.ourSide].filter((c) => !c.used && !c.sacrificed && ENABLER_BY_ID[c.cardId]?.ownTurn);
    return (
      <section className="card stack">
        <h2>Which enabler did you play?</h2>
        {hand.map((c) => <Choice key={c.cardId} title={ENABLER_BY_ID[c.cardId].name} detail={ENABLER_BY_ID[c.cardId].effect} onClick={() => send({ t: "play_enabler", cardId: c.cardId })} />)}
        {!hand.length && <p>No enablers left to play on your turn. Response cards show up when they trigger.</p>}
        <button className="ghost" onClick={() => setDraft(null)}>Back</button>
      </section>
    );
  }
  if (draft === "move" || draft?.startsWith("move:")) {
    const id = draft.startsWith("move:") ? draft.slice(5) : "";
    const token = ours.find((t) => t.id === id);
    if (!token) {
      return (
        <section className="card stack">
          <h2>Which token did you move?</h2>
          {ours.map((t) => <Choice key={t.id} title={TOKEN_BY_ID[t.type].name} detail={locShort(t.loc, t.side)} disabled={!moveDestinations(g, t).length} onClick={() => setDraft(`move:${t.id}`)} />)}
          <button className="ghost" onClick={() => setDraft(null)}>Back</button>
        </section>
      );
    }
    return (
      <section className="card stack">
        <h2>Where did {TOKEN_BY_ID[token.type].name} go?</h2>
        {moveDestinations(g, token).map((loc: Loc) => <Choice key={loc} title={locShort(loc, token.side)} onClick={() => send({ t: "move", tokenId: token.id, to: loc })} />)}
        <button className="ghost" onClick={() => setDraft("move")}>Back</button>
      </section>
    );
  }
  if (draft === "acq" || draft?.startsWith("acq:")) {
    const id = draft.startsWith("acq:") ? draft.slice(4) : "";
    const token = ours.find((t) => t.id === id);
    if (!token) {
      return (
        <section className="card stack">
          <h2>Who is acquiring?</h2>
          {ours.map((t) => <Choice key={t.id} title={TOKEN_BY_ID[t.type].name} detail={acquireTargets(g, t).length ? `${acquireTargets(g, t).length} in radar` : "nothing in radar"} disabled={!acquireTargets(g, t).length} onClick={() => setDraft(`acq:${t.id}`)} />)}
          <button className="ghost" onClick={() => setDraft(null)}>Back</button>
        </section>
      );
    }
    return (
      <section className="card stack">
        <h2>Which face-down token?</h2>
        {acquireTargets(g, token).map((t) => <Choice key={t.id} title={TOKEN_BY_ID[t.type].name} detail={`${locShort(t.loc)} · needs ${TOKEN_BY_ID[t.type].av}+ before bonus`} onClick={() => send({ t: "acquire", tokenId: token.id, targetId: t.id })} />)}
        <button className="ghost" onClick={() => setDraft("acq")}>Back</button>
      </section>
    );
  }
  if (draft === "shoot" || draft?.startsWith("shoot:")) {
    const id = draft.startsWith("shoot:") ? draft.slice(6) : "";
    const token = ours.find((t) => t.id === id);
    if (!token) {
      return (
        <section className="card stack">
          <h2>Who is shooting?</h2>
          {ours.map((t) => <Choice key={t.id} title={TOKEN_BY_ID[t.type].name} detail={shootTargets(g, t).length ? `${shootTargets(g, t).length} legal targets` : "no shot"} disabled={!shootTargets(g, t).length} onClick={() => setDraft(`shoot:${t.id}`)} />)}
          <button className="ghost" onClick={() => setDraft(null)}>Back</button>
        </section>
      );
    }
    return (
      <section className="card stack">
        <h2>What did {TOKEN_BY_ID[token.type].name} shoot?</h2>
        {shootTargets(g, token).map((opt) => (
          <Choice key={JSON.stringify(opt.target)} title={describeTarget(g, opt.target as Target)} detail={opt.weapon === "air" ? "air-to-air" : "surface"} onClick={() => send({ t: "shoot", tokenId: token.id, target: opt.target })} />
        ))}
        <button className="ghost" onClick={() => setDraft("shoot")}>Back</button>
      </section>
    );
  }
  return (
    <section className="card stack">
      <h2>Your turn — what did you do?</h2>
      <Choice title="Generate a squadron" detail={genWhy ?? "Flip a card and place its tokens face down."} disabled={!!genWhy} onClick={() => setDraft("gen")} />
      <Choice title="Play an enabler" detail={enWhy ?? "One card this turn."} disabled={!!enWhy} onClick={() => setDraft("en")} />
      <Choice title="Move a token" detail={masWhy ?? "One token, up to its move."} disabled={!!masWhy} onClick={() => setDraft("move")} />
      <Choice title="Acquire a target" detail={masWhy ?? "Flip a face-down token if the roll is high enough."} disabled={!!masWhy} onClick={() => setDraft("acq")} />
      <Choice title="Shoot" detail={masWhy ?? "You will see the number you need before the die."} disabled={!!masWhy} onClick={() => setDraft("shoot")} />
      <Choice title="Relaunch Winchester fighters" detail={relaunchable(g).length ? "A 1 breaks every jet on that card." : "No fighters waiting on a live card."} disabled={!relaunchable(g).length || !!genWhy} onClick={() => send({ t: "relaunch", cardId: relaunchable(g)[0]! })} />
      <button className="primary" onClick={() => send(acted(g) ? { t: "end_turn" } : { t: "pass" })}>{acted(g) ? "End the turn" : "Pass"}</button>
    </section>
  );
}

function TheirMenu({ g, send, draft, setDraft }: { g: Game; send: (ev: Ev) => void; draft: string | null; setDraft: (v: string | null) => void }) {
  const them = other(g.ourSide);
  const theirs = g.tokens.filter((t) => t.side === them);
  if (draft === "gen") {
    return (
      <section className="card stack">
        <h2>Which squadron did they generate?</h2>
        <p className="muted">Only cards their posture still allows.</p>
        {plausibleTheirSquadrons(g).map((id) => (
          <Choice key={id} title={SQUADRON_BY_ID[id].name} detail={TOKEN_BY_ID[SQUADRON_BY_ID[id].token].name} onClick={() => {
            if (!bandChoicesForGenerate(them, id)) send({ t: "their_generate", cardId: id });
            else setDraft(`gen:${id}`);
          }} />
        ))}
        <button className="ghost" onClick={() => setDraft(null)}>Back</button>
      </section>
    );
  }
  if (draft?.startsWith("gen:")) {
    const cardId = Number(draft.slice(4));
    return (
      <section className="card stack">
        <h2>Which band?</h2>
        {(bandChoicesForGenerate(them, cardId) ?? []).map((loc) => <Choice key={loc} title={locShort(loc, them)} onClick={() => send({ t: "their_generate", cardId, loc })} />)}
        <button className="ghost" onClick={() => setDraft("gen")}>Back</button>
      </section>
    );
  }
  if (draft === "en") {
    const ids = plausibleTheirEnablers(g).filter((id) => ENABLER_BY_ID[id]?.ownTurn);
    const known = new Set(g.hand[them].map((c) => c.cardId));
    return (
      <section className="card stack">
        <h2>Which enabler did they play?</h2>
        {ids.map((id) => <Choice key={id} title={ENABLER_BY_ID[id].name} detail={`${known.has(id) ? "You have seen this. " : ""}${ENABLER_BY_ID[id].effect}`} suggest={known.has(id)} onClick={() => send({ t: "their_enabler", cardId: id })} />)}
        <button className="ghost" onClick={() => setDraft(null)}>Back</button>
      </section>
    );
  }
  if (draft === "move" || draft?.startsWith("mv:")) {
    const id = draft.startsWith("mv:") ? draft.slice(3) : "";
    const token = theirs.find((t) => t.id === id);
    if (!token) {
      return (
        <section className="card stack">
          <h2>Which of their tokens moved?</h2>
          {theirs.map((t) => <Choice key={t.id} title={`${TOKEN_BY_ID[t.type].name}${t.acquired ? "" : " (face down)"}`} detail={locShort(t.loc)} onClick={() => setDraft(`mv:${t.id}`)} />)}
          <button className="ghost" onClick={() => setDraft(null)}>Back</button>
        </section>
      );
    }
    return (
      <section className="card stack">
        <h2>Where did it go?</h2>
        {moveDestinations(g, token).map((loc) => <Choice key={loc} title={locShort(loc, them)} onClick={() => send({ t: "their_move", tokenId: token.id, to: loc })} />)}
        <button className="ghost" onClick={() => setDraft("move")}>Back</button>
      </section>
    );
  }
  if (draft === "acq") {
    const ours = g.tokens.filter((t) => t.side === g.ourSide);
    return (
      <section className="card stack">
        <h2>Which of your tokens did they flip?</h2>
        {ours.map((t) => <Choice key={t.id} title={TOKEN_BY_ID[t.type].name} detail={t.acquired ? "already face up" : locShort(t.loc)} disabled={t.acquired} onClick={() => send({ t: "their_acquire", targetId: t.id })} />)}
        <button className="ghost" onClick={() => setDraft(null)}>Back</button>
      </section>
    );
  }
  if (draft === "shoot" || draft?.startsWith("sh:")) {
    const id = draft.startsWith("sh:") ? draft.slice(3) : "";
    const token = theirs.find((t) => t.id === id);
    if (!token) {
      return (
        <section className="card stack">
          <h2>Who shot?</h2>
          {theirs.map((t) => <Choice key={t.id} title={TOKEN_BY_ID[t.type].name} detail={locShort(t.loc, them)} onClick={() => setDraft(`sh:${t.id}`)} />)}
          <button className="ghost" onClick={() => setDraft(null)}>Back</button>
        </section>
      );
    }
    return (
      <section className="card stack">
        <h2>What did they shoot?</h2>
        {shootTargets(g, token).map((opt) => (
          <Choice key={JSON.stringify(opt.target)} title={describeTarget(g, opt.target)} detail={opt.weapon === "air" ? "Needs the target face up if it is an aircraft." : "Surface"} onClick={() => send({ t: "their_shoot", tokenId: token.id, target: opt.target })} />
        ))}
        {!shootTargets(g, token).length && <p>Nothing legal from there. If the board disagrees, use Fix board.</p>}
        <button className="ghost" onClick={() => setDraft("shoot")}>Back</button>
      </section>
    );
  }
  return (
    <section className="card stack">
      <h2>Their turn — what did they just do?</h2>
      <Choice title="Generated a squadron" detail="Pick the card they flipped." onClick={() => setDraft("gen")} />
      <Choice title="Played an enabler" detail="Only cards their posture allows." onClick={() => setDraft("en")} />
      <Choice title="Moved a token" onClick={() => setDraft("move")} />
      <Choice title="Acquired one of ours" detail="They flipped a face-down token." onClick={() => setDraft("acq")} />
      <Choice title="Shot" detail="You'll get missile defense and any response card before the damage sticks." onClick={() => setDraft("shoot")} />
      <button className="primary" onClick={() => send(acted(g) ? { t: "their_end" } : { t: "their_pass" })}>{acted(g) ? "They're done" : "They passed"}</button>
    </section>
  );
}

function Log({ g }: { g: Game }) {
  const lines = g.log.slice(-6).reverse();
  if (!lines.length) return null;
  return (
    <section className="card">
      <h2>Log</h2>
      <ul className="log">{lines.map((l) => <li key={l.id}>{l.text}</li>)}</ul>
    </section>
  );
}
