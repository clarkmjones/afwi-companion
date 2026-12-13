import type { Side } from "./types";

export type Advice = { ids: number[]; why: Record<number, string>; headline: string };

const US_SQ: Advice = {
  headline: "SOS sample package: a standoff bomber, stealth, and a cheap UAS shooter.",
  ids: [2, 8, 5, 1],
  why: {
    2: "B-52 from standoff reaches their airbase (range 6, exploding damage). It is worth 3 VP if they kill it, so don't leave it unprotected.",
    8: "F-35s are stealth (need a 4 to acquire) and can shoot aircraft or the surface.",
    5: "F-22s are your best air-to-air fighters and they get +1 when they acquire.",
    1: "Attack UAS can launch on any band. A hit does not Winchester them — only a roll of 1 or 2 does.",
    4: "The E-3 is the best radar you have: +2 and two rolls. It never shoots.",
    9: "F-15E is a multi-role workhorse. Missiles and bombs Winchester separately.",
    6: "F-15C is pure air-to-air, but enemies acquire it on a 2.",
    10: "F-16 air-to-air needs a 3+, which is a worse shot than the other fighters.",
    3: "RQ-4s only look. Useful, but they don't score kills.",
    7: "Second B-52. Only two bombers exist in the box, one per card.",
  },
};

const PRC_SQ: Advice = {
  headline: "SOS sample: long-range ADA, a standoff H-6K, J-16s, and attack UAS.",
  ids: [59, 61, 63, 55],
  why: {
    59: "Long-range ADA covers WEZ 3 and shoots aircraft out to range 3. It never runs out of ammo.",
    61: "H-6K from standoff reaches the US airbase. Pair it with Badger Surge.",
    63: "J-16s can fight air and surface. Weapons Winchester separately.",
    55: "Attack UAS are hard to Winchester and can start on any band.",
    62: "J-20s are stealth. Enemies need a 4 to flip them.",
    58: "KJ-2000 sees farthest: +2 and two acquisition rolls.",
    60: "J-10 air-to-air needs a 3+. Required only in Meeting Engagement.",
    64: "JH-7 bombs well, but air-to-air needs a 3+.",
    56: "Mid-range ADA is a short umbrella (WEZ 1).",
    57: "Recon UAS look twice per acquire step. They don't shoot.",
  },
};

const US_EN: Advice = {
  headline: "Bring a hit-roll advantage, a base save, and a way to flip tokens before you shoot.",
  ids: [19, 27, 39, 34, 36, 22],
  why: {
    19: "Air-to-air hit rolls at advantage all ATO. Damage dice stay a single D4.",
    27: "Their attack rolls are at disadvantage. That is how you blunt an H-6K.",
    39: "Cancels all damage from one base strike, even a hypersonic. Hold it until they hit you.",
    38: "Same job as Resilient Bases. One is enough unless you expect two big raids.",
    34: "Removes tokens equal to twice your Cyber Rate. Strong once cyber is 2+.",
    36: "An ADA token on your base. Missile defense is free — ADA never spends ammo.",
    22: "A repeatable cyber raise. Rate 4 wins the campaign immediately.",
    42: "Drops a destroyer and then strikes their airbase.",
    28: "All of your attack rolls at advantage. Play it the turn before you shoot.",
    21: "Flips enemy tokens equal to your Cyber Rate, ignoring range.",
    16: "One extra squadron beyond the four. Useful if you want both a bomber and four fighter packages.",
    18: "Gets a destroyed card back. A response, so it won't appear on your normal turn.",
  },
};

const PRC_EN: Advice = {
  headline: "Badger Surge plus the H-6K, a ship for missile defense, and one unblockable base strike.",
  ids: [71, 78, 86, 90, 85, 67],
  why: {
    71: "H-6K hit rolls at advantage. Missile defense cancels that advantage. Damage is still one D4.",
    78: "Unblockable damage on their base. Red Horse can still erase it after the roll.",
    86: "Dalian gives you WEZ 3. Put it where their bomber's path crosses.",
    90: "All US attack rolls at disadvantage this ATO. Push them to generate and acquire instead of shooting.",
    85: "Four J-15s on any band. They leave when Winchester and score nothing unless shot down.",
    67: "Rebuilds a squadron that lost every token but still has its card.",
    79: "Cancels their missile defense. A naval salvo they already marked stays spent.",
    95: "SOF damage on the US base. Infantry shields their squadrons from this.",
    80: "Repeatable cyber raise. Rate 4 wins immediately.",
    87: "Nanning is the classic answer to a B-52 in standoff.",
  },
};

export function squadronAdvice(side: Side): Advice {
  return side === "US" ? US_SQ : PRC_SQ;
}

export function enablerAdvice(side: Side): Advice {
  return side === "US" ? US_EN : PRC_EN;
}
