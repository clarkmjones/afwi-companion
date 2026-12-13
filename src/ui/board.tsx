import { SQUADRON_BY_ID, TOKEN_BY_ID } from "../engine/data";
import { locShort } from "../engine/range";
import type { Game, Loc } from "../engine/types";

const COLS: { loc: Loc; side: "us" | "prc" | "mid" }[] = [
  { loc: "prc_standoff", side: "prc" },
  { loc: "prc_airbase", side: "prc" },
  { loc: "E", side: "mid" },
  { loc: "D", side: "mid" },
  { loc: "C", side: "mid" },
  { loc: "B", side: "mid" },
  { loc: "A", side: "mid" },
  { loc: "us_airbase", side: "us" },
  { loc: "us_cl", side: "us" },
  { loc: "us_standoff", side: "us" },
];

export function Board({ g }: { g: Game }) {
  return (
    <div className="board" aria-label="Range bands">
      {COLS.map((col) => {
        const tokens = g.tokens.filter((t) => t.loc === col.loc && !t.onCard);
        const cards = g.squadrons.filter((s) => {
          if (!s.inPlay) return false;
          const home = s.home === "cl" ? "us_cl" : s.side === "US" ? "us_airbase" : "prc_airbase";
          return home === col.loc;
        });
        const hits = (col.loc === "us_airbase" ? g.baseHits.filter((b) => b.victim === "US") : col.loc === "prc_airbase" ? g.baseHits.filter((b) => b.victim === "PRC") : []).reduce((s, b) => s + b.n, 0);
        return (
          <section key={col.loc} className={`col ${col.side}`}>
            <h3>{locShort(col.loc)}</h3>
            {hits > 0 && <div className="cubes" aria-label={`${hits} airbase damage`}>{"■".repeat(hits)}</div>}
            {cards.map((s) => (
              <div key={s.cardId} className="chip">
                <span className="sq">{SQUADRON_BY_ID[s.cardId].aircraft}</span>
                <div>{s.activated ? "face up" : "face down"}{s.damage ? ` · ${s.damage}/2` : ""}{s.destroyed ? " · destroyed" : ""}</div>
              </div>
            ))}
            {tokens.map((t) => (
              <div key={t.id} className={`chip ${t.acquired ? "" : "down"}`}>
                {TOKEN_BY_ID[t.type].name}
                <div>{t.acquired ? "face up" : "face down"}{t.winchester ? " · Winchester" : ""}</div>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
