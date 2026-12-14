import { SCENARIO_BY_ID } from "../engine/data";
import type { Game, Phase } from "../engine/types";

export type ProgressSlot = { phases: Phase[] };

/** The steps this ATO will actually show. SOS skips mission, posture, and the ATO 2 bid. */
export function progressSlots(g: Pick<Game, "scenario" | "phase" | "ato" | "atoLimit">): ProgressSlot[] {
  const sc = SCENARIO_BY_ID[g.scenario];
  const ato = g.phase === "ato_break" ? Math.max(1, g.ato - 1) : g.ato;
  const first = ato <= 1;
  const slots: ProgressSlot[] = [];
  if (first) {
    slots.push({ phases: ["title", "side"] });
    slots.push({ phases: ["scenario"] });
    if (!sc.sosShape) {
      slots.push({ phases: ["mission"] });
      slots.push({ phases: ["posture"] });
    }
  } else if (!sc.sosShape) {
    slots.push({ phases: ["posture"] });
  }
  slots.push({ phases: ["squadrons"] });
  if (sc.enablers) slots.push({ phases: ["enablers"] });
  slots.push({ phases: ["their_setup"] });
  if (first || sc.rebid) {
    if (sc.enablers) slots.push({ phases: ["sacrifice"] });
    slots.push({ phases: ["init_us"] });
    slots.push({ phases: ["init_them"] });
    slots.push({ phases: ["choose_first", "they_chose"] });
    slots.push({ phases: ["cyber"] });
  }
  slots.push({ phases: ["intel_us"] });
  slots.push({ phases: ["intel_them"] });
  slots.push({ phases: ["intel_seen"] });
  slots.push({ phases: ["intel_shown"] });
  slots.push({ phases: ["play"] });
  if (ato < g.atoLimit) slots.push({ phases: ["ato_break"] });
  else slots.push({ phases: ["game_over"] });
  return slots;
}

export function progressLine(g: Pick<Game, "scenario" | "phase" | "ato" | "atoLimit">): string {
  const ato = g.phase === "ato_break" ? Math.max(1, g.ato - 1) : g.ato;
  const slots = progressSlots(g);
  let idx = slots.findIndex((s) => s.phases.includes(g.phase));
  if (idx < 0) idx = 0;
  return `ATO ${ato} of ${g.atoLimit} · Phase ${idx + 1} of ${slots.length}`;
}
