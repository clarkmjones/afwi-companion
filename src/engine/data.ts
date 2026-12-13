import type { ScenarioId, ScoreKind, Side, TokenId } from "./types";

export type Spawn = "any" | "front" | "front_or_standoff" | "airbase";
export type WinKind = "standard" | "uas" | "never" | "salvo";

export type TokenDef = {
  id: TokenId;
  side: Side;
  name: string;
  inventory: number;
  move: number;
  acqRange: number | null;
  acqBonus: number;
  acqRolls: number;
  av: number;
  airRange: number | null;
  airHit: number | null;
  surfRange: number | null;
  surfHit: number | null;
  exploding: boolean;
  md: boolean;
  wez: number;
  airSalvos: number | null;
  surfSalvos: number | null;
  win: WinKind;
  score: ScoreKind;
  standoff: boolean;
  canLand: boolean;
  bandsOnly: boolean;
  fifthGen: boolean;
  aircraft: boolean;
  fighter: boolean;
  ship: boolean;
  why: string;
};

export type SquadronDef = {
  id: number;
  side: Side;
  name: string;
  aircraft: string;
  token: TokenId;
  count: number;
  flying: boolean;
};

export type EnablerDef = {
  id: number;
  side: Side;
  name: string;
  klass: string;
  usage: "1U" | "MU";
  response: boolean;
  ownTurn: boolean;
  enduring: boolean;
  plaaf: boolean;
  plarf: boolean;
  plassf: boolean;
  mobility: boolean;
  sof: boolean;
  naval: boolean;
  nonKinetic: boolean;
  generates?: TokenId;
  unblockable?: boolean;
  effect: string;
};

export type PostureDef = {
  id: number;
  side: Side;
  name: string;
  enablers: number;
  squadrons: number;
  repeat: boolean;
  text: string;
  plaafOnly?: boolean;
  flyingOnly?: boolean;
  freeBombers?: number;
  freeAdaSquadrons?: number;
  freePlarf?: number;
  freeAdaToken?: number;
};

export type MissionDef = {
  id: number;
  side: Side;
  name: string;
  text: string;
  scoring: string;
  when: "kills" | "ato" | "turn";
};

const T = (p: TokenDef) => p;

