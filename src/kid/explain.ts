import { totalVp } from "../engine/scoring";
import type { Game, Pending, Phase, RecKind, Recommendation } from "../engine/types";
import { other } from "../engine/types";

export type Explainer = {
  now: string;
  you: string;
  why: string;
  terms: string[];
  prompt?: PromptHelp;
};

export type PromptHelp = {
  heading: string;
  lines: { label: string; text: string }[];
};

function x(now: string, you: string, why: string, terms: string[] = [], prompt?: PromptHelp): Explainer {
  return { now, you, why, terms, prompt };
}

function dice(heading: string, roll: string, need: string, ok: string, bad: string): PromptHelp {
  return {
    heading,
    lines: [
      { label: "What to roll", text: roll },
      { label: "The number you need", text: need },
      { label: "If it works", text: ok },
      { label: "If it fails", text: bad },
    ],
  };
}

function choice(heading: string, say: string, tap: string, yes: string, no: string): PromptHelp {
  return {
    heading,
    lines: [
      { label: "What to say", text: say },
      { label: "What you tap", text: tap },
      { label: "If you do it", text: yes },
      { label: "If you don't", text: no },
    ],
  };
}

const HIT = dice(
  "The hit roll",
  "Roll one D4. If the screen says advantage, roll two and tap the higher. If it says disadvantage, roll two and tap the lower.",
  "You need the number on the screen or higher. Equal counts as a hit.",
  "It hits. A normal plane token is destroyed. If the weapon explodes, roll one more plain D4 for damage. That second die is never at advantage or disadvantage.",
  "It misses. Most planes still go Winchester if the attack roll is under 4. Attack drones go Winchester only on a 1 or 2. ADA never does.",
);

