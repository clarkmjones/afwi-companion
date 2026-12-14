import { useEffect, useState } from "react";
import type { Game, Pending, Recommendation } from "../engine/types";
import { GLOSSARY } from "./glossary";
import { debriefPlain, explainerFor, explainRecommendation, INTRO_CARDS, livePrompt } from "./explain";
import { MODE_LABEL, TERMS_KEY } from "./mode";
import { progressLine } from "./progress";

export function KidToggle({ on, onChange }: { on: boolean; onChange: (next: boolean) => void }) {
  return (
    <button type="button" className={`kid-toggle ${on ? "on" : ""}`} aria-pressed={on} onClick={() => onChange(!on)}>
      {MODE_LABEL}
    </button>
  );
}

export function KidIntro({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const card = INTRO_CARDS[i] ?? INTRO_CARDS[0];
  const last = i >= INTRO_CARDS.length - 1;
  return (
    <div className="intro-overlay" role="dialog" aria-label={MODE_LABEL}>
      <div className="sheet stack">
        <p className="kid-kicker">{MODE_LABEL}</p>
        <h2>{card.title}</h2>
        <p>{card.body}</p>
        <p className="muted">Card {i + 1} of {INTRO_CARDS.length}</p>
        <div className="row">
          <button type="button" className="ghost" onClick={onDone}>Skip</button>
          {last
            ? <button type="button" className="primary" onClick={onDone}>Start playing</button>
            : <button type="button" className="primary" onClick={() => setI(i + 1)}>Next</button>}
        </div>
      </div>
    </div>
  );
}

function readSeen(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(TERMS_KEY) || "[]") as unknown;
    return Array.isArray(raw) ? raw.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function TermChips({ ids }: { ids: string[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>(readSeen);
  const unique = ids.filter((id, i) => ids.indexOf(id) === i && GLOSSARY[id]);
  if (!unique.length) return null;
  function tap(id: string) {
    setOpen(open === id ? null : id);
    if (!seen.includes(id)) {
      const next = [...seen, id];
      setSeen(next);
      try { localStorage.setItem(TERMS_KEY, JSON.stringify(next)); } catch { /* private mode */ }
    }
  }
  return (
    <div className="term-wrap">
      {unique.map((id) => {
        const g = GLOSSARY[id];
        const fresh = !seen.includes(id);
        return (
          <div key={id}>
            <button type="button" className={`term ${fresh ? "fresh" : ""} ${open === id ? "on" : ""}`} onClick={() => tap(id)}>
              {g.label}{fresh ? " · new" : ""}
            </button>
            {open === id && <p className="term-def">{g.def}</p>}
          </div>
        );
      })}
    </div>
  );
}

export function KidPanel({
  step, pending, game, helpNonce, debrief, anchor = true,
}: {
  step: string;
  pending: Pending | null;
  game: Game;
  helpNonce: number;
  debrief?: boolean;
  anchor?: boolean;
}) {
  const ex = explainerFor(step);
  const end = debrief ? debriefPlain(game) : null;
  const prompt = livePrompt(step, pending);
  useEffect(() => {
    if (!helpNonce) return;
    document.getElementById("kid-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [helpNonce]);
  if (!ex && !end) return null;
  const show = end ?? ex!;
  return (
    <section className="kid" id={anchor ? "kid-panel" : undefined} aria-label={MODE_LABEL}>
      <p className="kid-progress">{progressLine(game)}</p>
      <h2>What's happening now</h2>
      <p>{show.now}</p>
      <h2>What you do right now</h2>
      <p>{show.you}</p>
      <h2>Why this matters</h2>
      <p>{show.why}</p>
      <TermChips ids={show.terms} />
      {prompt && (
        <div className="kid-dice">
          <h2>{prompt.heading}</h2>
          {prompt.lines.map((line) => (
            <p key={line.label}><strong>{line.label}. </strong>{line.text}</p>
          ))}
        </div>
      )}
    </section>
  );
}

export function KidRec({ rec }: { rec: Recommendation }) {
  const plain = explainRecommendation(rec);
  return (
    <div className="kid-rec">
      <h3>What this recommendation means</h3>
      <p>{plain.means}</p>
      <p>{plain.why}</p>
    </div>
  );
}
