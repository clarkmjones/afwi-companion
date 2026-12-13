# C-45 AFWI APOCALYPSE DESTRUCTION BOT FTALTAD

A tap-only coach for **one team** playing the physical **Air Force Wargame Indo-Pacific** board in a Squadron Officer School class. The board, cards, tokens, and dice stay on the table. This phone or laptop tracks your side and, after every opponent action, recommends the next move in plain English.

There is no account, no login, and no shared game. The other team can open the same link on their own device and coach their own side. Nothing is synced, so hidden cards stay on the device that entered them.

The class default is the SOS tournament shape: 2 ATO cycles, Attrition, Standard, 3–4 squadrons, up to 6 enablers.

## How to play

1. Open the link. Tap **US** or **PRC**.
2. Keep SOS class selected unless the table is playing a different campaign.
3. Tap the squadrons and enablers you actually took. Gold cards are the suggested SOS package, with a one-line why. You can change them.
4. Count their face-down squadron cards. You do not enter their secret hand.
5. Tap the physical D4 results (or **Roll for me** if the table wants a virtual die).
6. On their turn, tap what they just did: generated, enabler, move, acquire, shot, or pass. The coach answers with a top move and one or two alternatives. Each why names their last action and the hit or acquire odds.
7. If you hold a response card or can declare missile defense, the app asks before the damage sticks.
8. **Undo** takes back the last entry. **Fix board** corrects a token without awarding victory points.
9. At the end you get an SOS-style VP sheet and a short debrief.

A refresh keeps the game. It lives in this browser's local storage.

## Run it locally

```bash
npm install
npm test
npm run dev
```

Open the URL Vite prints. `npm run build` writes a static site to `dist/`. `npm run preview` serves that folder.

Asset paths are relative (`base: './'`), so the same `dist/` works at a domain root or a subpath such as `https://org.github.io/repo/`.

## Deploy

No environment variables. No API keys. No database. Players do not make accounts.

### Vercel

From this folder, after `npm install`:

```bash
npx vercel
```

Accept the defaults (Vite, output `dist`). Or import the git repo in the Vercel dashboard and leave the framework preset on Vite. Do not set a root directory unless the app is not at the repo root.

### GitHub Pages

1. Push this repo to GitHub.
2. In **Settings → Pages → Build and deployment**, choose **GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` runs the tests, builds `dist/`, and publishes it.

The first run needs the Pages workflow to be allowed. The site URL is `https://<user>.github.io/<repo>/`.

## What a public link needs

This project is a private draft until it is published or the built files are uploaded somewhere public. Classmates only need the URL. They do not need a service account, a key, or a login.

To get that URL, either:

- run `npx vercel` from this folder with the owner's Vercel account, or
- push the repo to a public GitHub repository and turn on Pages with the included workflow.

Publishing the Origin draft under a real name is a separate step. Say what to call the repository and it can be published. Until then the draft stays private, which is why a classmate cannot open the Origin URL.

## Tests

`npm test` covers acquisition (equal or higher, including bonus), hit thresholds, Winchester including the Attack UAS infinity rule, missile defense on the hit roll only, exploding damage as one plain D4, cyber access 2/3/4/4 and an instant win at 4, squadron cards dying at 2 hits, Attrition VP, an ATO ending when both sides pass in a row, undo, and coach reactions to a generated J-20, Space-Based EW, and an H-6K in standoff with Badger Surge.

## Rules we had to interpret

Authority order used here: SOS Student Execution Guide, then the SOS brief, scoresheet, glossary, the open-source engine, the token sheet, then the videos. Where those disagree, this app follows `rules.md` as compiled for this class.

- **US Recon UAS makes one acquisition roll**, with +1. The reference engine gives it ×2. The token art does not. PRC Recon UAS keeps ×2.
- **Damage is always one D4.** Missile defense, Badger Surge, and "all attacks at advantage" change the hit roll only.
- **Advantage and disadvantage cancel one-for-one.** Two advantages and one disadvantage is still advantage. You never roll more than two dice.
- **J-10 is multi-role.** It has both an air and a surface weapon, so both must be spent before the jet is fully Winchester. The Annex A example list omits it; the sentence on the same page does not.
- **Airbase strikes** (HIMARS, Tomahawk, missiles, SOF raids, bomber attacks on a base) let the attacker place the damage on squadron cards, tokens at that base, or the three VP boxes. Damage does not jump to the contingency location. The reference engine's FAQ instead puts some of those cards on VP boxes only. This app follows SOS Annex A. Infantry Battalion still stops SOF from hitting squadrons.
- **US token count is 34**, not the "33" written above the itemized list. The list is 30 air + 2 ADA + 2 ships, which matches the SOS guide. PRC is 28 air + 2 ADA + 3 ships = 33. Caps follow the itemized pieces.
- **SOS ATO 2** does not re-bid, does not roll cyber, and has no Intel Advantage. The side that went second in ATO 1 goes first.
- **Partial squadron damage resets** between ATOs. Destroyed cards and single-use enablers stay out. Airbase VP boxes persist, and there are only three.
- **ACE** disadvantages strikes against the US airbases, and contingency locations generate every aircraft.
- **A surface attack on aircraft in standoff** damages their squadron card.
- **Grounded aircraft cannot be acquired.** ADA can. Cyber and enabler removal also skip grounded tokens.
- **"Acquire N tokens" on a recon or cyber card flips that many.** It is not a fresh radar roll.

## Credits

Air Force Wargame Indo-Pacific is a product of the Air Force Wargaming Institute. The SOS Student Execution Guide (November 2026) is the top rules source for this class, along with the squadron wargame brief, the student scoresheet, and the February 2024 glossary.

The open-source engine at [sosgit-app/afwip-pages](https://github.com/sosgit-app/afwip-pages) (playable at [sosgit-app.github.io/afwip-pages](https://sosgit-app.github.io/afwip-pages/)) was studied for card factions (PLAAF, PLARF, PLASSF), campaign bans, and geometry. That repository has no license file. This project does not copy its UI or its Python. Rules behavior was reimplemented from the class sources above. PLAAF / PLARF / PLASSF tags follow that engine where the printed guide does not list them.

## Stack

Vite, React, and TypeScript. The rules engine is plain TypeScript with no UI, which is what the tests import.
