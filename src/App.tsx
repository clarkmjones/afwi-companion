import { useEffect, useMemo, useState } from "react";
import { PRODUCT, PRODUCT_SHORT } from "./brand";
import { demoStore } from "./demo";
import { enablerAdvice, squadronAdvice } from "./engine/advice";
import { ENABLER_BY_ID, ENABLERS, MISSIONS, POSTURES, SCENARIOS, SQUADRONS, TOKEN_BY_ID, TOKENS } from "./engine/data";
import { debrief } from "./engine/debrief";
import type { Ev } from "./engine/game";
import { enablerPickError, squadronPickError } from "./engine/legal";
import { locShort } from "./engine/range";
import { scoreLines, totalVp } from "./engine/scoring";
import { clearStore, commit, loadStore, newStore, saveStore, undo, type Store } from "./engine/store";
import type { Game, Side } from "./engine/types";
import { other } from "./engine/types";
import { stepKey } from "./kid/explain";
import { KidIntro, KidPanel, KidToggle } from "./kid/KidUi";
import { MODE_KEY, readIntroDone, readKidMode, writeIntroDone, writeKidMode } from "./kid/mode";
import { progressLine } from "./kid/progress";
import { Board } from "./ui/board";
import { Choice, DiePad } from "./ui/bits";
import { HandAsk, HandFields, HandOverlay } from "./ui/hand";
import { Play } from "./ui/play";

const DEMO = new URLSearchParams(location.search).get("demo");

function savedGame(): boolean {
  return !DEMO && !!loadStore();
}

