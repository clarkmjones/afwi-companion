import { useState } from "react";
import { rollVirtual } from "../engine/dice";
import type { D4, RollMode } from "../engine/types";

export function DiePad({ mode = "normal", onRoll }: { mode?: RollMode; onRoll: (n: D4) => void }) {
  const [note, setNote] = useState("");
  return (
    <div className="stack">
      <div className="dice" role="group" aria-label="D4 result">
        {([1, 2, 3, 4] as D4[]).map((n) => (
          <button key={n} className="die" onClick={() => onRoll(n)} aria-label={`Rolled ${n}`}>{n}</button>
        ))}
      </div>
      <button
        className="ghost"
        onClick={() => {
          const rolled = rollVirtual(mode);
          setNote(rolled.dice.length > 1 ? `Rolled ${rolled.dice.join(" and ")}, keep ${rolled.kept}.` : `Rolled ${rolled.kept}.`);
          onRoll(rolled.kept);
        }}
      >
        Roll for me
      </button>
      {note && <p className="muted">{note} Call that number if the table is using this die.</p>}
    </div>
  );
}

export function Choice({
  title, detail, onClick, suggest, on, disabled,
}: {
  title: string;
  detail?: string;
  onClick: () => void;
  suggest?: boolean;
  on?: boolean;
  disabled?: boolean;
}) {
  return (
    <button className={`choice ${suggest ? "suggest" : ""} ${on ? "on" : ""}`} onClick={onClick} disabled={disabled}>
      <strong>{title}</strong>
      {detail && <small>{detail}</small>}
    </button>
  );
}
