# 🃏 Family Party Poker Run

A phone-first web game for an indoor family poker run. Players find 5 stations around the house, collect 5 cards, can make one in-person trade, and compare hands at a final showdown.

- **100% client-side.** There's no server, no accounts and no external APIs. Progress lives in each phone's `localStorage`.
- **One file.** `npm run build` produces a single self-contained `dist/index.html`, with React, Tailwind, icons, fonts and the QR encoder/scanner all inlined. Next to it go the install files: `manifest.webmanifest`, `sw.js` and `icons/`.
- **Installable.** Players can add the game to their home screen. It then opens full-screen and works offline.
- **Bilingual: English and French.** The game starts in the phone's language, and players can switch any time with the **EN | FR** toggle on the welcome screen or in ☰ Settings. Every screen and hand name is translated (e.g. "Full aux Valets par les 4"), and printed clue cards show both languages.
- **iOS + Android.** It's tested on WebKit (iPhone SE / 14) and Chromium (Pixel 7 / Galaxy S9+ at 320 px wide).

**Live:** https://ericgarant.github.io/poker-run/ (deployed from `main` by GitHub Actions)

## How a party works

1. **Host setup.** Open the game, tap the faint ⚙︎ gear in the bottom-right corner, and enter PIN **0000**.
   - Change the secret words, dealer PINs and deck salt if you like, then tap **Save**.
   - Tap **Print Clue Cards**.
2. **Hide the cards.**
   - Hide the 3 clue cards (secret word + QR code) around the house.
   - Hand the 2 dealer cards (PINs) to your Secret Dealers privately.
   - Put the **Join** QR card by the door.
3. **Players join.** Each player scans the Join QR, enters a name, picks an emoji, and keeps that tab open.
4. **Stations.**
   - At a house station, players type the secret word into **Enter Station Code**, or scan the clue card's QR code.
   - At a dealer station, they earn the PIN from the dealer (a joke, a compliment…).
5. **Trade (optional, twice by default).** Each player can trade 2 times, each time with a **different** player. The host can set 1, 2 or 3.
   - Player A taps **Offer a Card** and shows the code and its QR.
   - Player B taps **Accept a Trade** and scans it, or types the code and A’s name. B picks a card to give back and shows a return code/QR.
   - Player A scans it, or types it with B’s name. Both phones show the same receipt and the new hand.
6. **Meet & Greet (optional).** Say hello to 3 different players: scan each other’s hello QR, or type the name and 4-character hello code. That earns a **Joker**: throw away one card and draw the next one from your deck, once.
7. **Showdown.** With 5 cards, the Showdown screen shows the official hand name and a **Hand Score (0–9999)**.
   - The highest score wins. Every distinct poker hand class has its own score, so an equal score is a true tie.
   - Tap **Celebrate Winner 🎉** for confetti.

Default codes: `SNACKS`, `PHOTOS`, `COUCH`, Dealer 1 `1955`, Dealer 2 `2026`. This repo is public, so anyone can read these in the source. Change them in the Host Panel if your family reads GitHub.

### Languages

- Each phone picks its own language, so an English phone and a French phone can trade with each other.
- **Trade codes always use the English card letters**, so they match between phones: K = Roi, Q = Dame, J = Valet, T = 10, S = Pique, H = Cœur, D = Carreau, C = Trèfle. The French screens explain this next to the code.
- Hand scores are the same in both languages.
- The default station clues are translated automatically. A clue the host writes is shown exactly as typed, so write custom clues in both languages if your family needs them.

### How custom settings reach players' phones

Settings are saved on the host's device. When they differ from the defaults, the app packs them into the Join link and the clue-card QR codes as `?g=…`. Any phone that opens one of those links picks up the host's words, PINs and salt automatically.

### Fair play

- **Dealer PINs.** By default each Secret Dealer has one PIN (on their printed card) that they whisper to players, so no phone is needed. For a stricter game, switch the host panel to **Personal code for each player**. Dealers then open ☰ → **Secret Dealer mode**, type or scan each player’s name, and whisper a code that only works for that player.
- **Scan-to-trade.** Offer and return codes are also shown as QR codes. The partner taps **Scan their code** instead of typing, and typing still works. Before confirming, each phone previews the new hand ("Pair of Kings → Two Pair · Better hand"). Both phones end with the same **trade receipt**.
- **Host check at the showdown.** Each showdown screen has a **For the host** QR. In the host panel, **Check hands & rank players** scans them. The host’s phone recomputes each hand from the player’s own shuffled deck, flags anything that doesn’t add up (edited cards, more than one trade), flags players who joined several times on the same phone (a new name means new cards), matches trade receipts in pairs, and ranks everyone by score.
- **Showdown reveal.** After checking hands, tap **Showdown reveal (for the TV)**. On the host’s phone, or mirrored to a TV, it reveals players from last place to first, with a 3-2-1 countdown and confetti for the winner.

### Fair, repeatable decks

Each player's 52-card deck is shuffled from their name plus the deck salt (cyrb128 → mulberry32 → Fisher–Yates). A player never gets a duplicate card in their own hand, even after a trade. Change the salt for a fresh shuffle at each party.

## Install the app (optional)

The game works fine in a normal browser tab, but players can also install it:

- **iPhone / iPad.** Open the game in **Safari** → tap **Share** → **Add to Home Screen** → **Add**. You can also tap **Install the app** in the game for illustrated steps.
- **Android.** Tap **Install the app** in the game, which uses Chrome's install prompt. Or use the browser menu **⋮** → **Install app** / **Add to Home screen**.

The installed app works offline, so a dropped Wi-Fi connection won't lose the game.

**Scanning in the installed app:** tap **Scan Station QR** and point at a clue card.
- On iPhone, don't use the Camera app for this: it always opens links in Safari, and Safari has separate storage from the installed app.
- On Android, Chrome's installed app shares Chrome's storage, so either way works.

**Moving a hand from the browser into the app (iPhone):**
1. In Safari, go to ☰ → **Backup Hand** → **Copy Save Code**. The install sheet also offers this.
2. Open the installed app and tap **Already playing? Restore a saved hand**.
3. Paste the code.

## Phone tips (shown in the app too)

- **Playing in the browser? Keep one tab open in Safari or Chrome.** The iPhone Camera and Android camera/Lens open QR links in the main browser, so the scan lands in the same saved game.
- Some in-app browsers (Facebook, Instagram, third-party scanner apps) keep separate storage. The app detects them and shows a warning; typing the code in the main tab always works.
- **Switching browsers or phones?** Use ☰ → **Backup Hand** to copy a `PR1-…` save code, then **Restore Hand** on the other side.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173 (also on your LAN for phone testing)
npm test           # unit tests: evaluator, deck, trade codes, save strings
npx playwright install webkit chromium
npm run e2e        # end-to-end on iPhone/Android device profiles (incl. install, offline, scanner)
npm run build      # → dist/index.html (single file, host anywhere)
```

All app code lives in `src/App.jsx`. The pure game logic is exported from it for the tests.