export function App() {
  const [hadSave] = useState(() => savedGame());
  const [store, setStore] = useState<Store>(() => (DEMO ? demoStore(DEMO) : loadStore() ?? newStore()));
  const [sheet, setSheet] = useState<"rules" | "fix" | null>(null);
  const [handOpen, setHandOpen] = useState(false);
  const [helpNonce, setHelpNonce] = useState(0);
  const [kid, setKid] = useState(() => {
    const on = readKidMode(localStorage, savedGame());
    if (localStorage.getItem(MODE_KEY) == null) writeKidMode(localStorage, on);
    return on;
  });
  const [intro, setIntro] = useState(false);
  const g = store.present;

  useEffect(() => {
    if (!DEMO) saveStore(store);
  }, [store]);

  useEffect(() => {
    if (kid && !readIntroDone(localStorage) && (g.phase === "title" || g.phase === "side")) setIntro(true);
  }, [kid, g.phase]);

  function setMode(on: boolean) {
    writeKidMode(localStorage, on);
    setKid(on);
    if (on && !readIntroDone(localStorage)) setIntro(true);
  }

  function finishIntro() {
    writeIntroDone(localStorage);
    setIntro(false);
  }

  function send(ev: Ev) {
    setStore((s) => commit(s, ev));
  }

  const showBoard = g.phase === "play" || g.phase === "ato_break" || g.phase === "game_over";

  return (
    <div className="app">
      <header className="top">
        <div className="brand" title={PRODUCT}>{PRODUCT_SHORT}<small>AFWI APOCALYPSE DESTRUCTION BOT FTALTAD</small></div>
        <div className="stats">
          <span className="pill">ATO {g.ato}</span>
          <span className="pill us">US {totalVp(g, "US")}</span>
          <span className="pill prc">PRC {totalVp(g, "PRC")}</span>
          <span className="pill">Cyber {g.cyber.US}/{g.cyber.PRC}</span>
          {kid && <span className="pill kid-pill">{progressLine(g)}</span>}
        </div>
        <div className="row">
          <button type="button" onClick={() => { clearStore(); setStore(newStore()); }}>New</button>
          <button type="button" onClick={() => setStore((s) => undo(s))}>Undo</button>
          <button type="button" onClick={() => setSheet("rules")}>Rules</button>
          <button type="button" onClick={() => setSheet("fix")}>Fix board</button>
          <button type="button" onClick={() => setHandOpen(true)}>Opponent cards</button>
          {kid && <button type="button" onClick={() => setHelpNonce((n) => n + 1)}>What do I do?</button>}
        </div>
        <div className="kid-bar">
          <KidToggle on={kid} onChange={setMode} />
        </div>
      </header>
      <main className="main">
        {g.error && <div className="error" role="alert">{g.error}</div>}
        {showBoard && <Board g={g} />}
        {kid && g.phase !== "play" && (
          <KidPanel step={stepKey(g.phase, g.pending?.op ?? null, g.active, null)} pending={g.pending} game={g} helpNonce={helpNonce} debrief={g.phase === "game_over"} />
        )}
        {g.phase !== "play" && g.phase !== "their_setup" && <HandAsk g={g} send={send} kid={kid} />}
        {g.phase === "title" || g.phase === "side" ? <Title send={send} saved={hadSave} onReset={() => { clearStore(); setStore(newStore()); }} kid={kid} setMode={setMode} /> : null}
        {g.phase === "scenario" && <Scenario g={g} send={send} />}
        {g.phase === "mission" && <Mission g={g} send={send} />}
        {g.phase === "posture" && <Posture g={g} send={send} />}
        {g.phase === "squadrons" && <Squadrons g={g} send={send} />}
        {g.phase === "enablers" && <Enablers g={g} send={send} />}
        {g.phase === "their_setup" && <TheirSetup g={g} send={send} />}
        {g.phase === "sacrifice" && <Sacrifice g={g} send={send} />}
        {(g.phase === "init_us" || g.phase === "init_them" || g.phase === "cyber" || g.phase === "intel_us" || g.phase === "intel_them") && (
          <section className="card stack">
            <h2>{g.narration}</h2>
            <DiePad onRoll={(n) => send({ t: "roll", value: n })} />
          </section>
        )}
        {(g.phase === "choose_first" || g.phase === "they_chose") && (
          <section className="card stack">
            <h2>{g.narration}</h2>
            <Choice title={g.ourSide === "US" ? "US goes first (us)" : "PRC goes first (us)"} detail="Your side takes the first turn." onClick={() => send({ t: "first", side: g.ourSide })} />
            <Choice title={g.ourSide === "US" ? "PRC goes first" : "US goes first"} detail="They take the first turn." onClick={() => send({ t: "first", side: other(g.ourSide) })} />
          </section>
        )}
        {g.phase === "intel_seen" && <IntelPick g={g} send={send} mode="seen" />}
        {g.phase === "intel_shown" && <IntelPick g={g} send={send} mode="shown" />}
        {g.phase === "play" && <Play g={g} send={send} kid={kid} helpNonce={helpNonce} />}
        {g.phase === "ato_break" && (
          <section className="card stack">
            <h2>ATO {g.ato - 1} is over</h2>
            <p>{g.narration}</p>
            <Score g={g} />
            <button className="primary" onClick={() => send({ t: "ack" })}>Set up ATO {g.ato}</button>
          </section>
        )}
        {g.phase === "game_over" && <End g={g} send={send} onReset={() => { clearStore(); setStore(newStore()); }} />}
      </main>
      {sheet === "rules" && <Rules onClose={() => setSheet(null)} step={g.pending?.op || g.phase} kid={kid} game={g} />}
      {sheet === "fix" && <Fix g={g} send={send} onClose={() => setSheet(null)} kid={kid} />}
      {handOpen && <HandOverlay g={g} send={send} kid={kid} onClose={() => setHandOpen(false)} />}
      {intro && <KidIntro onDone={finishIntro} />}
    </div>
  );
}

function Title({ send, saved, onReset, kid, setMode }: { send: (ev: Ev) => void; saved: boolean; onReset: () => void; kid: boolean; setMode: (on: boolean) => void }) {
  return (
    <section className="hero">
      <h1>
        <span className="kicker">C-45</span>
        <span>AFWI APOCALYPSE</span>
        <span>DESTRUCTION BOT</span>
        <span className="kicker">FTALTAD</span>
      </h1>
      <p className="lede">A coach for one team at the real Air Force Wargame Indo-Pacific table. No accounts. You tap what happened. It tells you the next move, in plain English. The other team can run their own phone — nothing is shared.</p>
      <KidToggle on={kid} onChange={setMode} />
      <div className="side-row">
        <button className="side us" onClick={() => send({ t: "side", side: "US" })}>US<small>We play blue</small></button>
        <button className="side prc" onClick={() => send({ t: "side", side: "PRC" })}>PRC<small>We play red</small></button>
      </div>
      {saved && <button className="ghost" onClick={onReset}>Start over instead of the saved game</button>}
    </section>
  );
}