const PHASE_EXPLAINERS: Record<Phase, Explainer> = {
  title: x(
    "You are at the real table. This phone coaches only your team. Nothing is sent to the other team.",
    "Pick up your side's cards. Tap US if you are blue. Tap PRC if you are red. If the big kid button is on, you can tap it to turn the extra help off.",
    "The coach has to know which cards are yours. The other team's secrets stay on their side of the table.",
    ["board", "campaign"],
  ),
  side: x(
    "You are choosing which team this phone helps.",
    "Tap US for blue or PRC for red. Say it out loud so your teammates agree.",
    "Every later tip is written for your team only. The other team can use their own phone if they want a coach.",
    ["board"],
  ),
  scenario: x(
    "The table picks which kind of game this is. Class uses the short one.",
    "Tap SOS class unless the instructor said a different campaign. Leave the other buttons alone.",
    "SOS means two ATOs, the Attrition mission, and the Standard posture. That is the whole scoring rule for class.",
    ["campaign", "ato", "mission", "posture"],
  ),
  mission: x(
    "A mission card is how your team scores points. In class this step is skipped because everyone uses Attrition.",
    "If you see this screen, tap the mission that is face up on your board. At SOS, that is Attrition.",
    "Attrition pays the most for ships, bombers, air defense, and radar planes. Fighters are only 1 point.",
    ["mission", "vp"],
  ),
  posture: x(
    "A posture card limits how many squadrons and enablers you may take. Class locks this to Standard.",
    "If you see this screen, tap Standard. Put that card face up on the right side of your board.",
    "Standard is up to 4 squadrons and up to 6 enablers. You can pick Standard again next ATO. The others cannot be repeated.",
    ["posture", "squadron", "enabler"],
  ),
  squadrons: x(
    "You are choosing which units fly this ATO. Gold buttons are a sample package. You can change them.",
    "Pick 3 or 4 squadron cards. Put each card face down on your airbase, tokens on top. US may tap Contingency location for a card that should sit in the side box. Then tap Place these face down.",
    "You cannot launch a plane that you did not bring. Fighters, bombers, and radar planes do different jobs. Two hits later destroy a card.",
    ["squadron", "sortie", "airbase", "contingency", "token"],
  ),
  enablers: x(
    "Enablers are the special cards in your hand. The other team must not see them.",
    "Tap up to 6 cards. Hold them so the other team cannot read them. Then tap These stay in our hand. Also count how many cards they picked, on the tracker below.",
    "One enabler can matter more than another squadron. A hidden response card can cancel a strike. Tanker means the Aerial Refueling card, which adds one extra squadron.",
    ["enabler", "hand", "response-card", "tanker"],
  ),
  their_setup: x(
    "Both teams have drawn cards. You only need what you can see on their side of the board.",
    "Count their face-down squadron cards. Tap how many enabler cards they hold. Tap a card name only if you saw it. If you saw none, tap None visible. Then tap That's their setup.",
    "You do not need their secret names to play. The count still matters, because a hidden card might cancel your next move.",
    ["squadron", "enabler", "hand"],
  ),
  sacrifice: x(
    "You are bidding to go first and to roll cyber. This happens at the start of ATO 1. ATO 2 in class does not bid again.",
    "You may set aside some enablers. Each one is +1 on your D4, and the card comes back next ATO. Ask how many they set aside, not which names. Update their card count. Tap Roll initiative.",
    "The winner chooses who moves first, rolls to raise cyber, and looks at more of the other hand. Giving up a strong card is only worth it if you need that roll.",
    ["initiative", "enabler", "cyber", "d4"],
  ),
  init_us: x(
    "Your team rolls for initiative. The app adds the cards you set aside. You tap the die, not the total.",
    "Roll one D4 where everyone can see it. Tap the face you rolled. Say the number out loud.",
    "A high roll plus your bid can win the first move and the cyber roll. A tie means both teams roll again. The bid stays.",
    ["initiative", "d4"],
  ),
  init_them: x(
    "The other team rolls their initiative die. You record the face, not their total.",
    "Ask what they rolled. Watch the die if you can. Tap that face. The app adds the cards they set aside.",
    "If they win, they choose who goes first and they roll cyber. If you win, the next screen is your choice.",
    ["initiative", "d4"],
  ),
  choose_first: x(
    "You won the bid. You choose which team takes the first turn of this ATO.",
    "Talk with your team. Tap US goes first if you want the first move. Tap the other button if you want them to move first. Say the choice out loud.",
    "Going first lets you launch before they do. Going second means you answer what they just played. You still get the cyber roll and intel advantage either way.",
    ["initiative", "intel", "cyber"],
  ),
  they_chose: x(
    "They won the bid. They choose who moves first.",
    "Ask them who goes first. Tap the button that matches what they say.",
    "They also roll cyber and they get intel advantage. You will see fewer of their cards.",
    ["initiative", "intel"],
  ),
  cyber: x(
    "The bid winner rolls to raise cyber. Both teams start at rate 1. A cube marks the rate on the track.",
    "If it is your roll, roll one D4 and tap it. If it is theirs, ask the number and tap it. Move the cube only if the app says the rate went up.",
    "From 1 you need 3 or better. Later steps need 4. Rate 4 ends the game immediately. Cyber stays for the next ATO.",
    ["cyber", "d4", "campaign"],
  ),
  intel_us: x(
    "Intel tells you how many of their enabler cards you may look at. They keep at least one hidden.",
    "If you have advantage, roll two D4s and tap the higher one. If not, roll one D4 and tap it. Then look at that many of their cards. They choose which ones to show.",
    "Seeing a response card tells you what can cancel your plan. A hidden card can still surprise you.",
    ["intel", "enabler", "advantage", "hand"],
  ),
  intel_them: x(
    "They roll to see some of your enablers. You choose which cards to show. At least one stays hidden.",
    "Watch their die. If they have advantage, tap the higher of their two dice. Otherwise tap the one die. Do not show a card until the next screen.",
    "Show a card you can afford them to know. Hide the one that saves your base or cancels their best trick.",
    ["intel", "enabler", "advantage"],
  ),
  intel_seen: x(
    "You are recording the enabler cards they actually showed you.",
    "Tap each name you saw, up to the number you rolled. If you forget a name, leave it untapped. Then tap That's what was shown. Also mark those cards in the hand tracker.",
    "A card you can name is no longer a surprise. The coach can warn you if that card cancels your next move.",
    ["intel", "enabler", "hand"],
  ),
  intel_shown: x(
    "You choose which of your enablers they are allowed to see.",
    "Say those names out loud and show those cards. Tap the same names. Keep at least one card hidden. Then tap That's what was shown.",
    "They will play around the cards they saw. The hidden card is your surprise.",
    ["intel", "enabler", "hand"],
  ),
  play: x(
    "Turns have started. On a turn you may play one enabler, and either launch a squadron or move, acquire, and shoot. One of each. Any order. Or you pass.",
    "On their turn, watch, then tap what they just did. On your turn, move the real pieces, say the action, then tap the same thing. The gold box is the coach's pick.",
    "The app cannot see the board. It only knows what you tap. Two passes in a row end the ATO.",
    ["generate", "acquire", "engage", "enabler", "pass"],
  ),
  ato_break: x(
    "Both teams passed. This ATO is over. The board gets cleared. Points so far stay. Cyber stays.",
    "Take every token off the bands, the airbases, standoff, and the contingency box. Destroyed squadron cards and single-use enablers stay out. Tap Set up the next ATO. Then pick a new package from what is left.",
    "ATO 2 in class does not bid again and does not roll cyber. The team that went second last time goes first. Partial damage on a squadron card is wiped. A destroyed card is gone.",
    ["ato", "cyber", "token", "squadron"],
  ),
  game_over: x(
    "The campaign is over. You add the victory points, unless cyber rate 4 already ended it.",
    "Read the score out loud. Fill the class score sheet. Read the debrief questions with your team. If their mission was secret, tap the card they reveal. Then you can tap New game.",
    "Most points wins. Ships, bombers, ADA, and AEW are 3 points under Attrition. A squadron card is 2. Other tokens and each airbase box are 1. Cyber rate 4 beats the points.",
    ["vp", "cyber", "campaign", "mission"],
  ),
};

