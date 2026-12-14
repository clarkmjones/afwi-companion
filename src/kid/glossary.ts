/** Short definitions a first-time player can tap. Wording follows the glossary and the SOS guide. */
export type Gloss = { label: string; def: string };

export const GLOSSARY: Record<string, Gloss> = {
  ato: {
    label: "ATO",
    def: "An ATO is one round of air orders. In class you play two. You take turns until both teams pass in a row. Then you clear the board and start the next ATO. Cyber does not reset.",
  },
  enabler: {
    label: "Enabler",
    def: "An enabler is a special card in your hand. It is not a plane. You may play one on your turn. Some have a lightning bolt and are played when something just happened. At SOS you may take up to 6, and you hide them.",
  },
  squadron: {
    label: "Squadron",
    def: "A squadron is a unit card. You pick 3 or 4 for this ATO. Put the card face down on your airbase, with its tokens on top. Flip it when you generate. Two hits destroy the card.",
  },
  sortie: {
    label: "Sortie",
    def: "A sortie is one flight a plane makes. In this game you do that by generating a squadron: flip the card and put the tokens on the board. When a plane is Winchester it flies home.",
  },
  acquire: {
    label: "Acquire",
    def: "Acquire means you spot a face-down token. Roll a D4 and add any bonus on your piece. If that meets the number on the token's back, flip it. Equal counts. Then it can be shot for the rest of this ATO.",
  },
  engage: {
    label: "Engage",
    def: "Engage means shoot. Point at your piece, point at the target, and say you are shooting before you roll. The target plane must already be face up.",
  },
  sead: {
    label: "SEAD",
    def: "SEAD means attacking the other side's air defense so your planes can fly. This game has no separate SEAD button. You do it by acquiring their ADA token and then shooting it.",
  },
  tanker: {
    label: "Tanker",
    def: "A tanker gives fuel to other planes. The Aerial Refueling card is this game's tanker. On your turn it puts one extra squadron on your airbase, past the usual limit. Once per ATO.",
  },
  cyber: {
    label: "Cyber",
    def: "Cyber is the track on the board. Both sides start at rate 1. To go up you need a D4 of 3, then 4, then 4. Rate 4 wins the whole game immediately. Cyber does not reset between ATOs.",
  },
  vp: {
    label: "VP",
    def: "VP means victory points. In this class the mission is Attrition: 3 for a ship, bomber, ADA, or AEW, 2 for a squadron card, 1 for any other token, and 1 for each hit on the enemy airbase. Most points wins, unless cyber rate 4 ends it first.",
  },
  posture: {
    label: "Posture",
    def: "A posture card says how many squadrons and enablers you may take. In this class everyone uses Standard: up to 4 squadrons and up to 6 enablers. Only Standard can be picked again next ATO.",
  },
  "missile-defense": {
    label: "Missile defense",
    def: "Missile defense is a shield on ADA and some ships. Say it before the hit roll, if the shot crosses that piece's shield range. The attacker rolls two D4s and keeps the low one. A ship spends one air salvo. ADA spends nothing. The damage die does not change.",
  },
  "response-card": {
    label: "Response card",
    def: "A response card has a lightning bolt. You play it when its trigger just happened, even on the other team's turn. It is not your normal one-enabler action. The app asks before the result sticks.",
  },
  token: {
    label: "Token",
    def: "A token is a cardboard piece: a plane, a ship, a drone, or air defense. It starts face down. Face down cannot be shot. Face up can.",
  },
  d4: {
    label: "D4",
    def: "A D4 is the pyramid die with 4 sides. This game uses that die. A D6 is a cube with 6 sides. You do not roll a D6 here. Tap the number that landed face down, or the number the table agrees is the result.",
  },
  board: {
    label: "Board",
    def: "The board is the map on the table. It has two airbases, five bands between them, a standoff box behind each airbase, and tracks for cyber and intel. The US also has a contingency location.",
  },
  band: {
    label: "Band",
    def: "A band is one stripe of the map. Your band 1 touches your airbase. The same stripe is the other team's band 5. The band you stand on does not cost a step of range.",
  },
  standoff: {
    label: "Standoff",
    def: "Standoff is the box behind your airbase. Only bombers and AEW may use it. From there a bomber can reach the other airbase. It counts as one step past your band 1.",
  },
  initiative: {
    label: "Initiative",
    def: "Initiative decides who chooses the first turn. Each team may set aside enablers, +1 each, then rolls one D4. High total wins. The winner chooses who goes first, rolls to raise cyber, and gets intel advantage. A tie is rolled again. The cards you set aside come back next ATO.",
  },
  intel: {
    label: "Intel",
    def: "Intel is how many of their enabler cards you may look at. Roll one D4. Advantage means two D4s, keep the high one. They always keep at least one card hidden, and they choose which cards to show.",
  },
  winchester: {
    label: "Winchester",
    def: "Winchester means a plane is out of ammo and must fly home at the start of that team's next turn. Most planes go Winchester if the attack roll is under 4. Attack drones only do on a 1 or 2. ADA never does. Ships spend a salvo instead, unless they roll a 4.",
  },
  generate: {
    label: "Generate",
    def: "Generate means launch a squadron. Flip the card face up and put its tokens on the board face down. Fighters go on your first band. Bombers and AEW may use standoff. Drones may use any band. ADA stays on the airbase.",
  },
  campaign: {
    label: "Campaign",
    def: "A campaign is the whole game. In class that is two ATOs. The winner is the side with more victory points, unless someone hits cyber rate 4 first.",
  },
  mission: {
    label: "Mission",
    def: "A mission card says how you score. In this class both teams use Attrition and leave it face up. You are trying to destroy their units.",
  },
  airbase: {
    label: "Airbase",
    def: "The airbase is your home box on the board. Squadron cards sit there. It has three boxes that score 1 point each if the other team hits them. Damage on the airbase does not jump to the contingency location.",
  },
  contingency: {
    label: "Contingency location",
    def: "Only the US has a contingency location, next to the airbase. Planes there are safer from a big base strike. When they launch, roll one D4. That many take off. The rest stay on the card all ATO.",
  },
  advantage: {
    label: "Advantage",
    def: "Advantage means roll two D4s and keep the higher one. It changes the hit roll or the acquire roll. It does not change the damage die.",
  },
  disadvantage: {
    label: "Disadvantage",
    def: "Disadvantage means roll two D4s and keep the lower one. Missile defense does this to the hit roll. It does not change the damage die. One advantage and one disadvantage cancel.",
  },
  aew: {
    label: "AEW",
    def: "AEW is the radar plane (E-3 for the US, KJ-2000 for the PRC). It looks far, it does not shoot, and it is worth 3 points if destroyed. It may sit in standoff.",
  },
  ada: {
    label: "ADA",
    def: "ADA is air defense on the ground. It can shoot planes and it has missile defense. It never runs out of ammo. Destroying it is worth 3 points. Shooting ADA is how you attack their air defense.",
  },
  pass: {
    label: "Pass",
    def: "Pass means you do nothing this turn. If both teams pass in a row, the ATO ends. Say 'pass' out loud, then tap Pass.",
  },
  hand: {
    label: "Hand",
    def: "A hand is the enabler cards a team is holding. Most stay secret. The count is how many they still have. Tap a name only if you actually saw that card.",
  },
};

export const REQUIRED_TERMS = [
  "ato",
  "enabler",
  "squadron",
  "sortie",
  "acquire",
  "engage",
  "sead",
  "tanker",
  "cyber",
  "vp",
  "posture",
  "missile-defense",
  "response-card",
] as const;
