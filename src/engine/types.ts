export type Side = "US" | "PRC";
export type D4 = 1 | 2 | 3 | 4;
export type RollMode = "normal" | "advantage" | "disadvantage";

/** Graph nodes. A is US band 1 / PRC band 5. E is US band 5 / PRC band 1. */
export type Loc =
  | "us_standoff"
  | "us_airbase"
  | "us_cl"
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "prc_airbase"
  | "prc_standoff";

export type ScenarioId =
  | "sos"
  | "meeting"
  | "tournament"
  | "prolonged"
  | "world"
  | "reserves";

export type TokenId =
  | "F22"
  | "F35A"
  | "F15C"
  | "F15E"
  | "F16C"
  | "B52"
  | "AEW_US"
  | "RECON_US"
  | "ATK_US"
  | "EC130"
  | "ADA_US"
  | "DDG81"
  | "DDG115"
  | "J20"
  | "J16"
  | "J15"
  | "J10"
  | "JH7"
  | "H6"
  | "AEW_PRC"
  | "RECON_PRC"
  | "ATK_PRC"
  | "ADA_LR"
  | "ADA_MR"
  | "DALIAN"
  | "NANNING"
  | "FLOTILLA";

export type ScoreKind = "ship" | "bomber" | "ada" | "aew" | "other";

export type Phase =
  | "title"
  | "side"
  | "scenario"
  | "mission"
  | "posture"
  | "squadrons"
  | "enablers"
  | "their_setup"
  | "sacrifice"
  | "init_us"
  | "init_them"
  | "choose_first"
  | "they_chose"
  | "cyber"
  | "intel_us"
  | "intel_them"
  | "intel_seen"
  | "intel_shown"
  | "play"
  | "ato_break"
  | "game_over";

export type Target =
  | { kind: "token"; id: string }
  | { kind: "squadron"; cardId: number }
  | { kind: "base"; side: Side; loc: "us_airbase" | "us_cl" | "prc_airbase" }
  | { kind: "infantry"; side: Side };

export type Token = {
  id: string;
  type: TokenId;
  side: Side;
  loc: Loc;
  /** Face up. Face-down tokens are known by type once their squadron generates, but cannot be shot. */
  acquired: boolean;
  fromEnabler: boolean;
  squadronCardId: number | null;
  /** Sitting on its squadron card (not generated, returned, or failed the CL roll). */
  onCard: boolean;
  /** True once a Winchester return put this aircraft on its card. */
  rtb: boolean;
  /** Failed to generate from the contingency location; stays on the card. */
  suppressed: boolean;
  airSpent: boolean;
  surfSpent: boolean;
  airSalvosUsed: number;
  surfSalvosUsed: number;
  /** Fully Winchester and must RTB at the start of the owner's turn. */
  winchester: boolean;
};

export type Squadron = {
  cardId: number;
  side: Side;
  home: "airbase" | "cl";
  inPlay: boolean;
  activated: boolean;
  damage: number;
  destroyed: boolean;
  /** Aircraft that failed CL generation or are otherwise stuck on the card are tokens, not a count. */
  fieldedAto: number;
};

export type HandCard = {
  cardId: number;
  used: boolean;
  sacrificed: boolean;
  revealed: boolean;
};

export type Grave = {
  id: string;
  type: TokenId;
  side: Side;
  ato: number;
  onGround: boolean;
  reason: string;
  squadronCardId: number | null;
};

export type KillRecord = {
  ato: number;
  victim: Side;
  kind: ScoreKind | "squadron";
  onGround: boolean;
  air: boolean;
  label: string;
};

export type OpponentBeat = {
  kind: "generate" | "enabler" | "move" | "acquire" | "shoot" | "pass" | "other";
  text: string;
  cardId?: number;
  tokenType?: TokenId;
  tokenId?: string;
  loc?: Loc;
  hit?: boolean;
};

export type Effect =
  | { id: "us_a2a_adv" }
  | { id: "prc_acquire_dis" }
  | { id: "prc_attack_dis" }
  | { id: "us_attack_adv" }
  | { id: "prc_base_dis" }
  | { id: "us_attack_dis" }
  | { id: "h6_adv" }
  | { id: "elite" }
  | { id: "sma_a2a" }
  | { id: "fcc"; cardId: number }
  | { id: "munitions"; cardId: number }
  | { id: "infantry"; side: Side; loc: Loc; damage: number }
  | { id: "auto_surface" };