const MENU: Record<string, Explainer> = {
  "menu:us": x(
    "It is your turn. You either launch one squadron, or you move, acquire, and shoot. You may also play one enabler. Or you pass.",
    "Do the action on the table first. Say it. Then tap the same button: Generate, Play an enabler, Move, Acquire, Shoot, or Pass. If you already did something, the last button says End the turn.",
    "Launching and moving cannot happen on the same turn. Doing the strong thing now is better than saving a plane that never flies.",
    ["generate", "acquire", "engage", "enabler", "pass"],
  ),
  "menu:us:gen": x(
    "You are launching a squadron that is still face down on your base.",
    "Flip that squadron card face up. Leave the tokens face down for a moment. Tap the same squadron.",
    "Face-down tokens cannot be shot. You still have to launch before those planes can move.",
    ["generate", "squadron", "sortie"],
  ),
  "menu:us:genloc": x(
    "Those tokens need a spot on the board.",
    "Put the tokens face down on the spot you tapped. Fighters only use your first band, so you will not see this for them. Bombers and AEW may use the first band or standoff. Drones may use any band. Tap that place.",
    "Standoff lets a bomber reach their airbase. A drone on a far band can shoot sooner, and it can also be acquired sooner.",
    ["token", "band", "standoff", "aew"],
  ),
  "menu:us:en": x(
    "You may play one enabler on your turn. Response cards are not in this list. They show up when they trigger.",
    "Read the card out loud, play it, and do what it says with the pieces. Then tap that card name. If they play a lightning-bolt card to cancel it, tap that too.",
    "A cyber card can end the game if it reaches rate 4. A tanker card adds a squadron. Watch their hand first if they might cancel this card.",
    ["enabler", "response-card", "cyber", "tanker", "hand"],
  ),
  "menu:us:move": x(
    "You may move one token this turn, up to the number printed on it.",
    "Slide that token on the board. It cannot cross more bands than its move. Tap which token you moved.",
    "Moving into radar range lets you acquire next, or even on this same turn if you have not acquired yet. You only get one move.",
    ["token", "band"],
  ),
  "menu:us:movedest": x(
    "The token has a new band.",
    "Leave the token on the new spot. Tap that band. Landing on your own airbase grounds the plane for the rest of the ATO. Say the move.",
    "A grounded plane cannot be acquired. It can still be hit by a strike on the base.",
    ["token", "band", "airbase"],
  ),
  "menu:us:acq": x(
    "Acquire means you try to flip one of their face-down tokens.",
    "Point at your radar piece and at their token. Say you are acquiring. Tap who is looking.",
    "You cannot shoot a plane until it is face up. Radar planes and stealth fighters are the tokens worth flipping first.",
    ["acquire", "token", "aew"],
  ),
  "menu:us:acqtarget": x(
    "You picked who is looking. Now pick the face-down token.",
    "Tap the token you pointed at. Then roll when the die buttons appear. Add any bonus printed on your piece. Equal or higher flips them.",
    "Stealth tokens need a 4 before the bonus. Easy tokens need a 2. A flipped bomber or ship is worth 3 points if you kill it.",
    ["acquire", "d4", "vp"],
  ),
  "menu:us:shoot": x(
    "Engage means shoot. One token shoots this turn.",
    "Point at the shooter and say what it shoots, before the die. The enemy plane must be face up. Tap who is shooting.",
    "Say the shot before you roll. Most planes go Winchester if the attack roll is under 4, even when they hit.",
    ["engage", "winchester", "token"],
  ),
  "menu:us:shoottarget": x(
    "Pick the target you already announced at the table.",
    "Tap the token, the base, or the squadron card you are shooting. Then roll the D4 the app asks for. Place damage cubes only after a hit.",
    "A base hit can score a point or kill a squadron card at 2 damage. Their missile defense, if they have it, is declared before your hit roll.",
    ["engage", "missile-defense", "airbase", "d4"],
  ),
  "menu:them": x(
    "It is their turn. You watch and tell the app what they just did. Do not enter your move yet.",
    "Ask 'what did you just play?' if you missed it. Tap Generated, Played an enabler, Moved, Acquired, Shot, or They passed. If they did more than one thing, enter them one at a time, then tap They're done.",
    "The coach answers after their action. A pass from them means your pass would end the ATO.",
    ["generate", "enabler", "acquire", "engage", "pass"],
  ),
  "menu:them:gen": x(
    "They flipped a squadron card and put tokens on the board.",
    "Look at the card name. Tap that squadron. Their tokens should be face down.",
    "A new stealth fighter or a bomber in standoff is the thing to answer on your turn.",
    ["generate", "squadron", "token"],
  ),
  "menu:them:genloc": x(
    "They chose a band for those new tokens.",
    "Look at where the tokens sit. Tap that band. Standoff is the box behind their airbase.",
    "A bomber in standoff can reach your airbase. A fighter should be on their first band.",
    ["band", "standoff", "airbase"],
  ),
  "menu:them:en": x(
    "They played an enabler. You tap the name you heard.",
    "Read the name if they show it. Tap that card. If you did not see the name, ask them to say it. The list is only cards their posture allows.",
    "Some cards last the whole ATO, like a disadvantage on your shots. Knowing the name lets the coach change the plan.",
    ["enabler", "disadvantage", "hand"],
  ),
  "menu:them:move": x(
    "They moved one token. Only one piece may move on a turn.",
    "See which piece moved. Tap it, even if it is still face down.",
    "A move can put a shooter into range. You will tap where it stopped next.",
    ["token", "band"],
  ),
  "menu:them:movedest": x(
    "They put that token on a new band. Leave it where it sits.",
    "Tap the band it sits on now. Say the band name if your team did not see the move.",
    "Range is counted from that band. The band it sits on does not cost a step.",
    ["band", "token"],
  ),
  "menu:them:acq": x(
    "They acquired one of your tokens. It is face up now.",
    "Flip the token they pointed at, if you have not yet. Tap that token.",
    "A face-up plane can be shot for the rest of this ATO. You may want to move it or shoot them first.",
    ["acquire", "token"],
  ),
  "menu:them:shoot": x(
    "They announced a shot. Stop before the damage cubes stick.",
    "Tap who shot. If you have missile defense in range, the app will ask before the hit roll. If you have a response card, it will ask too.",
    "Missile defense only changes the hit roll. Red Horse and Resilient Bases can still erase base damage after the damage die.",
    ["engage", "missile-defense", "response-card"],
  ),
  "menu:them:shoottarget": x(
    "They named what they are shooting. Do not place cubes yet.",
    "Tap what they shot: your token, your airbase, your contingency location, or a squadron card.",
    "You place cubes only if the hit stands. Two cubes destroy a squadron card, and tokens still on that card are lost.",
    ["engage", "airbase", "squadron", "contingency"],
  ),
};