export const TOKENS: TokenDef[] = [
  T({ id: "F22", side: "US", name: "F-22", inventory: 4, move: 2, acqRange: 2, acqBonus: 1, acqRolls: 1, av: 4, airRange: 1, airHit: 2, surfRange: null, surfHit: null, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "standard", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: true, aircraft: true, fighter: true, ship: false, why: "Stealth fighter. Enemies need a 4 to acquire it. Air-to-air only, and it gets +1 when it tries to acquire." }),
  T({ id: "F35A", side: "US", name: "F-35A", inventory: 4, move: 2, acqRange: 2, acqBonus: 0, acqRolls: 1, av: 4, airRange: 1, airHit: 2, surfRange: 1, surfHit: 2, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "standard", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: true, aircraft: true, fighter: true, ship: false, why: "Stealth multi-role. Hard to acquire (4). Can shoot aircraft or the surface. Each weapon Winchesters separately." }),
  T({ id: "F15C", side: "US", name: "F-15C", inventory: 4, move: 2, acqRange: 2, acqBonus: 0, acqRolls: 1, av: 2, airRange: 1, airHit: 2, surfRange: null, surfHit: null, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "standard", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: true, ship: false, why: "Air-to-air fighter. Easy to acquire (2). Goes Winchester unless the attack roll is a 4." }),
  T({ id: "F15E", side: "US", name: "F-15E", inventory: 4, move: 2, acqRange: 2, acqBonus: 0, acqRolls: 1, av: 2, airRange: 1, airHit: 2, surfRange: 1, surfHit: 2, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "standard", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: true, ship: false, why: "Multi-role Strike Eagle. Bombs and missiles are tracked separately, so one Winchester still leaves the other weapon." }),
  T({ id: "F16C", side: "US", name: "F-16C", inventory: 4, move: 2, acqRange: 2, acqBonus: 0, acqRolls: 1, av: 2, airRange: 1, airHit: 3, surfRange: 1, surfHit: 2, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "standard", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: true, ship: false, why: "Multi-role, but air-to-air needs a 3+ instead of 2+. Required in Meeting Engagement." }),
  T({ id: "B52", side: "US", name: "B-52", inventory: 2, move: 1, acqRange: 2, acqBonus: 0, acqRolls: 1, av: 2, airRange: null, airHit: null, surfRange: 6, surfHit: 2, exploding: true, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "standard", score: "bomber", standoff: true, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: false, ship: false, why: "Standoff bomber. Surface range 6 with an exploding damage die reaches the enemy airbase from your standoff. Worth 3 VP if destroyed. Only two exist, one per bomb squadron." }),
  T({ id: "AEW_US", side: "US", name: "E-3 AEW", inventory: 1, move: 1, acqRange: 3, acqBonus: 2, acqRolls: 2, av: 2, airRange: null, airHit: null, surfRange: null, surfHit: null, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "never", score: "aew", standoff: true, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: false, ship: false, why: "Best radar on the US side: range 3, +2, and two acquisition rolls. It never shoots and never goes Winchester. Worth 3 VP." }),
  T({ id: "RECON_US", side: "US", name: "RQ-4 Recon UAS", inventory: 2, move: 1, acqRange: 2, acqBonus: 1, acqRolls: 1, av: 3, airRange: null, airHit: null, surfRange: null, surfHit: null, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "never", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: false, ship: false, why: "Sensor only. +1 to acquire, one roll. The token art has no ×2, so it does not get a second roll. Never goes Winchester." }),
  T({ id: "ATK_US", side: "US", name: "MQ-9 Attack UAS", inventory: 4, move: 1, acqRange: 2, acqBonus: 0, acqRolls: 1, av: 3, airRange: null, airHit: null, surfRange: 1, surfHit: 3, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "uas", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: false, ship: false, why: "Cheap surface shot (needs 3+). The infinity mark means a hit never causes Winchester — only a roll of 1 or 2 does. Can launch on any band." }),
  T({ id: "EC130", side: "US", name: "EC-130 Compass Call", inventory: 1, move: 1, acqRange: null, acqBonus: 0, acqRolls: 0, av: 3, airRange: null, airHit: null, surfRange: null, surfHit: null, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "never", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: false, ship: false, why: "From the Compass Call enabler. PRC attacks made from its band roll at disadvantage. It does not shoot." }),
  T({ id: "ADA_US", side: "US", name: "US ADA", inventory: 2, move: 0, acqRange: 2, acqBonus: 1, acqRolls: 1, av: 2, airRange: 1, airHit: 2, surfRange: null, surfHit: null, exploding: false, md: true, wez: 1, airSalvos: null, surfSalvos: null, win: "never", score: "ada", standoff: false, canLand: false, bandsOnly: false, fifthGen: false, aircraft: false, fighter: false, ship: false, why: "Missile defense with WEZ 1, and it can shoot aircraft at range 1. Unlimited ammo — ADA never goes Winchester. The box has two ADA tokens total." }),
  T({ id: "DDG81", side: "US", name: "DDG 81", inventory: 1, move: 1, acqRange: 2, acqBonus: 1, acqRolls: 1, av: 2, airRange: 3, airHit: 2, surfRange: 3, surfHit: 2, exploding: true, md: true, wez: 3, airSalvos: 4, surfSalvos: 1, win: "salvo", score: "ship", standoff: false, canLand: false, bandsOnly: true, fifthGen: false, aircraft: false, fighter: false, ship: true, why: "Destroyer from Maritime Missile Defense. WEZ 3, four air salvos and one surface salvo. A roll of 4 does not spend a salvo. Worth 3 VP." }),
  T({ id: "DDG115", side: "US", name: "DDG 115", inventory: 1, move: 1, acqRange: 2, acqBonus: 1, acqRolls: 1, av: 2, airRange: 3, airHit: 2, surfRange: 3, surfHit: 2, exploding: true, md: true, wez: 3, airSalvos: 4, surfSalvos: 1, win: "salvo", score: "ship", standoff: false, canLand: false, bandsOnly: true, fifthGen: false, aircraft: false, fighter: false, ship: true, why: "Destroyer from Tomahawk Strike, then the card also strikes the enemy airbase. Same salvos and WEZ as DDG 81." }),
  T({ id: "J20", side: "PRC", name: "J-20B", inventory: 4, move: 2, acqRange: 2, acqBonus: 1, acqRolls: 1, av: 4, airRange: 1, airHit: 2, surfRange: null, surfHit: null, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "standard", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: true, aircraft: true, fighter: true, ship: false, why: "PRC stealth fighter. Needs a 4 to acquire, and it has +1 when it acquires. Air-to-air only." }),
  T({ id: "J16", side: "PRC", name: "J-16", inventory: 4, move: 2, acqRange: 2, acqBonus: 0, acqRolls: 1, av: 2, airRange: 1, airHit: 2, surfRange: 1, surfHit: 2, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "standard", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: true, ship: false, why: "PRC multi-role. Air and surface weapons Winchester separately." }),
  T({ id: "J15", side: "PRC", name: "J-15", inventory: 4, move: 2, acqRange: 2, acqBonus: 0, acqRolls: 1, av: 2, airRange: 1, airHit: 2, surfRange: 1, surfHit: 2, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "standard", score: "other", standoff: false, canLand: false, bandsOnly: true, fifthGen: false, aircraft: true, fighter: true, ship: false, why: "Carrier fighter from the Shandong card. Launches on any band. If it goes Winchester it leaves the board and scores nothing unless it was shot down." }),
  T({ id: "J10", side: "PRC", name: "J-10", inventory: 4, move: 2, acqRange: 2, acqBonus: 0, acqRolls: 1, av: 2, airRange: 1, airHit: 3, surfRange: 1, surfHit: 2, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "standard", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: true, ship: false, why: "Multi-role, air-to-air needs 3+. Required in Meeting Engagement. Both weapons must be used before the jet is fully Winchester." }),
  T({ id: "JH7", side: "PRC", name: "JH-7", inventory: 4, move: 2, acqRange: 2, acqBonus: 0, acqRolls: 1, av: 2, airRange: 1, airHit: 3, surfRange: 1, surfHit: 2, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "standard", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: true, ship: false, why: "Fighter-bomber. Air-to-air needs 3+; bombs need 2+. Weapons Winchester separately." }),
  T({ id: "H6", side: "PRC", name: "H-6K", inventory: 1, move: 1, acqRange: 2, acqBonus: 0, acqRolls: 1, av: 2, airRange: null, airHit: null, surfRange: 6, surfHit: 2, exploding: true, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "standard", score: "bomber", standoff: true, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: false, ship: false, why: "Standoff bomber. Range 6, exploding damage, easy to acquire (2), worth 3 VP. Badger Surge gives its hit roll advantage." }),
  T({ id: "AEW_PRC", side: "PRC", name: "KJ-2000 AEW", inventory: 1, move: 1, acqRange: 3, acqBonus: 2, acqRolls: 2, av: 2, airRange: null, airHit: null, surfRange: null, surfHit: null, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "never", score: "aew", standoff: true, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: false, ship: false, why: "PRC AWACS. Range 3, +2, two acquisition rolls. Never shoots. Worth 3 VP." }),
  T({ id: "RECON_PRC", side: "PRC", name: "PRC Recon UAS", inventory: 2, move: 1, acqRange: 2, acqBonus: 1, acqRolls: 2, av: 3, airRange: null, airHit: null, surfRange: null, surfHit: null, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "never", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: false, ship: false, why: "Sensor UAS with +1 and two acquisition rolls (the PRC token shows ×2). Never goes Winchester." }),
  T({ id: "ATK_PRC", side: "PRC", name: "PRC Attack UAS", inventory: 4, move: 1, acqRange: 2, acqBonus: 0, acqRolls: 1, av: 3, airRange: null, airHit: null, surfRange: 1, surfHit: 3, exploding: false, md: false, wez: 0, airSalvos: null, surfSalvos: null, win: "uas", score: "other", standoff: false, canLand: true, bandsOnly: false, fifthGen: false, aircraft: true, fighter: false, ship: false, why: "Same infinity rule as the MQ-9: a hit does not cause Winchester. Only a 1 or 2 does. Surface 3+." }),
  T({ id: "ADA_LR", side: "PRC", name: "Long-range ADA", inventory: 1, move: 0, acqRange: 2, acqBonus: 1, acqRolls: 1, av: 2, airRange: 3, airHit: 2, surfRange: null, surfHit: null, exploding: false, md: true, wez: 3, airSalvos: null, surfSalvos: null, win: "never", score: "ada", standoff: false, canLand: false, bandsOnly: false, fifthGen: false, aircraft: false, fighter: false, ship: false, why: "Sits on the PRC airbase. Air range 3 and WEZ 3, so it threatens a long slice of the board. Never Winchesters. Worth 3 VP." }),
  T({ id: "ADA_MR", side: "PRC", name: "Mid-range ADA", inventory: 1, move: 0, acqRange: 2, acqBonus: 1, acqRolls: 1, av: 2, airRange: 1, airHit: 2, surfRange: null, surfHit: null, exploding: false, md: true, wez: 1, airSalvos: null, surfSalvos: null, win: "never", score: "ada", standoff: false, canLand: false, bandsOnly: false, fifthGen: false, aircraft: false, fighter: false, ship: false, why: "Shorter umbrella than the long-range regiment: air range 1 and WEZ 1. Unlimited ammo." }),
  T({ id: "DALIAN", side: "PRC", name: "Dalian #105", inventory: 1, move: 1, acqRange: 2, acqBonus: 1, acqRolls: 1, av: 2, airRange: 3, airHit: 2, surfRange: 3, surfHit: 2, exploding: true, md: true, wez: 3, airSalvos: 4, surfSalvos: 1, win: "salvo", score: "ship", standoff: false, canLand: false, bandsOnly: true, fifthGen: false, aircraft: false, fighter: false, ship: true, why: "Guided-missile cruiser. WEZ 3, four air salvos, one exploding surface salvo. Worth 3 VP." }),
  T({ id: "NANNING", side: "PRC", name: "Nanning #162", inventory: 1, move: 1, acqRange: 2, acqBonus: 1, acqRolls: 1, av: 2, airRange: 3, airHit: 2, surfRange: 3, surfHit: 2, exploding: true, md: true, wez: 3, airSalvos: 4, surfSalvos: 1, win: "salvo", score: "ship", standoff: false, canLand: false, bandsOnly: true, fifthGen: false, aircraft: false, fighter: false, ship: true, why: "Destroyer. A classic missile-defense pick against a standoff bomber: the shot passes through its WEZ 3." }),
  T({ id: "FLOTILLA", side: "PRC", name: "Missile boat flotilla", inventory: 1, move: 1, acqRange: 2, acqBonus: 0, acqRolls: 1, av: 3, airRange: null, airHit: null, surfRange: 2, surfHit: 3, exploding: true, md: false, wez: 0, airSalvos: null, surfSalvos: 1, win: "salvo", score: "ship", standoff: false, canLand: false, bandsOnly: true, fifthGen: false, aircraft: false, fighter: false, ship: true, why: "One surface salvo, exploding, needs 3+ to hit. No missile defense. Still a ship, so it is worth 3 VP." }),
];