export type LogLine = { id: number; ato: number; turn: number; text: string };

export type Opt = { id: string; label: string; detail?: string; max?: number };

export type Pending = {
  kind: "die" | "md" | "response" | "choose" | "allocate" | "warn" | "tie";
  prompt: string;
  detail: string;
  mode?: RollMode;
  options?: Opt[];
  min?: number;
  max?: number;
  hits?: number;
  op: string;
  bag: Record<string, string | number | boolean>;
  /** Whose physical die this prompt is asking for. */
  who: "us" | "them";
};

export type Game = {
  phase: Phase;
  scenario: ScenarioId;
  ourSide: Side;
  ato: number;
  atoLimit: number;
  turn: number;
  active: "us" | "them";
  /** Who took the first turn of ATO 1. ATO 2 starts with the other side. */
  ato1First: Side | null;
  firstThisAto: Side | null;
  consecutivePasses: number;
  cyber: Record<Side, number>;
  intel: Record<Side, "normal" | "advantage">;
  mission: Record<Side, number | null>;
  theirMissionHidden: boolean;
  posture: Record<Side, number | null>;
  posturesUsed: Record<Side, number[]>;
  squadrons: Squadron[];
  tokens: Token[];
  graveyard: Grave[];
  kills: KillRecord[];
  baseHits: { ato: number; victim: Side; n: number }[];
  hand: Record<Side, HandCard[]>;
  spentForever: number[];
  theirUnknown: number;
  /** Enabler cards the opponent still holds. Entered by the user, then updated when one leaves the hand. */
  theirHandCount: number;
  /** Enabler card ids the user can currently see in the opponent's hand. */
  theirVisible: number[];
  theirSquadronCount: number;
  played: { cardId: number; side: Side; ato: number; turn: number }[];
  activated: { cardId: number; ato: number; side: Side }[];
  effects: Effect[];
  actions: {
    enabler: boolean;
    activated: boolean;
    moved: boolean;
    acquired: boolean;
    shot: boolean;
  };
  pending: Pending | null;
  lastOpponent: OpponentBeat | null;
  log: LogLine[];
  seq: number;
  error: string | null;
  narration: string;
  winner: Side | "tie" | null;
  winReason: "vp" | "cyber" | "tiebreak" | null;
  /** Snapshot fields for end-of-ATO mission scoring. */
  navalAtEnd: { ato: number; side: Side; n: number }[];
  cyberAtEnd: { ato: number; side: Side; rate: number }[];
  eoHand: { ato: number; side: Side; unactivated: number; unusedTokenEnablers: number; intactSquadrons: number }[];
  ruleOfLaw: { ato: number; turn: number; side: Side; squadrons: number; tokens: number }[];
  enablerTokensThisTurn: number;
  tieRolls: Record<Side, D4[]>;
  coach: boolean;
  /** Initiative sacrifice modifiers for the current bid. */
  sacMod: Record<Side, number>;
  initRoll: Record<Side, number | null>;
  intelRoll: Record<Side, number | null>;
  intelNeedSeen: number;
  intelNeedShown: number;
  cyberRoller: Side | null;
  decisions: string[];
};

export type RecKind =
  | "acquire"
  | "shoot"
  | "move"
  | "generate"
  | "enabler"
  | "pass"
  | "md"
  | "response"
  | "hold"
  | "relaunch";

export type RecAction =
  | { t: "generate"; cardId: number; loc?: Loc }
  | { t: "play_enabler"; cardId: number }
  | { t: "move"; tokenId: string; to: Loc }
  | { t: "acquire"; tokenId: string; targetId: string }
  | { t: "shoot"; tokenId: string; target: Target }
  | { t: "pass" }
  | { t: "respond"; id: string | null }
  | { t: "md"; id: string | null }
  | { t: "relaunch"; cardId: number }
  | null;

export type Recommendation = {
  id: string;
  title: string;
  why: string;
  odds: string | null;
  score: number;
  kind: RecKind;
  action: RecAction;
};

export function other(side: Side): Side {
  return side === "US" ? "PRC" : "US";
}

export function emptyActions(): Game["actions"] {
  return { enabler: false, activated: false, moved: false, acquired: false, shot: false };
}