const OPS: Record<string, Explainer> = {
  tie: x(
    "Points are tied, and the printed tie-break list is tied too. Each side rolls dice.",
    "Roll three D4s for the US, then three for the PRC. Tap each face when it is that side's turn. Higher total wins and takes 1 extra point.",
    "This is only the last resort. Most games end on points or on cyber rate 4 before anyone rolls this.",
    ["vp", "d4", "cyber"],
    dice("Tie-break dice", "Each side rolls three D4s. Tap them one at a time.", "There is no target number. The higher total of three dice wins.", "That side wins the campaign and takes 1 extra victory point.", "If the totals match, undo these dice and roll another set of three."),
  ),
  gen_loc: x(
    "The new tokens can launch in more than one place.",
    "Put them face down on the band you choose. Tap that band. Bombers and AEW may use the first band or standoff. Drones may use any band.",
    "Standoff is safer and still reaches their base for a bomber. A closer band shoots sooner and is easier for them to acquire.",
    ["generate", "standoff", "band", "aew"],
  ),
  cl_gen: x(
    "This squadron is in the contingency location. Not every plane gets off the ground.",
    "Roll one D4. Tap that number. Put that many tokens on the band. Leave the rest on the card, face down, for the whole ATO. ACE and Flying Crew Chief skip this roll.",
    "The side box protects the planes from a splash on the airbase. The cost is that a low roll strands some of them.",
    ["contingency", "d4", "squadron", "generate"],
    dice("Contingency launch", "Roll one D4 and tap the face that landed.", "There is no pass or fail. The number is how many planes launch, up to how many the card has.", "That many tokens go on the band, face down. A 1 still launches one.", "Planes that do not launch stay on the card all ATO. They cannot fly, and they can still be lost if the card is destroyed."),
  ),
  acquire_die: x(
    "Someone is trying to flip a face-down token.",
    "Roll the D4. Add the bonus printed on the looking piece. Tap the die face, not the total. The app adds the bonus.",
    "Equal or higher flips the token. Then it can be shot. A miss leaves it face down.",
    ["acquire", "d4", "token"],
    dice("Acquire roll", "Roll one D4, or two if the screen says advantage or disadvantage. Tap the die you keep.", "You need the token's hidden number, minus your bonus. The screen states the face you need. Equal or higher succeeds.", "Flip their token face up. You may shoot it for the rest of this ATO.", "It stays face down. You cannot shoot it. Some sensors get another roll. A failed drone roll may offer UAS Proliferation if they hold that card."),
  ),
  fo_shot: x(
    "You can play Forward Observers on this surface shot.",
    "Say if you are playing the card. Tap Play Forward Observers or Roll it normally.",
    "The card makes the surface strike hit, and the plane does not go Winchester. You spend the card.",
    ["response-card", "engage", "winchester"],
    choice("Forward Observers", "Say whether you play Forward Observers before the roll.", "Tap Play it, or Roll it normally.", "The strike hits and this aircraft does not go Winchester. You still roll damage if the weapon explodes.", "You roll the hit die normally. A low roll can miss and can Winchester the plane."),
  ),
  relaunch: x(
    "Fighters that flew home Winchester can try to launch again from a living squadron card.",
    "Roll one D4. Tap it. On a 2, 3, or 4, put those fighters face down on your first band, rearmed. This uses your launch action.",
    "A 1 breaks every jet on that card and gives them to the other team for points. Do this when you need the fighters more than you fear a 1.",
    ["winchester", "d4", "squadron"],
    dice("Relaunch", "Roll one D4 and tap the face that landed.", "You need a 2 or higher. A 1 fails.", "Put the fighters face down on your first band. They are rearmed.", "A 1 breaks every aircraft token on that card. Give them to the other team for points."),
  ),
  their_cancel: x(
    "You played a card. They might have a response card that cancels it.",
    "Ask if they play a lightning-bolt card. If they name one, tap it. If they do not, tap No response.",
    "A cancel spends both cards and your effect does not happen. If they decline, your card works.",
    ["response-card", "enabler"],
    choice("Their cancel", "Ask: are you playing a response?", "Tap the card they name, or No response.", "Both cards are spent. Your effect does not happen.", "Your card resolves. Do what it says on the table."),
  ),
  cyber_mode: x(
    "This cyber card can remove pieces or force a discard. The other team picks which cards they throw away.",
    "Choose remove tokens or discard. If you remove tokens, tap the airborne pieces. Grounded planes are safe. Tap the choice.",
    "Removing a bomber or a ship is worth more points than making them drop an unknown card. A discard hurts a hand you cannot see.",
    ["cyber", "token", "hand", "enabler"],
  ),
  sma: x(
    "They played Special Mission Aircraft. They pick one of two effects.",
    "Ask which they chose. Tap Roll and acquire, or Next air-to-air at advantage.",
    "Advantage on their next air shot makes a fighter hit more often. The acquire choice flips your tokens without a normal radar roll.",
    ["advantage", "acquire", "enabler"],
  ),
  ada_home: x(
    "Land-Based Missile Defense places one ADA token. The box only has two US ADA tokens.",
    "Put the ADA token face down on the airbase or on the contingency location. Tap that box.",
    "ADA shoots planes at range 1 and has a small missile shield. It never goes Winchester. It is worth 3 points if they destroy it.",
    ["ada", "missile-defense", "airbase", "contingency"],
  ),
  infantry: x(
    "Infantry Battalion sits on your airbase or your contingency location.",
    "Put the card on that box. Tap the same box. It has 2 damage boxes and can be shot.",
    "SOF attacks cannot damage squadron cards in that box. They can still mark the airbase point boxes or shoot the infantry card.",
    ["airbase", "contingency", "squadron"],
  ),
  munitions: x(
    "They played Munitions Upgrade. One fighter squadron shoots air-to-air farther for the rest of this ATO.",
    "Ask which fighter card they chose. Tap that name.",
    "Range 4 air-to-air can hit you from much farther away. Remember which squadron it is.",
    ["squadron", "engage"],
  ),
  reconstitute: x(
    "They played Constellation Reconstitution. One spent PLASSF card can be taken again next ATO.",
    "Ask which spent card comes back. Tap that name.",
    "The card does nothing this ATO. It matters because a strong space or cyber card can return for ATO 2.",
    ["enabler", "ato", "cyber"],
  ),
  spawn_band: x(
    "A card just put a new token on the map. Ships, the EC-130, and the J-15s can use any band.",
    "Place the token or tokens face down on the band you choose. Tap that band.",
    "A ship in a middle band covers more of the board with its shield and its guns. Say the band out loud.",
    ["token", "band", "missile-defense"],
  ),
  flip_tokens: x(
    "A recon or cyber card flips tokens. This is not a fresh radar roll. They just turn face up.",
    "Turn those tokens face up. Tap each one, up to the number on the card. Grounded planes cannot be taken.",
    "A flipped ship, bomber, or radar plane can be shot and is worth 3 points.",
    ["acquire", "token", "cyber", "vp"],
  ),
  kill_tokens: x(
    "A card destroys pieces without a shot roll.",
    "Remove those tokens and give them to the attacker for points. Tap each one you remove. Grounded planes are safe from cyber removal.",
    "Killing a ship, bomber, ADA, or AEW is 3 points under Attrition. A fighter is 1.",
    ["token", "vp", "cyber", "ada"],
  ),
  extra_sq: x(
    "Aerial Refueling, the tanker card, adds one squadron past the posture limit.",
    "Take that extra squadron card. Put it face down on the airbase with its tokens. Tap its name. You can launch it on a later turn.",
    "This is how you get a fifth unit in a Standard game. It still has to generate before it can move.",
    ["tanker", "squadron", "posture", "airbase"],
  ),
  kill_ship: x(
    "A submarine or marine card destroys a ship automatically.",
    "Remove that ship token and give it to the attacker. Tap which ship.",
    "A ship is 3 points. There is no hit roll. Missile defense does not stop this card.",
    ["token", "vp", "missile-defense"],
  ),
  md_base: x(
    "A strike is coming at a base. Missile defense must be said before the hit roll, and only if a shield covers the path.",
    "If it is your base, say Missile defense and tap the ADA or the ship. If it is theirs, ask if they defend, then tap what they used or No defense.",
    "The hit roll becomes disadvantage. The damage die stays one plain D4. A ship spends one air salvo. ADA spends nothing.",
    ["missile-defense", "disadvantage", "ada", "d4"],
    choice("Missile defense", "Say 'missile defense' before anyone rolls to hit, and point at the shield token.", "Tap the ADA or the ship, or tap No defense.", "The attacker rolls two D4s and keeps the low one. A ship spends one air salvo. Damage is still one plain D4 if they hit.", "The hit roll stays normal, or keeps whatever advantage it already had."),
  ),
  base_to_hit: x(
    "A base strike needs a hit roll before damage.",
    "Roll the D4 the screen describes. Tap the face you keep. Advantage or disadvantage is only on this roll.",
    "You need 2 or higher. A hit leads to one plain damage die. A miss does nothing.",
    ["d4", "airbase", "advantage", "disadvantage"],
    dice("Base hit roll", "Roll one D4, or two if the screen says advantage or disadvantage. Tap the die you keep.", "You need 2 or higher.", "It hits. Roll one more plain D4 for how many damage cubes. That die is not modified.", "It misses. Place no cubes."),
  ),
  base_damage_direct: x(
    "Damage on a base is one plain D4. Missile defense does not change this die.",
    "Roll one D4. Tap it. The attacker places that many hits on this base only. They cannot jump to the other box.",
    "A squadron card dies at 2 hits. Each airbase point box is 1 victory point, and there are only three. Red Horse or Resilient Bases can still cancel the cubes.",
    ["d4", "airbase", "squadron", "vp", "response-card"],
    dice("Base damage", "Roll one plain D4. Do not roll two.", "There is no target number. The face is the number of hits.", "Place that many cubes on squadron cards, tokens at that base, or the three point boxes. Two hits destroy a squadron card.", "This die does not fail. A low roll is simply less damage. A response card may still erase all of it."),
  ),
  uas_pro: x(
    "Their drone failed an acquire roll. UAS Proliferation can give them another try.",
    "Ask if they play UAS Proliferation. Tap Play it or No.",
    "The card is a second chance to flip your token. If they do not play it, your token stays face down.",
    ["response-card", "acquire", "token"],
    choice("UAS Proliferation", "Ask if they play UAS Proliferation.", "Tap Play it, or tap No.", "They get another acquisition roll. Your token might flip.", "The failed roll stands. Your token stays face down."),
  ),
  acquire_again: x(
    "This sensor still has another acquisition roll. AEW and some drones look twice.",
    "Point at the next face-down token, or at the same one. Tap it. Tap Stop if you will not look again.",
    "A second look can flip a stealth plane that the first roll missed. You do not get a new move.",
    ["acquire", "aew", "token"],
  ),
  cancel_damage: x(
    "They hit your airbase or contingency location. Red Horse or Resilient Bases can erase the cubes.",
    "Say 'it hit, but no damage' if you play the card. Tap that card, or tap Take the damage. Place no cubes if you cancel.",
    "The attack still counts as a hit, but you place nothing. These cards also stop an unblockable hypersonic. Missile defense could not.",
    ["response-card", "airbase", "contingency", "missile-defense"],
    choice("Cancel the damage", "Say that you play Red Horse or Resilient Bases.", "Tap the card, or Take the damage.", "Place no cubes. The card is spent. The attack still 'hit'.", "Place the cubes. A squadron card dies at 2. Each airbase box is 1 point."),
  ),
  allocate: x(
    "The damage cubes go on this base. You choose where. They cannot jump to the other base.",
    "Put the cubes on squadron cards, on tokens at that base, or on the three point boxes. Tap plus until the numbers match, then tap Place. Two hits destroy a squadron card.",
    "A point box does not kill a unit. A second hit on a squadron card kills it and every token still on it. That is often the bigger swing.",
    ["airbase", "squadron", "vp", "token"],
  ),
  hit_roll: x(
    "The shot needs a hit roll. Say the target again before you roll.",
    "Roll the D4 the screen asks for. Tap the face you keep. If it is their shot, tap the face they rolled.",
    "Meet the weapon number to hit. Most planes go Winchester below 4 even on a hit. Attack drones only Winchester on a 1 or 2. The damage die, if any, is a new plain D4.",
    ["engage", "d4", "winchester", "advantage", "disadvantage"],
    HIT,
  ),
  md_then_shot: x(
    "Someone may declare missile defense before this hit roll.",
    "If you are defending, point at your ADA or ship and say missile defense, then tap it. A ship spends one air salvo. ADA does not. If they are defending, ask, then tap what they used or Don't defend.",
    "Defense only makes the hit roll worse. It does not shrink the damage die. Use it when a bomber or a missile is aimed at something you cannot afford to lose.",
    ["missile-defense", "ada", "disadvantage"],
    choice("Missile defense before the shot", "Say 'missile defense' and point at the token before the hit die.", "Tap that token, or tap Don't defend.", "The attacker keeps the low D4. A ship spends one air salvo. ADA spends nothing.", "The hit roll is unchanged. You keep the salvo."),
  ),
  decoy_hit: x(
    "They rolled a hit. Air Launched Decoy can cancel that hit.",
    "Say if you play the decoy. Tap Play Air Launched Decoy or Let the hit stand.",
    "The hit goes away, so there is no damage. Winchester from the attack roll still happens. You spend the card.",
    ["response-card", "winchester", "engage"],
    choice("Air Launched Decoy", "Say that you play Air Launched Decoy.", "Tap Play it, or Let the hit stand.", "The hit is cancelled. No damage. If their attack roll was under 4, they can still be Winchester.", "The hit stands. Roll damage if the weapon explodes, or remove the token."),
  ),
  damage_roll: x(
    "The shot hit, and this weapon's damage is a second die.",
    "Roll one plain D4. Do not roll two. Tap that face. Advantage, disadvantage, and missile defense do not apply.",
    "On a single token, any hit destroys it. Extra pips do not splash. On a base, the number is how many cubes you place.",
    ["d4", "missile-defense", "token", "airbase"],
    dice("Damage die", "Roll one plain D4. Tap that face. Do not roll a second die for advantage.", "There is no target number. The face is how much damage.", "On a token, the token is destroyed. Extra pips do not splash off it. On a base, place that many cubes.", "This die does not miss. A 1 is still one point of damage."),
  ),
  cyber_card: x(
    "A cyber card is trying to raise the cyber rate.",
    "Roll one D4. Tap the face. Move the cube up only if the app says the roll was high enough.",
    "From rate 1 you need 3. The next steps need 4. Rate 4 wins the campaign right now.",
    ["cyber", "d4", "campaign"],
    dice("Cyber card", "Roll one D4 and tap the face.", "From 1 you need 3. From 2 or 3 you need 4. The screen shows the gap you are crossing.", "Move your cube up one rate. If you reach 4, you win immediately.", "The rate stays. The card is still spent if it was single use. A multi-use card can be tried again later."),
  ),
  acquire_roll: x(
    "This card acquires tokens equal to the die. It is not a radar-range roll.",
    "Roll one D4. Tap it. Flip that many of their airborne tokens face up. You choose which. Grounded planes are immune. A 4 on some SOF cards also raises cyber.",
    "Flipping a ship, bomber, ADA, or AEW sets up a 3-point kill. You still have to shoot them later unless the card itself destroys them.",
    ["acquire", "d4", "token", "cyber"],
    dice("Card acquire", "Roll one D4 and tap the face.", "There is no target number. The face is how many tokens you flip.", "Flip that many face-down airborne tokens. On some cards a 4 also raises cyber by 1.", "A 1 still flips one token if they have one. You do not fail the card. Grounded planes cannot be chosen."),
  ),
};