function Scenario({ send }: { g: Game; send: (ev: Ev) => void }) {
  return (
    <section className="card stack">
      <h2>Which scenario is on the table?</h2>
      <p className="muted">SOS class is the default: 2 ATOs, Attrition, Standard.</p>
      {SCENARIOS.map((s) => (
        <Choice key={s.id} title={s.name} detail={s.blurb} suggest={s.id === "sos"} onClick={() => send({ t: "scenario", id: s.id })} />
      ))}
    </section>
  );
}

function Mission({ g, send }: { g: Game; send: (ev: Ev) => void }) {
  return (
    <section className="card stack">
      <h2>Your mission card</h2>
      {MISSIONS.filter((m) => m.side === g.ourSide).map((m) => (
        <Choice key={m.id} title={m.name} detail={m.scoring} suggest={m.name === "Attrition"} onClick={() => send({ t: "mission", cardId: m.id })} />
      ))}
    </section>
  );
}

function Posture({ g, send }: { g: Game; send: (ev: Ev) => void }) {
  return (
    <section className="card stack">
      <h2>Your posture</h2>
      {POSTURES.filter((p) => p.side === g.ourSide).map((p) => (
        <Choice key={p.id} title={`${p.name} · ${p.squadrons} squadrons / ${p.enablers} enablers`} detail={p.text} suggest={p.name === "Standard"} disabled={g.posturesUsed[g.ourSide].includes(p.id) && !p.repeat} onClick={() => send({ t: "posture", cardId: p.id })} />
      ))}
    </section>
  );
}

function Squadrons({ g, send }: { g: Game; send: (ev: Ev) => void }) {
  const advice = squadronAdvice(g.ourSide);
  const [ids, setIds] = useState<number[]>(advice.ids);
  const [homes, setHomes] = useState<Record<number, "airbase" | "cl">>({});
  const picks = ids.map((cardId) => ({ cardId, home: homes[cardId] ?? "airbase" }));
  const err = squadronPickError(g, g.ourSide, ids);
  return (
    <section className="card stack">
      <h2>Squadrons for this ATO</h2>
      <p>{advice.headline}</p>
      {SQUADRONS.filter((s) => s.side === g.ourSide && !g.squadrons.some((row) => row.cardId === s.id && row.destroyed)).map((s) => {
        const on = ids.includes(s.id);
        return (
          <div key={s.id}>
            <Choice title={s.name} detail={advice.why[s.id] ?? TOKEN_BY_ID[s.token].why} suggest={advice.ids.includes(s.id)} on={on} onClick={() => setIds(on ? ids.filter((id) => id !== s.id) : [...ids, s.id])} />
            {on && g.ourSide === "US" && g.posture.US !== 46 && (
              <div className="row">
                <button className="ghost" onClick={() => setHomes({ ...homes, [s.id]: "airbase" })}>Airbase</button>
                <button className="ghost" onClick={() => setHomes({ ...homes, [s.id]: "cl" })}>Contingency location</button>
              </div>
            )}
          </div>
        );
      })}
      {err && <p className="reason">{err}</p>}
      <button className="primary" disabled={!!err} onClick={() => send({ t: "squadrons", picks })}>Place these face down</button>
    </section>
  );
}

function Enablers({ g, send }: { g: Game; send: (ev: Ev) => void }) {
  const advice = enablerAdvice(g.ourSide);
  const [ids, setIds] = useState<number[]>(advice.ids.filter((id) => !g.spentForever.includes(id)));
  const err = enablerPickError(g, g.ourSide, ids);
  return (
    <section className="card stack">
      <h2>Enablers — keep them hidden</h2>
      <p>{advice.headline}</p>
      {ENABLERS.filter((e) => e.side === g.ourSide && !g.spentForever.includes(e.id)).map((e) => {
        const on = ids.includes(e.id);
        return <Choice key={e.id} title={e.name} detail={advice.why[e.id] ?? e.effect} suggest={advice.ids.includes(e.id)} on={on} onClick={() => setIds(on ? ids.filter((id) => id !== e.id) : [...ids, e.id])} />;
      })}
      {err && <p className="reason">{err}</p>}
      <button className="primary" disabled={!!err} onClick={() => send({ t: "enablers", cardIds: ids })}>These stay in our hand</button>
    </section>
  );
}

