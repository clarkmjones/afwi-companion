import { useEffect, useState } from "react";
import { ENABLERS } from "../engine/data";
import type { Ev } from "../engine/game";
import { shouldAskHand } from "../engine/hand";
import type { Game, Side } from "../engine/types";
import { other } from "../engine/types";
import { explainerFor } from "../kid/explain";

export function HandFields({
  side, count, visible, onCount, onVisible, kid,
}: {
  side: Side;
  count: number;
  visible: number[];
  onCount: (n: number) => void;
  onVisible: (ids: number[]) => void;
  kid: boolean;
}) {
  const cards = ENABLERS.filter((e) => e.side === side);
  const note = kid ? explainerFor("their_hand") : undefined;
  function toggle(id: number) {
    if (visible.includes(id)) onVisible(visible.filter((x) => x !== id));
    else {
      const next = [...visible, id];
      if (next.length > count) onCount(next.length);
      onVisible(next);
    }
  }
  return (
    <div className="stack hand-ask">
      {note && (
        <div className="kid">
          <h2>What's happening now</h2>
          <p>{note.now}</p>
          <h2>What you do right now</h2>
          <p>{note.you}</p>
          <h2>Why this matters</h2>
          <p>{note.why}</p>
        </div>
      )}
      <p><strong>How many cards does your opponent have?</strong></p>
      <div className="row hand-step">
        <button type="button" className="ghost" onClick={() => onCount(Math.max(0, count - 1))} aria-label="Fewer cards">−</button>
        <strong className="hand-count">{count}</strong>
        <button type="button" className="ghost" onClick={() => onCount(Math.min(12, count + 1))} aria-label="More cards">+</button>
      </div>
      <p><strong>Which ones can you see that they have?</strong></p>
      <button type="button" className={visible.length === 0 ? "primary" : "ghost"} onClick={() => onVisible([])}>None visible</button>
      <div className="hand-list">
        {cards.map((card) => {
          const on = visible.includes(card.id);
          return (
            <button key={card.id} type="button" className={`choice ${on ? "on" : ""}`} onClick={() => toggle(card.id)} aria-pressed={on}>
              <strong>{card.name}</strong>
              <small>{card.effect}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function HandEditor({ g, send, kid, saveLabel }: { g: Game; send: (ev: Ev) => void; kid: boolean; saveLabel?: string }) {
  const [count, setCount] = useState(g.theirHandCount);
  const [visible, setVisible] = useState<number[]>(g.theirVisible);
  const stamp = `${g.phase}:${g.turn}:${g.theirHandCount}:${g.theirVisible.join(",")}`;
  useEffect(() => {
    setCount(g.theirHandCount);
    setVisible(g.theirVisible);
  }, [stamp, g.theirHandCount, g.theirVisible]);
  return (
    <section className="card stack">
      <HandFields side={other(g.ourSide)} count={count} visible={visible} onCount={setCount} onVisible={setVisible} kid={kid} />
      <button type="button" className="primary" onClick={() => send({ t: "their_hand", count, visible: visible.slice() })}>{saveLabel ?? "Save their hand"}</button>
    </section>
  );
}

export function HandAsk({ g, send, kid, draft }: { g: Game; send: (ev: Ev) => void; kid: boolean; draft?: string | null }) {
  if (!shouldAskHand(g.phase, g.active, g.pending?.kind ?? null, g.pending?.op ?? null, draft ?? null)) return null;
  return <HandEditor g={g} send={send} kid={kid} />;
}

export function HandOverlay({ g, send, kid, onClose }: { g: Game; send: (ev: Ev) => void; kid: boolean; onClose: () => void }) {
  return (
    <div className="overlay" role="dialog" aria-label="Opponent cards">
      <div className="sheet stack">
        <h2>Opponent cards</h2>
        <HandEditor g={g} send={send} kid={kid} saveLabel="Save their hand" />
        <button type="button" className="ghost" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