const EXTRA: Record<string, Explainer> = {
  rules: x(
    "This is the rules lookup. It does not change the board.",
    "Read the note for this step. Search a plane or a card name if you need the printed numbers. Tap Close when you are done.",
    "The numbers are the ones printed on the pieces: how far they move, what they need to roll, and when they go Winchester.",
    ["token", "enabler", "winchester"],
  ),
  fix: x(
    "Fix board corrects a mistake. It does not give anyone points.",
    "If a token is on the wrong side or face, tap the button that matches the table. Use the turn buttons instead if something was really destroyed. Tap Done.",
    "Points only come from real kills. A fix that pretends a kill happened would lie on the score sheet.",
    ["token", "vp", "cyber"],
  ),
  debrief: x(
    "The debrief is the talk after the game. The score sheet is the official result.",
    "Read what went well and what went poorly. Ask the three class questions out loud. Sign the sheet the way the instructor asked.",
    "The point of class is the decision, not only the score. Name the card or the roll that swung it.",
    ["vp", "campaign", "cyber"],
  ),
  their_hand: x(
    "Cards here means enabler cards in their hand, not the squadron cards on the airbase.",
    "Count the cards in their hand. Tap the number. Tap a name only if you saw that card. If you saw none, tap None visible. Then save.",
    "A lightning bolt in the corner is a response card. It can cancel what you just did. If you know they hold one, do a move that card cannot stop. If you only know the number, a hidden card might still surprise you. Look for cyber cards, space cancels, Red Horse, Resilient Bases, and missile-defense cancels.",
    ["hand", "enabler", "response-card", "cyber"],
  ),
};