export const TOKEN_BY_ID: Record<TokenId, TokenDef> = Object.fromEntries(TOKENS.map((t) => [t.id, t])) as Record<TokenId, TokenDef>;

export const SQUADRONS: SquadronDef[] = [
  { id: 1, side: "US", name: "124th Attack Squadron", aircraft: "MQ-9", token: "ATK_US", count: 4, flying: true },
  { id: 2, side: "US", name: "69th Bomb Squadron", aircraft: "B-52H", token: "B52", count: 1, flying: true },
  { id: 3, side: "US", name: "99th Expeditionary Recon Squadron", aircraft: "RQ-4", token: "RECON_US", count: 2, flying: true },
  { id: 4, side: "US", name: "960th Airborne Air Control Squadron", aircraft: "E-3", token: "AEW_US", count: 1, flying: true },
  { id: 5, side: "US", name: "90th Fighter Squadron", aircraft: "F-22", token: "F22", count: 4, flying: true },
  { id: 6, side: "US", name: "44th Fighter Squadron", aircraft: "F-15C", token: "F15C", count: 4, flying: true },
  { id: 7, side: "US", name: "23rd Bomb Squadron", aircraft: "B-52H", token: "B52", count: 1, flying: true },
  { id: 8, side: "US", name: "34th Fighter Squadron", aircraft: "F-35A", token: "F35A", count: 4, flying: true },
  { id: 9, side: "US", name: "391st Fighter Squadron", aircraft: "F-15E", token: "F15E", count: 4, flying: true },
  { id: 10, side: "US", name: "480th Fighter Squadron", aircraft: "F-16C", token: "F16C", count: 4, flying: true },
  { id: 55, side: "PRC", name: "UAS Air Regiment", aircraft: "TB-001", token: "ATK_PRC", count: 4, flying: true },
  { id: 56, side: "PRC", name: "3rd Air Defense Brigade", aircraft: "HQ-9", token: "ADA_MR", count: 1, flying: false },
  { id: 57, side: "PRC", name: "UAS Air Brigade", aircraft: "WZ-10", token: "RECON_PRC", count: 2, flying: true },
  { id: 58, side: "PRC", name: "AEW Regiment", aircraft: "KJ-2000", token: "AEW_PRC", count: 1, flying: true },
  { id: 59, side: "PRC", name: "5th Air Defense Regiment", aircraft: "SA-21", token: "ADA_LR", count: 1, flying: false },
  { id: 60, side: "PRC", name: "124th Air Brigade", aircraft: "J-10", token: "J10", count: 4, flying: true },
  { id: 61, side: "PRC", name: "8th Bomber Division", aircraft: "H-6K", token: "H6", count: 1, flying: true },
  { id: 62, side: "PRC", name: "5th Air Brigade", aircraft: "J-20B", token: "J20", count: 4, flying: true },
  { id: 63, side: "PRC", name: "26th Air Brigade", aircraft: "J-16", token: "J16", count: 4, flying: true },
  { id: 64, side: "PRC", name: "126th Air Brigade", aircraft: "JH-7", token: "JH7", count: 4, flying: true },
];

