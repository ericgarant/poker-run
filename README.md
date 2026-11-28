# 🃏 Family Party Poker Run

A phone-first card game for an indoor family poker run. Players find 5 stations around the house; each station deals two cards and the player keeps one. They can trade face to face, earn a Joker by meeting people, and lay their hand down at a final showdown.

- **100% client-side.** There's no server, no accounts and no external APIs. Progress lives in each phone's `localStorage`.
- **One file.** `npm run build` produces a single self-contained `dist/index.html`, with React, Tailwind, icons, fonts and the QR encoder/scanner all inlined. Next to it go the install files: `manifest.webmanifest`, `sw.js` and `icons/`.
- **Installable.** Players can add the game to their home screen. It then opens full-screen and works offline.
- **In French (Québec).** Every screen, hand name (e.g. "Full aux valets par les 4") and printed card is in French. Cards show French letters: R (roi), D (dame), V (valet), A (as).
- **Cards you play with.** The hand is fanned at the bottom of the screen; you peel dealt cards open, tap a card to see it up close, swipe it up to offer it, and drag the Joker onto it.
- **Sound** (synthesized, no files) with a mute switch in ☰.
- **iOS + Android.** It's tested on WebKit (iPhone SE / 14) and Chromium (Pixel 7 / Galaxy S9+ at 320 px wide).

**Live:** https://ericgarant.github.io/poker-run/ (deployed from `main` by GitHub Actions)

## How a party works

1. **Host setup.** Open the game, tap the faint ⚙︎ gear in the bottom-right corner of the welcome screen (or ☰ → **Panneau de l’hôte** while playing), and enter PIN **0000**.
   - Change the secret words, dealer PINs and deck salt if you like, then save.
   - Print the clue cards.
2. **Hide the cards.**
   - Hide the 3 clue cards (secret word + QR code) around the house.
   - Give the 2 dealer cards (large PIN) to your Secret Dealers privately. Dealers need no phone.
   - Put the **Join** QR card by the door.
3. **Players join.** Each player scans the Join QR, enters a name, picks an emoji, and keeps that tab open.
4. **Stations (rules 2: deal two, keep one).** The chip trail at the top shows which stations are left; a card in the middle says where to go next.
   - **House stations (1–3):** scan the clue card (big gold button) or type its word (**Code**). Two cards are dealt face down: peel a corner (or tap) to see each one, tap the one to keep (a preview shows the new hand), keep it. The other card burns.
   - **Secret Dealers (4–5):** earn the PIN (a joke, a compliment…) and type it, or tap the dealer's chip. The dealer shows one card and hides the other: take the visible card or gamble on the hidden one (**Tenter ma chance**). The card you leave is shown, then burned.
   - The deal is saved before it is shown, so closing the app brings back the same two cards.