export const PLAY_MENU_KEYS = Object.keys(MENU);

export const EXPLAINERS: Record<string, Explainer> = {
  ...PHASE_EXPLAINERS,
  ...MENU,
  ...OPS,
  ...EXTRA,
};

export function explainerFor(key: string): Explainer | undefined {
  return EXPLAINERS[key];
}

export function playStepKey(active: "us" | "them", draft: string | null): string {
  if (!draft) return `menu:${active}`;
  if (draft.startsWith("gen:")) return `menu:${active}:genloc`;
  if (draft === "gen") return `menu:${active}:gen`;
  if (draft === "en") return `menu:${active}:en`;
  if (draft.startsWith("move:") || draft.startsWith("mv:")) return `menu:${active}:movedest`;
  if (draft === "move") return `menu:${active}:move`;
  if (draft.startsWith("acq:")) return `menu:${active}:acqtarget`;
  if (draft === "acq") return `menu:${active}:acq`;
  if (draft.startsWith("shoot:") || draft.startsWith("sh:")) return `menu:${active}:shoottarget`;
  if (draft === "shoot") return `menu:${active}:shoot`;
  return `menu:${active}`;
}

export function stepKey(phase: Phase, pendingOp: string | null, active: "us" | "them", draft: string | null): string {
  if (pendingOp) return pendingOp;
  if (phase === "play") return playStepKey(active, draft);
  return phase;
}