function TheirSetup({ g, send }: { g: Game; send: (ev: Ev) => void }) {
  const [sq, setSq] = useState(4);
  const [en, setEn] = useState(g.theirHandCount || 6);
  const [visible, setVisible] = useState<number[]>(g.theirVisible);
  const sos = g.scenario === "sos" || g.scenario === "tournament" || g.scenario === "meeting";
  const [posture, setPosture] = useState<number | null>(null);
  return (
    <section className="card stack">
      <h2>What can you see of their setup?</h2>
      <p>You do not need their secret cards. Count the face-down squadron cards and how many enablers they took.</p>
      <p>Squadron cards</p>
      <div className="row">{[3, 4].map((n) => <button key={n} className={sq === n ? "primary" : "ghost"} onClick={() => setSq(n)}>{n}</button>)}</div>
      <HandFields side={other(g.ourSide)} count={en} visible={visible} onCount={setEn} onVisible={setVisible} kid={false} />
      {!sos && (
        <>
          <p>Their posture, if it is face up</p>
          {POSTURES.filter((p) => p.side === other(g.ourSide)).map((p) => (
            <Choice key={p.id} title={p.name} on={posture === p.id} onClick={() => setPosture(p.id)} />
          ))}
        </>
      )}
      <button className="primary" onClick={() => send({ t: "their_setup", squadrons: sq, enablers: en, posture, visible })}>That's their setup</button>
    </section>
  );
}

function Sacrifice({ g, send }: { g: Game; send: (ev: Ev) => void }) {
  const [ids, setIds] = useState<number[]>([]);
  const [their, setTheir] = useState(0);
  const hand = g.hand[g.ourSide].filter((c) => !c.used);
  return (
    <section className="card stack">
      <h2>Bid for initiative</h2>
      <p>Each sacrificed enabler is +1 on your D4 and returns to the deck for the next ATO. Ask how many they sacrificed. You do not learn which cards.</p>
      {hand.map((c) => {
        const on = ids.includes(c.cardId);
        return <Choice key={c.cardId} title={ENABLER_BY_ID[c.cardId].name} on={on} detail="Sacrifice for +1" onClick={() => setIds(on ? ids.filter((id) => id !== c.cardId) : [...ids, c.cardId])} />;
      })}
      <p>They sacrificed</p>
      <div className="row">{[0, 1, 2, 3].map((n) => <button key={n} className={their === n ? "primary" : "ghost"} onClick={() => setTheir(n)}>{n}</button>)}</div>
      <button className="primary" onClick={() => send({ t: "sacrifice", cardIds: ids, theirCount: their })}>Roll initiative</button>
    </section>
  );
}

function IntelPick({ g, send, mode }: { g: Game; send: (ev: Ev) => void; mode: "seen" | "shown" }) {
  const [ids, setIds] = useState<number[]>([]);
  const max = mode === "seen" ? g.intelNeedSeen : g.intelNeedShown;
  const pool = mode === "seen"
    ? ENABLERS.filter((e) => e.side !== g.ourSide)
    : g.hand[g.ourSide].filter((c) => !c.sacrificed).map((c) => ENABLER_BY_ID[c.cardId]);
  return (
    <section className="card stack">
      <h2>{g.narration}</h2>
      <p>Pick up to {max}. At least one card stays hidden.</p>
      {pool.map((e) => {
        const on = ids.includes(e.id);
        return <Choice key={e.id} title={e.name} on={on} onClick={() => setIds(on ? ids.filter((id) => id !== e.id) : ids.length >= max ? ids : [...ids, e.id])} />;
      })}
      <button className="primary" onClick={() => send(mode === "seen" ? { t: "seen", cardIds: ids } : { t: "shown", cardIds: ids })}>That's what was shown</button>
    </section>
  );
}