export const SQUADRON_BY_ID = Object.fromEntries(SQUADRONS.map((s) => [s.id, s])) as Record<number, SquadronDef>;

function E(p: EnablerDef): EnablerDef {
  return p;
}

export const ENABLERS: EnablerDef[] = [
  E({ id: 11, side: "US", name: "AC-130 Gunship Attack", klass: "SOF", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: true, naval: false, nonKinetic: false, effect: "Right after the PRC plays a SOF card, cancel that card." }),
  E({ id: 12, side: "US", name: "Personnel Recovery", klass: "SOF", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: true, sof: true, naval: false, nonKinetic: false, effect: "Right after a US aircraft is lost, put it back on US band 1 face down. It does not count as destroyed." }),
  E({ id: 13, side: "US", name: "Forward Observers", klass: "SOF", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: true, naval: false, nonKinetic: false, effect: "Right after you declare an air-to-surface strike, that strike hits automatically and does not cause Winchester." }),
  E({ id: 14, side: "US", name: "SOF Reconnaissance", klass: "SOF", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: true, naval: false, nonKinetic: true, effect: "Roll 1 D4. Acquire that many PRC tokens. On a 4, your Cyber Rate also goes up by 1." }),
  E({ id: 15, side: "US", name: "SOF Cyber Infiltration", klass: "SOF", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: true, naval: false, nonKinetic: true, effect: "Roll 1 D4. If it meets the cyber access value, your Cyber Rate goes up by 1." }),
  E({ id: 16, side: "US", name: "Aerial Refueling", klass: "Mobility", usage: "MU", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: true, sof: false, naval: false, nonKinetic: false, effect: "Put one extra squadron on the airbase, beyond the posture limit, ready to generate. Once per ATO." }),
  E({ id: 17, side: "US", name: "Quick-Turn Mobility", klass: "Mobility", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: true, sof: false, naval: false, nonKinetic: false, effect: "Right after a US aircraft is lost, put it back on US band 1 face down. It does not count as destroyed." }),
  E({ id: 18, side: "US", name: "Rapid Resupply", klass: "Mobility", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: true, sof: false, naval: false, nonKinetic: false, effect: "Recover a discarded squadron or enabler. You may use the recovered card immediately." }),
  E({ id: 19, side: "US", name: "Improved Munitions", klass: "Mobility", usage: "1U", response: false, ownTurn: true, enduring: true, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "All US air-to-air hit rolls are at advantage for the rest of this ATO. Damage dice are unchanged." }),
  E({ id: 20, side: "US", name: "Flying Crew Chief", klass: "Mobility", usage: "MU", response: false, ownTurn: true, enduring: true, plaaf: false, plarf: false, plassf: false, mobility: true, sof: false, naval: false, nonKinetic: false, effect: "One contingency-location squadron generates every aircraft this ATO. Skip the D4." }),
  E({ id: 21, side: "US", name: "Cyber Reconnaissance", klass: "Cyber", usage: "MU", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Acquire PRC tokens equal to your Cyber Rate. Grounded tokens cannot be taken." }),
  E({ id: 22, side: "US", name: "Cyber Infiltration", klass: "Cyber", usage: "MU", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Roll 1 D4. If it meets the cyber access value, your Cyber Rate goes up by 1." }),
  E({ id: 23, side: "US", name: "Defensive Cyber", klass: "Cyber", usage: "MU", response: true, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Cancel a PRC cyber card, or on your turn degrade the PRC Cyber Rate by 1." }),
  E({ id: 24, side: "US", name: "Offensive Cyber", klass: "Cyber", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Remove PRC tokens equal to your Cyber Rate, or force them to discard that many enablers. They choose which cards. Grounded tokens are immune." }),
  E({ id: 25, side: "US", name: "Cyber Counter-UAS", klass: "Cyber", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Destroy PRC UAS tokens equal to your Cyber Rate. Grounded UAS are immune." }),
  E({ id: 26, side: "US", name: "EW Spoofing", klass: "EW", usage: "1U", response: false, ownTurn: true, enduring: true, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "All PRC acquisition rolls are at disadvantage for the rest of this ATO." }),
  E({ id: 27, side: "US", name: "Defensive EW", klass: "EW", usage: "1U", response: false, ownTurn: true, enduring: true, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "All PRC attack rolls are at disadvantage for the rest of this ATO. Damage dice are unchanged." }),
  E({ id: 28, side: "US", name: "Offensive EW", klass: "EW", usage: "1U", response: false, ownTurn: true, enduring: true, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "All US attack rolls are at advantage for the rest of this ATO. Damage dice are unchanged." }),
  E({ id: 29, side: "US", name: "Air Launched Decoy", klass: "EW", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Right after the PRC rolls a hit or declares missile defense, cancel that hit or that defense." }),
  E({ id: 30, side: "US", name: "EC-130 Compass Call", klass: "EW", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, generates: "EC130", effect: "Place an EC-130 on any band. PRC attacks from that band roll at disadvantage." }),
  E({ id: 31, side: "US", name: "Space Reconnaissance", klass: "Space", usage: "MU", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Roll 1 D4. Acquire that many PRC tokens." }),
  E({ id: 32, side: "US", name: "Counter Space", klass: "Space", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Right after the PRC plays a space card, cancel it." }),
  E({ id: 33, side: "US", name: "Joint Defensive Cyber", klass: "Cyber", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Degrade the PRC Cyber Rate by 2." }),
  E({ id: 34, side: "US", name: "Joint Offensive Cyber", klass: "Cyber", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Remove PRC tokens equal to twice your Cyber Rate. Grounded tokens are immune." }),
  E({ id: 35, side: "US", name: "Space-Based EW", klass: "Space", usage: "1U", response: false, ownTurn: true, enduring: true, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "PRC attacks on a base or squadron card are at disadvantage for the rest of this ATO." }),
  E({ id: 36, side: "US", name: "Land-Based Missile Defense", klass: "Land", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, generates: "ADA_US", effect: "Place one ADA token on the US airbase or the contingency location." }),
  E({ id: 37, side: "US", name: "Maritime Missile Defense", klass: "Maritime", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: true, nonKinetic: false, generates: "DDG81", effect: "Place DDG 81 on any range band." }),
  E({ id: 38, side: "US", name: "Red Horse Squadron", klass: "Land", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: true, sof: false, naval: false, nonKinetic: false, effect: "Right after the PRC attacks your airbase or contingency location, cancel all damage from that attack." }),
  E({ id: 39, side: "US", name: "Resilient Bases", klass: "Land", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: true, sof: false, naval: false, nonKinetic: false, effect: "Right after the PRC attacks your airbase or contingency location, cancel all damage from that attack." }),
  E({ id: 40, side: "US", name: "Infantry Battalion", klass: "Land", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "Place on your airbase or contingency location. SOF cannot attack squadrons there. The card itself has 2 damage boxes and can be targeted." }),
  E({ id: 41, side: "US", name: "HIMARS", klass: "Land", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "Roll 2+ to hit. If it hits, roll 1 D4 and you choose where that damage lands on the PRC airbase." }),
  E({ id: 42, side: "US", name: "Tomahawk Strike", klass: "Maritime", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: true, nonKinetic: false, generates: "DDG115", effect: "Place DDG 115 on any band. Then roll 2+; if it hits, roll 1 D4 damage against the PRC airbase." }),
  E({ id: 43, side: "US", name: "Submarine Strike", klass: "Maritime", usage: "MU", response: true, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: true, nonKinetic: false, effect: "Automatically destroy one PRC surface combatant, or cancel a PRC submarine card." }),
  E({ id: 44, side: "US", name: "Marine Littoral Regiment", klass: "Maritime", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: true, nonKinetic: false, effect: "Automatically destroy one PRC surface combatant." }),
  E({ id: 65, side: "PRC", name: "Anti-Access/Area Denial", klass: "Mobility", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: true, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "Right after the US plays a mobility or maintenance card, cancel that card." }),
  E({ id: 66, side: "PRC", name: "Aerial Refueling", klass: "Air", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: true, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "Put one extra squadron on the airbase, beyond the posture limit, ready to generate." }),
  E({ id: 67, side: "PRC", name: "Reserves", klass: "Air", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: true, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "After a squadron has lost every aircraft token but the card is intact, regenerate it and you may launch." }),
  E({ id: 68, side: "PRC", name: "UAS Proliferation", klass: "Air", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: true, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "After a UAS rolls to acquire, reroll a failure or take one extra acquisition roll." }),
  E({ id: 69, side: "PRC", name: "Elite Pilots", klass: "Air", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: true, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "Your next air-to-air attack rolls at advantage." }),
  E({ id: 70, side: "PRC", name: "Ground-Based Radar", klass: "Air", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: true, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "Roll 1 D4. Acquire that many US tokens." }),
  E({ id: 71, side: "PRC", name: "Badger Surge", klass: "Air", usage: "1U", response: false, ownTurn: true, enduring: true, plaaf: true, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "The H-6K hit roll is at advantage for the rest of this ATO. The damage die is still one plain D4." }),
  E({ id: 72, side: "PRC", name: "Special Mission Aircraft", klass: "Air", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: true, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "Choose: roll 1 D4 and acquire that many US tokens, or your next air-to-air attack is at advantage." }),
  E({ id: 73, side: "PRC", name: "SOF Reconnaissance", klass: "SOF", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: true, plarf: false, plassf: false, mobility: false, sof: true, naval: false, nonKinetic: true, effect: "Roll 1 D4. Acquire that many US tokens." }),
  E({ id: 74, side: "PRC", name: "Munitions Upgrade", klass: "Air", usage: "1U", response: false, ownTurn: true, enduring: true, plaaf: true, plarf: false, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "One fighter squadron may shoot air-to-air at range 4 for the rest of this ATO." }),
  E({ id: 75, side: "PRC", name: "Ballistic Missile Strike", klass: "Missile", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: true, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "Roll 2+ to hit. If it hits, roll 1 D4 damage against the US base. PLARF." }),
  E({ id: 76, side: "PRC", name: "Land Attack Cruise Missile", klass: "Missile", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: true, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "Roll 2+ to hit. If it hits, roll 1 D4 damage against the US base. PLARF." }),
  E({ id: 77, side: "PRC", name: "Maritime Strike Cruise Missile", klass: "Missile", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: true, plassf: false, mobility: false, sof: false, naval: true, nonKinetic: false, unblockable: true, effect: "Unblockable. Immediately destroy one US surface combatant. Missile defense cannot stop it." }),
  E({ id: 78, side: "PRC", name: "Hypersonic Missile", klass: "Missile", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: true, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, unblockable: true, effect: "Unblockable. Roll 1 D4. The US base takes that much damage. Missile defense cannot stop it. Red Horse can still erase the damage after the roll." }),
  E({ id: 79, side: "PRC", name: "Decoy Warheads", klass: "Missile", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: false, plarf: true, plassf: false, mobility: false, sof: false, naval: false, nonKinetic: false, effect: "Right after the US declares missile defense, cancel that attempt. A naval salvo already marked is still spent." }),
  E({ id: 80, side: "PRC", name: "Cyber Infiltration", klass: "Cyber", usage: "MU", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: true, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Roll 1 D4. If it meets the cyber access value, your Cyber Rate goes up by 1." }),
  E({ id: 81, side: "PRC", name: "Offensive Cyber Operations", klass: "Cyber", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: true, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Remove US tokens equal to your Cyber Rate, or force them to discard that many enablers. Grounded tokens are immune." }),
  E({ id: 82, side: "PRC", name: "Defensive Cyber Operations", klass: "Cyber", usage: "MU", response: true, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: true, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Cancel a US cyber card, or on your turn degrade the US Cyber Rate by 1." }),
  E({ id: 83, side: "PRC", name: "Cyber Reconnaissance", klass: "Cyber", usage: "MU", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: true, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Acquire US tokens equal to your Cyber Rate." }),
  E({ id: 84, side: "PRC", name: "Cyber Counter-UAS", klass: "Cyber", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: true, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Destroy US UAS tokens equal to your Cyber Rate. Grounded UAS are immune." }),
  E({ id: 85, side: "PRC", name: "Shandong J-15 Squadron", klass: "Naval air", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: true, nonKinetic: false, generates: "J15", effect: "Place 4 J-15 tokens on any one range band, face down." }),
  E({ id: 86, side: "PRC", name: "Guided Missile Cruiser", klass: "Maritime", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: true, nonKinetic: false, generates: "DALIAN", effect: "Place Dalian #105 on any range band." }),
  E({ id: 87, side: "PRC", name: "Guided Missile Destroyer", klass: "Maritime", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: true, nonKinetic: false, generates: "NANNING", effect: "Place Nanning #162 on any range band." }),
  E({ id: 88, side: "PRC", name: "Missile Boat Flotilla", klass: "Maritime", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: true, nonKinetic: false, generates: "FLOTILLA", effect: "Place the missile boat flotilla on any range band." }),
  E({ id: 89, side: "PRC", name: "Diesel-Submarine Strike", klass: "Maritime", usage: "1U", response: true, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: false, naval: true, nonKinetic: false, effect: "Automatically destroy one US surface combatant, or cancel a US submarine card." }),
  E({ id: 90, side: "PRC", name: "Space-Based EW", klass: "Space", usage: "1U", response: false, ownTurn: true, enduring: true, plaaf: false, plarf: false, plassf: true, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "All US attack rolls, against bases and against tokens, are at disadvantage for the rest of this ATO. Damage dice are unchanged." }),
  E({ id: 91, side: "PRC", name: "Constellation Reconstitution", klass: "Space", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: true, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Return one spent PLASSF card to the deck so it can be taken again next ATO." }),
  E({ id: 92, side: "PRC", name: "Counter Space", klass: "Space", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: false, plarf: false, plassf: true, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Right after the US plays a space card, cancel it." }),
  E({ id: 93, side: "PRC", name: "Anti-Satellite Strike", klass: "Space", usage: "1U", response: true, ownTurn: false, enduring: false, plaaf: false, plarf: false, plassf: true, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Right after the US plays a space card, cancel it." }),
  E({ id: 94, side: "PRC", name: "Space Reconnaissance", klass: "Space", usage: "MU", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: true, mobility: false, sof: false, naval: false, nonKinetic: true, effect: "Roll 1 D4. Acquire that many US tokens." }),
  E({ id: 95, side: "PRC", name: "Sea Dragons Strike", klass: "SOF", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: true, naval: false, nonKinetic: false, unblockable: true, effect: "Unblockable by missile defense. Roll 1 D4 and apply that damage to the US airbase. Infantry still shields squadrons from SOF." }),
  E({ id: 96, side: "PRC", name: "PLANMC Raid", klass: "SOF", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: true, naval: false, nonKinetic: false, unblockable: true, effect: "Unblockable by missile defense. Roll 1 D4 and apply that damage to the US airbase. Infantry still shields squadrons from SOF." }),
  E({ id: 97, side: "PRC", name: "SOF Cyber Infiltration", klass: "SOF", usage: "MU", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: true, naval: false, nonKinetic: true, effect: "Roll 1 D4. If it meets the cyber access value, your Cyber Rate goes up by 1." }),
  E({ id: 98, side: "PRC", name: "SOF Reconnaissance", klass: "SOF", usage: "1U", response: false, ownTurn: true, enduring: false, plaaf: false, plarf: false, plassf: false, mobility: false, sof: true, naval: false, nonKinetic: true, effect: "Roll 1 D4. Acquire that many US tokens. On a 4, your Cyber Rate also goes up by 1." }),
];

export const ENABLER_BY_ID = Object.fromEntries(ENABLERS.map((e) => [e.id, e])) as Record<number, EnablerDef>;

export const POSTURES: PostureDef[] = [
  { id: 45, side: "US", name: "ACE", enablers: 5, squadrons: 3, repeat: false, text: "Strikes against your airbases roll at disadvantage, and contingency locations always generate every aircraft.", freeAdaToken: 0 },
  { id: 46, side: "US", name: "Surge", enablers: 7, squadrons: 6, repeat: false, text: "No contingency location this campaign. More squadrons and enablers." },
  { id: 47, side: "US", name: "Hedgehog", enablers: 6, squadrons: 4, repeat: false, text: "Start with one ADA token on your airbase.", freeAdaToken: 1 },
  { id: 48, side: "US", name: "Standoff", enablers: 6, squadrons: 3, repeat: false, text: "Both B-52 squadrons are free — they do not count against the squadron limit.", freeBombers: 2 },
  { id: 49, side: "US", name: "Standard", enablers: 6, squadrons: 4, repeat: true, text: "The SOS posture. May always be selected, including in a later ATO." },
  { id: 99, side: "PRC", name: "PLAAF", enablers: 5, squadrons: 6, repeat: false, text: "Every enabler must be a PLAAF card.", plaafOnly: true },
  { id: 100, side: "PRC", name: "Joint Operations", enablers: 9, squadrons: 3, repeat: false, text: "Every squadron must be a flying unit. No ADA brigades.", flyingOnly: true },
  { id: 101, side: "PRC", name: "ADA", enablers: 6, squadrons: 4, repeat: false, text: "Both ADA squadron cards are free — they do not count against the squadron limit.", freeAdaSquadrons: 2 },
  { id: 102, side: "PRC", name: "Standoff", enablers: 6, squadrons: 3, repeat: false, text: "The H-6K squadron is free, and one PLARF enabler is free.", freeBombers: 1, freePlarf: 1 },
  { id: 103, side: "PRC", name: "Standard", enablers: 6, squadrons: 4, repeat: true, text: "The SOS posture. May always be selected, including in a later ATO." },
];

export const POSTURE_BY_ID = Object.fromEntries(POSTURES.map((p) => [p.id, p])) as Record<number, PostureDef>;

export const MISSIONS: MissionDef[] = [
  { id: 50, side: "US", name: "Economy of Force", text: "Preserve the force.", scoring: "At the end of each ATO: +2 VP for each squadron you fielded but did not activate, and +2 VP for each token-generating enabler still unused in hand.", when: "ato" },
  { id: 51, side: "US", name: "Attrition", text: "Destroy enemy units.", scoring: "+3 VP for each ship, bomber, ADA, and AEW. +2 VP for each squadron card. +1 VP for every other token, and +1 VP for each hit on the enemy airbase.", when: "kills" },
  { id: 52, side: "US", name: "Interdiction", text: "Degrade enemy support.", scoring: "+4 VP for each bomber, AEW, and squadron card. +3 VP for each ship and ADA. +2 VP for other tokens. Airbase hits are still +1.", when: "kills" },
  { id: 53, side: "US", name: "N-K Dominance", text: "Control the non-kinetic triad.", scoring: "At the end of each ATO: +3 VP times your Cyber Rate, plus +1 VP for each EW, cyber, space, or SOF card you played.", when: "ato" },
  { id: 54, side: "US", name: "Enforce Rule of Law", text: "Demonstrate power.", scoring: "At the end of each of your turns: +2 VP for each squadron you activated, and +1 VP for each token an enabler generated that turn.", when: "turn" },
  { id: 104, side: "PRC", name: "Economy of Force", text: "Preserve the force.", scoring: "At the end of each ATO: +2 VP for each squadron you fielded but did not activate, and +2 VP for each token-generating enabler still unused in hand.", when: "ato" },
  { id: 105, side: "PRC", name: "Attrition", text: "Destroy enemy units.", scoring: "+3 VP for each ship, bomber, ADA, and AEW. +2 VP for each squadron card. +1 VP for every other token, and +1 VP for each hit on the enemy airbase.", when: "kills" },
  { id: 106, side: "PRC", name: "Interdiction", text: "Degrade enemy support.", scoring: "+4 VP for each bomber, AEW, and squadron card. +3 VP for each ship and ADA. +2 VP for other tokens. Airbase hits are still +1.", when: "kills" },
  { id: 107, side: "PRC", name: "Three Dominances", text: "Press the three warfares.", scoring: "At the end of each ATO: +2 VP times your Cyber Rate, +3 VP for each naval unit still on the board, +1 VP for each naval enabler you played and each intact squadron you fielded.", when: "ato" },
  { id: 108, side: "PRC", name: "Counter-Intervention", text: "Show the enemy is beatable.", scoring: "+3 VP for each enemy aircraft destroyed on the ground. +1 VP for each PLARF card you played. Airbase hits are still +1.", when: "kills" },
];

export const MISSION_BY_ID = Object.fromEntries(MISSIONS.map((m) => [m.id, m])) as Record<number, MissionDef>;

export function missionFor(side: Side, name: "Attrition" | "Interdiction" | "Economy of Force"): number {
  const hit = MISSIONS.find((m) => m.side === side && m.name === name);
  if (!hit) throw new Error(name);
  return hit.id;
}

export const STANDARD: Record<Side, number> = { US: 49, PRC: 103 };
export const ATTRITION: Record<Side, number> = { US: 51, PRC: 105 };

export type ScenarioDef = {
  id: ScenarioId;
  name: string;
  blurb: string;
  atos: number;
  /** Only Standard + Attrition, and the SOS 3–4 / up to 6 draft. */
  sosShape: boolean;
  enablers: boolean;
  /** Re-bid initiative after ATO 1. SOS and Tournament do not. */
  rebid: boolean;
  forced: Partial<Record<Side, number>>;
};

export const SCENARIOS: ScenarioDef[] = [
  { id: "sos", name: "SOS class", blurb: "What the class plays. 2 ATOs, Attrition, Standard, 3–4 squadrons, up to 6 enablers. ATO 2 does not re-bid.", atos: 2, sosShape: true, enablers: true, rebid: false, forced: {} },
  { id: "meeting", name: "Meeting Engagement", blurb: "One ATO. Attrition and Standard only. No enablers. The US must bring the F-16 squadron and the PRC must bring the J-10 squadron.", atos: 1, sosShape: true, enablers: false, rebid: false, forced: { US: 10, PRC: 60 } },
  { id: "tournament", name: "Tournament", blurb: "Printed tournament: 2 ATOs, Attrition, Standard. Same ATO 2 rule as SOS — the side that went second now goes first, no new bid, no intel advantage.", atos: 2, sosShape: true, enablers: true, rebid: false, forced: {} },
  { id: "prolonged", name: "Prolonged Combat", blurb: "Five ATOs. Any mission and posture. A posture other than Standard cannot be repeated. You bid again each ATO.", atos: 5, sosShape: false, enablers: true, rebid: true, forced: {} },
  { id: "world", name: "The World Watches", blurb: "Two ATOs. No long-range bombers, no long-range missiles, no SOF. +1 VP per enemy aircraft you destroy, up to +2 extra each ATO.", atos: 2, sosShape: false, enablers: true, rebid: true, forced: {} },
  { id: "reserves", name: "Reserves", blurb: "Two ATOs. No 5th-generation fighters, no bombers, no PRC long-range ADA. +1 VP for each of your fielded squadrons that survives.", atos: 2, sosShape: false, enablers: true, rebid: true, forced: {} },
];

export const SCENARIO_BY_ID = Object.fromEntries(SCENARIOS.map((s) => [s.id, s])) as Record<ScenarioId, ScenarioDef>;

export type SpawnKind = "front" | "front_or_standoff" | "airbase" | "any";

/** Where a squadron's tokens may generate. Ships, J-15s, and the EC-130 are placed by enablers on any band. */
export function spawnKind(id: TokenId): SpawnKind {
  if (id === "B52" || id === "H6" || id === "AEW_US" || id === "AEW_PRC") return "front_or_standoff";
  if (id === "ADA_US" || id === "ADA_LR" || id === "ADA_MR") return "airbase";
  if (
    id === "ATK_US" || id === "ATK_PRC" || id === "RECON_US" || id === "RECON_PRC" ||
    id === "J15" || id === "EC130" || id === "DDG81" || id === "DDG115" ||
    id === "DALIAN" || id === "NANNING" || id === "FLOTILLA"
  ) return "any";
  return "front";
}

export function sideOfCard(id: number): Side {
  if (id >= 1 && id <= 54) return "US";
  return "PRC";
}

/** US mobility/maintenance cards that A2/AD can cancel. */
export const MOBILITY_IDS = new Set([12, 16, 17, 18, 20, 38, 39]);

export function isLongRangeMissile(id: number): boolean {
  return id === 42 || (id >= 75 && id <= 78);
}

export function isSpaceCard(id: number): boolean {
  return ENABLER_BY_ID[id]?.klass === "Space";
}

export function isCyberCard(id: number): boolean {
  return ENABLER_BY_ID[id]?.klass === "Cyber" || id === 15 || id === 97;
}

export function isSofCard(id: number): boolean {
  return ENABLER_BY_ID[id]?.sof === true;
}

export function tokenGenerating(id: number): boolean {
  return Boolean(ENABLER_BY_ID[id]?.generates);
}