export function livePrompt(op: string, pending: Pending | null): PromptHelp | null {
  const base = EXPLAINERS[op]?.prompt ?? null;
  if (!pending || pending.op !== op) return base;
  const threshold = typeof pending.bag.threshold === "number" ? pending.bag.threshold : undefined;
  if ((op === "hit_roll" || op === "base_to_hit") && threshold) {
    const how = pending.mode === "advantage"
      ? "Roll two D4s and tap the higher."
      : pending.mode === "disadvantage"
        ? "Roll two D4s and tap the lower."
        : "Roll one D4 and tap that face.";
    return dice(
      base?.heading ?? "The die",
      how,
      `You need ${threshold} or higher.`,
      base?.lines[2]?.text ?? "It works.",
      base?.lines[3]?.text ?? "It fails.",
    );
  }
  return base;
}

export const REC_PLAIN: Record<RecKind, { means: string; why: string }> = {
  acquire: {
    means: "On the table, point at your radar piece and at their face-down piece. Say you are acquiring. Roll the D4. In the app, tap We'll do this, then tap the die.",
    why: "You cannot shoot a plane until it is face up. Flipping a bomber, ship, or radar plane sets up a 3-point kill.",
  },
  shoot: {
    means: "Point at your shooter and at the target. Say the shot before you roll. Roll the D4. Tap We'll do this, then tap the die you kept.",
    why: "This is how you score. Most planes also go Winchester if the attack roll is under 4, so a shot can cost you the plane.",
  },
  move: {
    means: "Slide that one token up to its printed move. Say the new band. Tap We'll do this.",
    why: "A move can put your radar or your shooter into range. You only get one move this turn.",
  },
  generate: {
    means: "Flip the squadron card face up. Put its tokens face down on the right band. Tap We'll do this.",
    why: "Planes on the card cannot move or shoot. Getting them on the board is the sortie.",
  },
  enabler: {
    means: "Read the card out loud and do what it says. Tap We'll do this. Watch for a lightning-bolt card from them.",
    why: "One card can raise cyber, add a ship, or make their shots worse for the whole ATO.",
  },
  pass: {
    means: "Say pass. Do not move a piece. Tap We'll do this.",
    why: "If they already passed, your pass ends the ATO. Pass when another action would give them a better shot than you get.",
  },
  md: {
    means: "Before they roll to hit, point at your ADA or ship and say missile defense. Tap the button.",
    why: "Their hit roll gets worse. The damage die does not. A ship spends a salvo. ADA does not.",
  },
  response: {
    means: "Hold up the lightning-bolt card and say you play it. Tap that button before the cubes stick.",
    why: "A response card can erase a hit or a whole base strike. Once you take the damage, the card cannot undo it.",
  },
  hold: {
    means: "Do not spend the card or the shot the coach is warning you about. Do the other action on the table, then tap that button.",
    why: "Saving the card matters when their hand can cancel the thing you were about to do.",
  },
  relaunch: {
    means: "Roll one D4 for the fighters that flew home. Tap We'll do this, then tap the die. A 1 breaks them.",
    why: "You get the jets back on a 2, 3, or 4. A 1 gives those tokens to the other team.",
  },
};