function Score({ g }: { g: Game }) {
  return (
    <div className="sheet">
      <table>
        <thead><tr><th>Line</th><th className="num">Tally</th><th className="num">VP</th></tr></thead>
        <tbody>
          {(["US", "PRC"] as Side[]).flatMap((side) => [
            <tr key={side}><th colSpan={3}>{side}{g.mission[side] ? "" : " (shown as Attrition until they reveal the card)"}</th></tr>,
            ...scoreLines(g, side).map((line) => (
              <tr key={side + line.label}><td>{line.label}</td><td className="num">{line.tally} × {line.each}</td><td className="num">{line.vp}</td></tr>
            )),
            <tr key={side + "tot"}><td><strong>{side} total</strong></td><td /><td className="num"><strong>{totalVp(g, side)}</strong></td></tr>,
          ])}
        </tbody>
      </table>
    </div>
  );
}

function End({ g, send, onReset }: { g: Game; send: (ev: Ev) => void; onReset: () => void }) {
  const brief = useMemo(() => debrief(g), [g]);
  const winner = g.winner;
  return (
    <section className="sheet stack" id="debrief">
      <h2>{winner ? `${winner === g.ourSide ? "Your team" : "The other team"} wins` : "Campaign over"}</h2>
      <p>{g.winReason === "cyber" ? "Outcome: Cyber. Rate 4 ends the campaign." : g.winReason === "tiebreak" ? "Outcome: VP, then the tie-break list." : "Outcome: victory points."} {g.narration}</p>
      <Score g={g} />
      {g.pending?.kind === "tie" && (
        <>
          <p>{g.pending.prompt}</p>
          <DiePad onRoll={(n) => send({ t: "tie", side: g.tieRolls.US.length <= g.tieRolls.PRC.length ? "US" : "PRC", value: n })} />
        </>
      )}
      <h2>Debrief</h2>
      <p><strong>What went well</strong></p>
      <ul>{brief.well.map((t) => <li key={t}>{t}</li>)}</ul>
      <p><strong>What went poorly</strong></p>
      <ul>{brief.poorly.map((t) => <li key={t}>{t}</li>)}</ul>
      <p><strong>Ask the class</strong></p>
      <ul>{brief.questions.map((t) => <li key={t}>{t}</li>)}</ul>
      {g.theirMissionHidden && (
        <>
          <p>What mission did they reveal?</p>
          {MISSIONS.filter((m) => m.side !== g.ourSide).map((m) => <Choice key={m.id} title={m.name} onClick={() => send({ t: "reveal_mission", cardId: m.id })} />)}
        </>
      )}
      <button className="ghost" onClick={onReset}>New game</button>
    </section>
  );
}

const EXPLAIN: Record<string, string> = {
  play: "On your turn: one enabler, and either generate a squadron or move, acquire, and shoot (one of each, any order). Or pass. The ATO ends when both sides pass in a row.",
  acquire_die: "Add the radar bonus to the D4. If that meets the number on the token's back, flip it. Equal is a success. You can shoot it for the rest of the ATO.",
  hit_roll: "Meet the weapon number to hit. Fighters Winchester below 4. Attack UAS only Winchester on 1 or 2, and a hit never Winchesters them. ADA never Winchesters.",
  damage_roll: "The sunburst die is a second D4 for how much damage. Advantage, disadvantage, and missile defense do not apply. Place the pips yourself. Two hits destroy a squadron card.",
  md: "If the shot crosses a missile-defense WEZ, say so before the hit roll. The attacker rolls two D4 and keeps the low one. Ships spend an air salvo.",
  cancel_damage: "Resilient Bases and Red Horse remove every cube from that one attack. Say 'it hit, but no damage.'",
  cyber: "Access values from the board: 0→1 needs 2, 1→2 needs 3, 2→3 needs 4, 3→4 needs 4. Rate 4 wins immediately. Cyber does not reset between ATOs.",
  intel_us: "Roll to see their enablers. Advantage means two dice, keep the high one. They keep at least one card hidden.",
  squadrons: "SOS brings 3 or 4 squadrons. Fighters generate on your first band. Bombers and AEW may use standoff. UAS may use any band. A contingency location rolls a D4 for how many launch.",
};