5. **Trade (optional, twice by default, each time with someone different; the host can set 1–3).** Open trades, face to face:
   - A offers a card (from **Échanges**, a card's close-up, or by swiping the card up). The card turns over and its back is a QR code (or a 3-digit code).
   - B scans it with the gold **Scanner** button, sees the card, and answers with one of theirs. B's phone shows an answer QR (or a 4-digit code) and waits.
   - A scans the answer, sees both cards and the hand preview, and accepts or refuses. On accept, A's phone swaps and shows a 4-digit confirmation; B scans it and B's phone swaps. Both show the same receipt. Nothing moves until both have seen both cards.
6. **Meet & Greet (optional).** Say hello to 3 different players (scan each other's hello QR, or type the name and 4-character code). That earns a **Joker**, which waits on the table: drag it onto a card (or tap it, then the card) to throw that card away and draw the next one from your deck, once.
7. **Showdown.** At 5/5 a **Passer à l’abattage** button appears. The cards start face down: flip them one by one (or **Tout retourner**), a drumroll plays, then the hand name, the **score (0–9999)** rolling up and a medal (bronze, silver, gold, diamond). **Partager ma main** makes a picture for the family chat; **Montrer à l’hôte** shows the QR for the host check.
   - The highest score wins. Every distinct poker hand class has its own score, so an equal score is a true tie.

Default codes: `SNACKS`, `PHOTOS`, `COUCH`, Dealer 1 `1955`, Dealer 2 `2026`. This repo is public, so anyone can read these in the source. Change them in the Host Panel if your family reads GitHub.

### Language

- The game is French only (Québec wording: collations, divan, NIP).
- Typed trade codes are digits only, so they read the same on every phone.
- A clue the host writes is shown exactly as typed.

### How custom settings reach players' phones

Settings are saved on the host's device. When they differ from the defaults, the app packs them into the Join link and the clue-card QR codes as `?g=…`. Any phone that opens one of those links picks up the host's words, PINs and salt automatically.

### Fair play

- **Dealer PINs.** By default each Secret Dealer has one PIN (on their printed card) that they whisper to players, so no phone is needed. For a stricter game, switch the host panel to **Personal code for each player**. Dealers then open ☰ → **Mode croupier secret**, type or scan each player's name, and whisper a code that only works for that player.
- **Deals can't be re-rolled.** The two dealt cards are the next two in the player's own deck and are saved before they're shown; each station burns exactly one card.
- **Open trades.** Both phones see both cards before anything moves; the offerer can refuse, but can no longer back out after peeking. Typed codes are digits only and bound to the offer.
- **Host check at the showdown.** **Check hands & rank players** scans each player's **For the host** QR. The host's phone recomputes each hand from the player's own shuffled deck and flags anything that doesn't add up: edited cards, too many trades, a repeat partner, a wrong number of burned cards, fake hello codes, several joins on one phone, unmatched trade receipts, and phones running an older version of the app. Then it ranks everyone by score.
- **Showdown reveal (for the TV).** Reveals players from last place to first, with a drumroll countdown and confetti for the winner. It scales to any screen, and names players left out (unfinished or flagged hands).
- **Versions.** Saves carry the rules version and QR codes a version stamp; a code from an older copy of the app asks the partner to update. Everyone should open the game once on Wi-Fi before the party.

### Fair, repeatable decks

Each player's 52-card deck is shuffled from their name plus the deck salt (cyrb128 → mulberry32 → Fisher–Yates). Stations deal from the top of that deck, two cards at a time. A player never gets a duplicate card in their own hand, even after a trade. Change the salt for a fresh shuffle at each party.

## Install the app (optional)

The game works fine in a normal browser tab, but players can also install it:

- **iPhone / iPad.** Open the game in **Safari** → tap **Share** → **Add to Home Screen** → **Add**. You can also tap **Installer l’appli** in the game for illustrated steps.
- **Android.** Tap **Installer l’appli** in the game, which uses Chrome's install prompt. Or use the browser menu **⋮** → **Install app** / **Add to Home screen**.

The installed app works offline, so a dropped Wi-Fi connection won't lose the game.

**Scanning in the installed app:** tap the gold **Scanner** button and point at a clue card.
- On iPhone, don't use the Camera app for this: it always opens links in Safari, and Safari has separate storage from the installed app.
- On Android, Chrome's installed app shares Chrome's storage, so either way works.

**Moving a hand from the browser into the app (iPhone):**
1. In Safari, go to ☰ → **Sauvegarder ma main** → **Copier le code**. The install sheet also offers this.
2. Open the installed app and tap **Vous jouez déjà ? Retrouver ma main**.
3. Paste the code.

## Phone tips (shown in the app too)

- **Playing in the browser? Keep one tab open in Safari or Chrome.** The iPhone Camera and Android camera/Lens open QR links in the main browser, so the scan lands in the same saved game.
- Some in-app browsers (Facebook, Instagram, third-party scanner apps) keep separate storage. The app detects them and shows a warning; typing the code in the main tab always works.
- **Switching browsers or phones?** Use ☰ → **Sauvegarder ma main** to copy a `PR1-…` save code, then **Retrouver ma main** on the other side.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173 (also on your LAN for phone testing)
npm test           # unit tests: evaluator, deck, trade codes, save strings
npx playwright install webkit chromium
npm run e2e        # end-to-end on iPhone/Android device profiles (incl. install, offline, scanner)
npm run build      # → dist/index.html (single file, host anywhere)
```

- `src/game.js`: pure game logic (decks, hand evaluation, codes, saves, host check), unit-tested.
- `src/strings.js`: every text the game shows, in French, read with `tr(key)`.
- `src/App.jsx`: the screens. It re-exports the game logic for the tests.