export function explainRecommendation(rec: Pick<Recommendation, "kind" | "title" | "why">): { means: string; why: string } {
  const plain = REC_PLAIN[rec.kind];
  return {
    means: `${rec.title}. ${plain.means}`,
    why: `${plain.why} The coach adds: ${rec.why}`,
  };
}

export function debriefPlain(g: Game): Explainer {
  const mine = totalVp(g, g.ourSide);
  const theirs = totalVp(g, other(g.ourSide));
  const reason = g.winReason === "cyber"
    ? "Cyber rate 4 ended it. That beats the point total."
    : g.winReason === "tiebreak"
      ? "The points were tied, so the tie-break list or the dice decided it."
      : "The higher victory-point total wins.";
  return x(
    `Your team has ${mine} points. They have ${theirs}. ${reason}`,
    "Read the lines on the score sheet out loud. Count ships, bombers, ADA, and AEW as 3. Count a squadron card as 2. Count other tokens and each airbase box as 1. Then answer the debrief questions with your team.",
    "Name one card or one roll that changed the score. That is the lesson the instructor wants, not only who won.",
    ["vp", "cyber", "squadron", "ada"],
  );
}

export const INTRO_CARDS: { title: string; body: string }[] = [
  {
    title: "What this game is",
    body: "Air Force Wargame Indo-Pacific is a board game about a fight in the Pacific. Two teams share one real board. This phone only coaches your team. It does not play the other team, and it does not share secrets.",
  },
  {
    title: "The two sides",
    body: "One team is the US. They use the blue pieces. The other team is the PRC. They use the red pieces. You play one side. You tell this app what the other team just did. You do not type their secret plans.",
  },
  {
    title: "How you win",
    body: "In class you play two ATOs. An ATO is one round of orders. The mission is Attrition. You score victory points: 3 for a ship, bomber, air defense, or radar plane, 2 for a squadron card, 1 for any other piece, and 1 for each hit on their airbase. If either side reaches Cyber Rate 4, that side wins immediately.",
  },
  {
    title: "The pieces",
    body: "The board has bands between the airbases. Squadron cards are the units you bring. Tokens are the planes, ships, and air defense you place. Enabler cards are special actions in your hand. You roll a D4, a die with 4 sides. You do not roll a D6.",
  },
  {
    title: "How this phone helps",
    body: "You tell it what the other team just played. It tells you what to do next, in plain words. You still move the real pieces and roll the real die. Then you tap the same thing here. You can turn this help off with the button that says I AM FIVE YEARS OLD MODE.",
  },
];