function Rules({ onClose, step, kid, game }: { onClose: () => void; step: string; kid: boolean; game: Game }) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const tokens = TOKENS.filter((t) => !query || `${t.name} ${t.why}`.toLowerCase().includes(query));
  const cards = [...ENABLERS, ...SQUADRONS.map((s) => ({ id: s.id, name: s.name, effect: TOKEN_BY_ID[s.token].why, side: s.side }))].filter((c) => !query || `${c.name} ${"effect" in c ? c.effect : ""}`.toLowerCase().includes(query));
  return (
    <div className="overlay" role="dialog" aria-label="Rules lookup">
      <div className="sheet stack">
        {kid && <KidPanel step="rules" pending={null} game={game} helpNonce={0} anchor={false} />}
        <h2>Explain this step</h2>
        <p>{EXPLAIN[step] ?? "Tap a token or card. The numbers are the printed ones: range, the die you need, and what Winchester means."}</p>
        <input className="search" placeholder="Search F-22, Badger, cyber…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search tokens and cards" />
        {tokens.slice(0, 8).map((t) => (
          <article key={t.id}>
            <strong>{t.name}</strong>
            <p className="muted">{t.why}</p>
            <p>Move {t.move}. Acquire {t.acqRange ?? "—"}{t.acqBonus ? ` +${t.acqBonus}` : ""}{t.acqRolls > 1 ? ` ×${t.acqRolls}` : ""}, hidden value {t.av}. Air {t.airRange ?? "—"}/{t.airHit ?? "—"}. Surface {t.surfRange ?? "—"}/{t.surfHit ?? "—"}{t.exploding ? " exploding" : ""}. {t.md ? `Missile defense WEZ ${t.wez}.` : ""}</p>
          </article>
        ))}
        {cards.slice(0, 8).map((c) => (
          <article key={c.name + c.id}><strong>{c.name}</strong><p className="muted">{"effect" in c ? c.effect : ""}</p></article>
        ))}
        <button className="primary" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

function Fix({ g, send, onClose, kid }: { g: Game; send: (ev: Ev) => void; onClose: () => void; kid: boolean }) {
  return (
    <div className="overlay" role="dialog" aria-label="Fix the board">
      <div className="sheet stack">
        {kid && <KidPanel step="fix" pending={null} game={g} helpNonce={0} anchor={false} />}
        <h2>Fix the board</h2>
        <p>Corrections do not award victory points. Use the turn buttons if something was actually destroyed.</p>
        {g.tokens.map((t) => (
          <div key={t.id} className="choice">
            <strong>{TOKEN_BY_ID[t.type].name}</strong>
            <small>{locShort(t.loc)} · {t.acquired ? "face up" : "face down"}</small>
            <div className="row">
              <button className="ghost" onClick={() => send({ t: "fix", patch: { tokenAcquired: { id: t.id, acquired: !t.acquired } } })}>{t.acquired ? "Mark face down" : "Mark face up"}</button>
              <button className="ghost" onClick={() => send({ t: "fix", patch: { removeToken: t.id } })}>Remove</button>
            </div>
          </div>
        ))}
        <div className="row">
          <button className="ghost" onClick={() => send({ t: "fix", patch: { cyber: { side: "US", rate: Math.max(0, g.cyber.US - 1) } } })}>US cyber −</button>
          <button className="ghost" onClick={() => send({ t: "fix", patch: { cyber: { side: "US", rate: Math.min(4, g.cyber.US + 1) } } })}>US cyber +</button>
          <button className="ghost" onClick={() => send({ t: "fix", patch: { cyber: { side: "PRC", rate: Math.max(0, g.cyber.PRC - 1) } } })}>PRC cyber −</button>
          <button className="ghost" onClick={() => send({ t: "fix", patch: { cyber: { side: "PRC", rate: Math.min(4, g.cyber.PRC + 1) } } })}>PRC cyber +</button>
        </div>
        <button className="primary" onClick={onClose}>Done</button>
      </div>
    </div>
  );
}
