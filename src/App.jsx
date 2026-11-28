import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  HelpCircle,
  KeyRound,
  Lightbulb,
  Lock,
  LogOut,
  Menu,
  Minus,
  PartyPopper,
  Printer,
  RotateCcw,
  Save,
  ScanLine,
  Settings,
  Share,
  Share2,
  ShieldCheck,
  Sparkles,
  SquarePlus,
  TrendingDown,
  TrendingUp,
  Trophy,
  Undo2,
  Users,
  X,
} from 'lucide-react';

/* =====================================================================
 * 0. LANGUAGE (English / Français)
 * ===================================================================== */

export const LANGS = ['en', 'fr'];
let LANG = 'en';
/** The app sets this from its language state on every render. Pure helpers default to it. */
export function setLang(l) {
  LANG = l === 'fr' ? 'fr' : 'en';
}

const STRINGS = {
  close: ['Close', 'Fermer'],
  back: ['Back', 'Retour'],
  copied: ['Copied ✓', 'Copié ✓'],
  language: ['Language', 'Langue'],
  // welcome
  familyParty: ['Family Party', 'Fête de famille'],
  tagline: ['Find 5 secret stations around the house, collect 5 cards, and build the best poker hand!', 'Trouvez 5 stations secrètes dans la maison, récoltez 5 cartes et formez la meilleure main de poker !'],
  foundCode: ['Found code {code} 👍', 'Code trouvé : {code} 👍'],
  foundCodeBody: ["If you already joined in another browser, go back there and type **{code}** (or use **Scan a Clue Card** in the home-screen app). New here? Join below and we’ll unlock it for you.", "Si vous jouez déjà dans un autre navigateur, retournez-y et tapez **{code}** (ou utilisez **Scanner une carte-indice** dans l’appli de l’écran d’accueil). Nouveau ? Inscrivez-vous ci-dessous et on la débloquera pour vous."],
  yourName: ["Your name (different from everyone else’s)", "Votre nom (différent de celui des autres)"],
  namePh: ['e.g. Grandma Rose', 'ex. : Grand-maman Rose'],
  pickAvatar: ['Pick your avatar', 'Choisissez votre avatar'],
  avatarAria: ['Avatar {a}', 'Avatar {a}'],
  join: ['Join Party', 'Rejoindre la partie'],
  restoreLink: ["Already playing? Restore my hand", "Vous jouez déjà ? Retrouver ma main"],
  installTitle: ["Install the app", "Installer l’appli"],
  installSub: ["Opens full screen, like a regular app", "S’ouvre en plein écran, comme une vraie appli"],
  restoreTitle: ["Restore my hand", "Retrouver ma main"],
  restoreHelp: ["In your other browser, open ☰ → Save My Hand, copy the code, then paste it here.", "Dans l’autre navigateur, ouvrez ☰ → Sauvegarder ma main, copiez le code, puis collez-le ici."],
  // platform warning
  inAppWarn: ["You’re in an in-app browser. Open this page in Safari or Chrome (or type your codes there) so your cards are saved.", "Vous êtes dans le navigateur intégré d’une appli. Ouvrez cette page dans Safari ou Chrome (ou tapez vos codes là-bas) pour que vos cartes soient sauvegardées."],
  noStorage: ['This browser can’t save. Tap Backup often, or open the game in Safari/Chrome.', 'Ce navigateur ne peut pas sauvegarder. Sauvegardez souvent, ou ouvrez le jeu dans Safari/Chrome.'],
  linkCopied: ['Link copied!', 'Lien copié !'],
  copyGameLink: ['Copy game link', 'Copier le lien du jeu'],
  // header
  cardsCount: ['{n} / 5 cards', '{n} / 5 cartes'],
  rankingsBtn: ["Hand Rankings", "Valeur des mains"],
  menuAria: ['Settings menu', 'Menu des réglages'],
  bestHand: ['Best hand', 'Meilleure main'],
  // rankings
  rankingsTitle: ["Hand Rankings", "Valeur des mains"],
  rankingsIntro: ["From best (top) to weakest (bottom). Higher beats lower.", "De la meilleure (en haut) à la plus faible (en bas)."],
  tip9: ["A, K, Q, J, 10, all the same suit. The best hand!", "As, roi, dame, valet, 10, tous de la même couleur. La meilleure main !"],
  tip8: ['Five in a row, all the same suit.', 'Cinq cartes qui se suivent, de la même couleur.'],
  tip7: ['All four cards of one rank.', 'Les quatre cartes d’une même valeur.'],
  tip6: ['Three of a kind plus a pair.', 'Un brelan plus une paire.'],
  tip5: ['Any five cards of the same suit.', 'Cinq cartes quelconques de la même couleur.'],
  tip4: ['Five in a row, mixed suits.', 'Cinq cartes qui se suivent, couleurs mélangées.'],
  tip3: ['Three cards of the same rank.', 'Trois cartes de même valeur.'],
  tip2: ['Two different pairs.', 'Deux paires différentes.'],
  tip1: ['Two cards of the same rank.', 'Deux cartes de même valeur.'],
  tip0: ['Nothing matches. Your highest card counts.', 'Rien ne va ensemble. Votre plus haute carte compte.'],
  // unlock
  unlockTitle: ["Unlock a Card", "Débloquer une carte"],
  dealerPin: ["Dealer {n} PIN", "NIP du croupier {n}"],
  enterCode: ["Type a Secret Word or PIN", "Taper un mot secret ou un NIP"],
  pinAria: ["Dealer PIN", "NIP du croupier"],
  codePh: ["Secret word or PIN", "Mot secret ou NIP"],
  codeAria: ['Station code', 'Code de station'],
  already: ["Already collected! ✓ You already have the Station {n} card.", "Déjà récoltée ! ✓ Vous avez déjà la carte de la station {n}."],
  notQuite: ["Hmm, not quite. Check the spelling and try again!", "Hum, ce n’est pas ça. Vérifiez l’orthographe et réessayez !"],
  unlockBtn: ['Unlock Card', 'Débloquer la carte'],
  fiveStations: ['The 5 stations', 'Les 5 stations'],
  collected: ['Collected ✓', 'Récoltée ✓'],
  findClue: ["Not found yet", "Pas encore trouvée"],
  typeWordInstead: ['Type a secret word instead', 'Taper plutôt un mot secret'],
  chooseCard: ['Choose {card}', 'Choisir : {card}'],
  stationLocked: ['Station {n} locked', 'Station {n} verrouillée'],
  // trade
  tradeTitle: ["Trade a Card", "Échanger une carte"],
  tradeIntro: ["Stand next to another player. One of you offers a card, the other swaps one back. You only get **one** trade, so choose well!", "Placez-vous à côté d’un autre joueur. L’un offre une carte, l’autre en redonne une. Vous n’avez droit qu’à **un seul** échange : choisissez bien !"],
  step1: ["**One of you** (Player A) taps “Offer a Card” and shows the code.", "**L’un de vous** (joueur A) appuie sur « Offrir une carte » et montre le code."],
  step2: ["**The other** (Player B) taps “Accept a Trade”, types the code, picks a card to give back and shows a return code.", "**L’autre** (joueur B) appuie sur « Accepter un échange », tape le code, choisit une carte à redonner et montre un code de retour."],
  step3: ["**Player A** types the return code. Done!", "**Le joueur A** tape le code de retour. C’est fait !"],
  offerBtn: ['Offer a Card', 'Offrir une carte'],
  acceptBtn: ['Accept a Trade', 'Accepter un échange'],
  pickGive: ['Pick **one** card to give away:', 'Choisissez **une** carte à donner :'],
  offering: ['Offering the {card}', 'Vous offrez : {card}'],
  createOffer: ['Create Offer Code', 'Créer le code d’offre'],
  returnMismatch: ['That Return Code doesn’t match your offer. Double-check it with your partner.', 'Ce code de retour ne correspond pas à votre offre. Vérifiez-le avec votre partenaire.'],
  alreadyHold: ["You already have the {card}. Ask your partner to tap “Did the swap fail?”, undo it, and pick a different card.", "Vous avez déjà cette carte ({card}). Demandez à votre partenaire d’appuyer sur « L’échange a échoué ? », d’annuler, puis d’en choisir une autre."],
  tradeComplete: ['Trade complete! You got the {card} 🎉', 'Échange terminé ! Vous recevez : {card} 🎉'],
  yourOffer: ['Your Offer Code', 'Votre code d’offre'],
  showCode: ['Show this code to your trading partner!', 'Montrez ce code à votre partenaire d’échange !'],
  step3Label: ['Step 3: Enter their Return Code', 'Étape 3 : entrez son code de retour'],
  returnAria: ['Return code', 'Code de retour'],
  completeSwap: ['Complete Swap', 'Terminer l’échange'],
  cancelOffer: ['Cancel this offer', 'Annuler cette offre'],
  typeOffer: ['Type your partner’s Offer Code', 'Tapez le code d’offre de votre partenaire'],
  offerAria: ['Offer code', 'Code d’offre'],
  theyOffer: ['They’re offering:', 'On vous offre :'],
  badCode: ['That code doesn’t look right. Check it with your partner.', 'Ce code semble incorrect. Vérifiez-le avec votre partenaire.'],
  dupOffer: ['You already hold that card, so this trade can’t happen. Ask them to offer a different one.', 'Vous avez déjà cette carte : l’échange est impossible. Demandez-lui d’en offrir une autre.'],
  nextPick: ['Next: Pick a card to give back', 'Suivant : choisir une carte à redonner'],
  willReceive: ['You’ll receive the **{card}**. Now pick **one** of your cards to give back:', 'Vous recevrez : **{card}**. Choisissez maintenant **une** de vos cartes à redonner :'],
  confirmSwap: ['Confirm Swap', 'Confirmer l’échange'],
  swapDone: ['Swap done on your phone ✓', 'Échange fait sur votre téléphone ✓'],
  yourReturn: ['Your Return Code', 'Votre code de retour'],
  showReturn: ['Show this Return Code to your partner so they can finish!', 'Montrez ce code de retour à votre partenaire pour qu’il termine !'],
  gave: ['Gave', 'Donnée'],
  got: ['Got', 'Reçue'],
  done: ['Done', 'Terminé'],
  partnerErr: ["Did the swap fail on their phone? Tap here", "L’échange a échoué sur son téléphone ? Appuyez ici"],
  undone: ['Swap undone. You can try the trade again.', 'Échange annulé. Vous pouvez réessayer.'],
  undoBtn: ["Undo my swap", "Annuler mon échange"],
  tradeUsed: ["All Trades Used ✓", "Échanges utilisés ✓"],
  tradedFor: ['You traded the {gave} for the {got}.', 'Vous avez échangé {gave} contre {got}.'],
  tradeCodePh: ['e.g. KS-7', 'ex. : KS-7'],
  tradeCodeNote: ["Codes: T = 10, J = Jack, Q = Queen, K = King, A = Ace · S ♠︎ H ♥︎ D ♦︎ C ♣︎", "Codes : T = 10, J = valet, Q = dame, K = roi, A = as · S ♠︎ H ♥︎ D ♦︎ C ♣︎"],
  // showdown
  showdownLbl: ['Showdown', 'Abattage'],
  closeShowdown: ['Close showdown', 'Fermer l’abattage'],
  handScore: ['Hand Score', 'Score de la main'],
  scoreNote: ["Out of 9999. Show your screen to the others: the highest score wins. Same score = tie.", "Sur 9999. Montrez votre écran aux autres : le plus haut score gagne. Même score = égalité."],
  incomplete: ['Incomplete: {n}/5 cards. Collect them all for an official score!', 'Incomplète : {n}/5 cartes. Récoltez-les toutes pour un score officiel !'],
  celebrate: ['Celebrate!', 'On fête ça !'],
  backToCards: ['Back to my cards', 'Retour à mes cartes'],
  // save / restore
  saveAria: ["Hand code", "Code de ma main"],
  shareTitle: ['My Poker Run hand', 'Ma main Poker Run'],
  shareSave: ["Share My Hand Code", "Partager le code"],
  copySave: ["Copy My Hand Code", "Copier le code"],
  copyFail: ['If copying doesn’t work, tap the box above, Select All, and Copy.', 'Si la copie ne fonctionne pas, touchez la case ci-dessus, Tout sélectionner, puis Copier.'],
  pasteHelp: ["Paste your hand code here.", "Collez le code de votre main ici."],
  pasteAria: ["Paste your hand code", "Coller le code de votre main"],
  badSave: ["That hand code isn’t valid. Make sure you copied all of it.", "Ce code n’est pas valide. Assurez-vous de l’avoir copié en entier."],
  checkSave: ["Check the Code", "Vérifier le code"],
  restoreQ: ['Restore {avatar} {name} with {n} card(s)?', 'Restaurer {avatar} {name} avec {n} carte(s) ?'],
  restoreReplaces: ['This replaces any hand on this phone.', 'Cela remplace la main sur ce téléphone.'],
  yesRestore: ['Yes, Restore', 'Oui, restaurer'],
  // settings
  settingsTitle: ['Settings', 'Réglages'],
  installApp: ["Install the App", "Installer l’appli"],
  installAppSub: ['Add Poker Run to your home screen', 'Ajouter Poker Run à l’écran d’accueil'],
  backupTab: ["Save My Hand", "Sauvegarder ma main"],
  restoreTab: ["Restore My Hand", "Retrouver ma main"],
  backupHelp: ["Moving to another phone, browser or the installed app? Copy this code, text it to yourself, then paste it into “Restore My Hand”.", "Vous changez de téléphone, de navigateur ou passez à l’appli installée ? Copiez ce code, envoyez-le-vous par texto, puis collez-le dans « Retrouver ma main »."],
  leave: ['Leave game on this phone', 'Quitter la partie sur ce téléphone'],
  leaveConfirm: ['Yes, erase my hand here', 'Oui, effacer ma main ici'],
  // install sheet
  installSheetTitle: ['Install Poker Run', 'Installer Poker Run'],
  iosSafariOnly: ["On iPhone, apps can only be installed from Safari.", "Sur iPhone, on ne peut installer une appli que depuis Safari."],
  iosSafariOnlyBody: ['Copy the game link, open Safari, paste it, then come back to this screen.', 'Copiez le lien du jeu, ouvrez Safari, collez-le, puis revenez à cet écran.'],
  ios1: ["Tap the **Share** button [[share]] in Safari’s toolbar (bottom of the screen, or top on iPad).", "Appuyez sur le bouton **Partager** [[share]] dans la barre de Safari (en bas de l’écran, ou en haut sur iPad)."],
  ios2: ["Scroll down and tap **Add to Home Screen** [[plus]].", "Faites défiler et appuyez sur **Sur l’écran d’accueil** [[plus]]."],
  ios3: ["Tap **Add**, then open **Poker Run** from your home screen.", "Appuyez sur **Ajouter**, puis ouvrez **Poker Run** depuis l’écran d’accueil."],
  gen1: ['Open your browser menu **⋮** (top-right in Chrome, bottom in Samsung Internet).', 'Ouvrez le menu du navigateur **⋮** (en haut à droite dans Chrome, en bas dans Samsung Internet).'],
  gen2: ["Tap **Install app** or **Add to Home screen**.", "Appuyez sur **Installer l’application** ou **Ajouter à l’écran d’accueil**."],
  gen3: ['Open **Poker Run** from your home screen.', 'Ouvrez **Poker Run** depuis l’écran d’accueil.'],
  scanTip: ["In the installed app, use **Scan a Clue Card** to scan clue cards.", "Dans l’appli installée, utilisez **Scanner une carte-indice** pour lire les cartes-indices."],
  scanTipIOS: [" The iPhone Camera app opens links in Safari, not in the app.", " L’appli Appareil photo de l’iPhone ouvre les liens dans Safari, pas dans l’appli."],
  haveCards: ['Already have cards here?', 'Vous avez déjà des cartes ici ?'],
  haveCardsIOS: ["The installed app starts empty on iPhone. Copy your hand code first, then in the app tap “Restore my hand”.", "Sur iPhone, l’appli installée démarre vide. Copiez d’abord le code de votre main, puis dans l’appli appuyez sur « Retrouver ma main »."],
  haveCardsOther: ["Your cards should carry over. Just in case, copy your hand code before installing.", "Vos cartes devraient suivre. Par précaution, copiez le code de votre main avant d’installer."],
  // scanner
  scanTitle: ['Scan a Clue Card', 'Scanner une carte\u2011indice'],
  closeScanner: ['Close scanner', 'Fermer le lecteur'],
  notStation: ["That QR code isn’t one of ours. Try typing the secret word.", "Ce code QR n’est pas un des nôtres. Essayez de taper le mot secret."],
  camBlocked: ["Camera access is blocked. Allow the camera in your phone’s Settings, or type the secret word instead.", "L’accès à la caméra est bloqué. Autorisez la caméra dans les Réglages du téléphone, ou tapez plutôt le mot secret."],
  noCam: ["No camera available here. Type the secret word instead.", "Aucune caméra disponible. Tapez plutôt le mot secret."],
  pointCam: ['Point your camera at a station’s QR code', 'Pointez la caméra vers le code QR d’une station'],
  typeInstead: ["Type the code instead", "Taper le code plutôt"],
  // host
  hostTitle: ['Host Panel', 'Panneau de l’hôte'],
  hostPin: ["Host PIN", "NIP de l’hôte"],
  wrongPin: ["Wrong PIN. This is for the host.", "NIP incorrect. Réservé à l’hôte."],
  enter: ['Enter', 'Entrer'],
  houseStations: ['House clue stations', 'Stations-indices de la maison'],
  stationN: ['Station {n}: {name}', 'Station {n} : {name}'],
  wordAria: ['Station {n} secret word', 'Mot secret de la station {n}'],
  clueAria: ['Station {n} clue', 'Indice de la station {n}'],
  dealerPins: ["Dealer PINs", "NIP des croupiers"],
  stationDealer: ['Station {s}: Dealer {n}', 'Station {s} : Croupier {n}'],
  dealerPromptAria: ['Dealer {n} prompt', 'Consigne du croupier {n}'],
  advanced: ['Advanced', 'Avancé'],
  saltLbl: ["Shuffle code (change it to deal different cards each party)", "Code de brassage (changez-le pour distribuer d’autres cartes à chaque fête)"],
  baseUrlLbl: ["Game link printed in the QR codes", "Lien du jeu imprimé dans les codes QR"],
  needHttps: ["QR codes need a web address starting with https://. Ask whoever set up the game.", "Les codes QR ont besoin d’une adresse web qui commence par https://. Demandez à la personne qui a installé le jeu."],
  errWords: ['Secret words must be 2–16 letters/numbers.', 'Les mots secrets doivent avoir de 2 à 16 lettres ou chiffres.'],
  errWordsDup: ['Secret words must all be different.', 'Les mots secrets doivent tous être différents.'],
  errPins: ["Dealer PINs must be exactly 4 digits.", "Les NIP des croupiers doivent avoir exactement 4 chiffres."],
  errPinsDup: ["Dealer PINs must be different.", "Les NIP des croupiers doivent être différents."],
  errSalt: ["Shuffle code can’t be empty.", "Le code de brassage ne peut pas être vide."],
  saveSettings: ['Save Settings', 'Enregistrer les réglages'],
  joinLink: ['Player join link', 'Lien pour rejoindre la partie'],
  joinLinkNote: ['Custom words/PINs travel inside this link and the clue-card QR codes, so players’ phones pick them up automatically. Save first.', 'Les mots et codes personnalisés voyagent dans ce lien et dans les codes QR des cartes-indices : les téléphones des joueurs les reçoivent automatiquement. Enregistrez d’abord.'],
  copyLink: ['Copy link', 'Copier le lien'],
  printClues: ["Save & Print Clue Cards", "Enregistrer et imprimer les cartes-indices"],
  reset: ['Reset local game data', 'Réinitialiser les données locales'],
  resetConfirm: ['Yes, erase everything on this device', 'Oui, tout effacer sur cet appareil'],
  // print (cards are printed in both languages)
  clueCards: ['Clue Cards', 'Cartes-indices'],
  print: ['Print', 'Imprimer'],
  printHelp: ['Print, cut along the dashed lines, and hide the 3 clue cards around the house. Hand the dealer cards to your two Secret Dealers privately. Every card is printed in English and French.', 'Imprimez, découpez le long des pointillés et cachez les 3 cartes-indices dans la maison. Remettez en privé les cartes des croupiers à vos deux Croupiers secrets. Chaque carte est imprimée en anglais et en français.'],
  secretWord: ['Secret word', 'Mot secret'],
  scanOrType: ["Scan with your phone camera, or type the word in the game.", "Scannez avec l’appareil photo, ou tapez le mot dans le jeu."],
  installedScan: ["Using the installed app? Tap **Scan a Clue Card**.", "Vous utilisez l’appli installée ? Appuyez sur **Scanner une carte-indice**."],
  topSecret: ['Top secret · Station {n}', 'Ultra secret · Station {n}'],
  giveDealer: ['Give to Dealer {n}', 'À remettre au croupier {n}'],
  dealerReminder: ['Players will come find you. Their reminder says: “{prompt}”', 'Les joueurs viendront vous trouver. Leur consigne dit : « {prompt} »'],
  yourPin: ["Your PIN", "Votre NIP"],
  whisper: ['Whisper it once they’ve earned it. Don’t show this card!', 'Chuchotez-le une fois mérité. Ne montrez pas cette carte !'],
  startHere: ['Start here', 'Commencez ici'],
  joinRun: ['Join the Poker Run!', 'Rejoignez le Poker Run !'],
  keepOpen: ['Keep the game open in Safari or Chrome all evening.', 'Gardez le jeu ouvert dans Safari ou Chrome toute la soirée.'],
  // main screen + toasts
  unlockedToast: ['Card unlocked: {card} (Station {n})', 'Carte débloquée : {card} (station {n})'],
  dupToast: ["You already have the Station {n} card ✓", "Vous avez déjà la carte de la station {n} ✓"],
  badQR: ["That QR code isn’t one of ours. Try typing the secret word.", "Ce code QR n’est pas un des nôtres. Essayez de taper le mot secret."],
  welcomeBack: ["Welcome back, {name}!", "Content de vous revoir, {name} !"],
  installedToast: ["Installed! Open Poker Run from your home screen.", "Installé ! Ouvrez Poker Run depuis l’écran d’accueil."],
  settingsLoaded: ['Game settings loaded ✓', 'Réglages du jeu chargés ✓'],
  hostSaved: ['Host settings saved ✓', 'Réglages de l’hôte enregistrés ✓'],
  erased: ['Local game data erased', 'Données locales effacées'],
  finishTrade: ['Finish Your Trade', 'Terminer votre échange'],
  tradeBtn: ["Trade a Card", "Échanger une carte"],
  oneLeft: ["1 trade left", "1 échange restant"],
  tipBrowser: ["Tip: keep this page open in Safari or Chrome all party long.", "Astuce : gardez cette page ouverte dans Safari ou Chrome pendant toute la fête."],
  tipInstalled: ["Tip: use “Scan a Clue Card” or type the code here. The phone’s Camera app opens the browser, not this app.", "Astuce : utilisez « Scanner une carte-indice » ou tapez le code ici. L’appli Appareil photo ouvre le navigateur, pas cette appli."],
  hideTip: ['Hide tip', 'Masquer l’astuce'],
  yourCards: ['Your cards', 'Vos cartes'],
  need2: ["Collect 2 cards to unlock trading", "Récoltez 2 cartes pour débloquer l’échange"],
  finalShowdown: ["Showdown: Compare Hands", "Comparer les mains"],
  unlockSub: ["From a clue card or a Secret Dealer", "D’une carte-indice ou d’un croupier secret"],
  notQuitePin: ["That PIN isn’t right. Ask the Secret Dealer again.", "Ce NIP n’est pas bon. Redemandez-le au croupier secret."],
  unlockHelp: ["Find a printed clue card and type its secret word (or scan its QR). For a Secret Dealer, tap their row below.", "Trouvez une carte-indice imprimée et tapez son mot secret (ou scannez son code QR). Pour un croupier secret, appuyez sur sa ligne ci-dessous."],
  tapForPin: ["Tap here, then type their PIN", "Appuyez ici, puis tapez son NIP"],
  cancelOfferWarn: ["Cancel only if your partner hasn’t swapped yet. Tap again to cancel.", "Annulez seulement si votre partenaire n’a pas encore échangé. Appuyez de nouveau pour annuler."],
  bothOffered: ["Your partner also made an offer? One of you taps “Cancel this offer”, then “Accept a Trade”.", "Votre partenaire a aussi fait une offre ? L’un de vous appuie sur « Annuler cette offre », puis sur « Accepter un échange »."],
  undoWarn: ["Only if your partner’s phone showed an error.", "Seulement si le téléphone de votre partenaire affiche une erreur."],
  showMyReturn: ["Show My Return Code", "Montrer mon code de retour"],
  leaveWarn: ["Save your hand code first. This can’t be undone.", "Sauvegardez d’abord le code de votre main : impossible d’annuler."],
  wordLbl: ["Secret word", "Mot secret"],
  clueLbl: ["Clue printed on the card", "Indice imprimé sur la carte"],
  pinLbl: ["PIN (4 digits)", "NIP (4 chiffres)"],
  promptLbl: ["Reminder shown to players", "Consigne montrée aux joueurs"],
  appTitle: ["Family Poker Run", "Poker Run en famille"],
  dismiss: ["Dismiss", "Fermer"],
  scanOfferBtn: ["Scan their code", "Scanner son code"],
  scanReturnBtn: ["Scan their return code", "Scanner son code de retour"],
  scanMe: ["Or let them scan this", "Ou faites-le scanner"],
  scanOfferTitle: ["Scan the offer code", "Scanner le code d’offre"],
  scanReturnTitle: ["Scan the return code", "Scanner le code de retour"],
  scanCodePrompt: ["Point at the QR code on your partner’s phone", "Pointez vers le code QR sur le téléphone de votre partenaire"],
  notTradeCode: ["That isn’t a trade code. Try again or type it.", "Ce n’est pas un code d’échange. Réessayez ou tapez-le."],
  orType: ["…or type it:", "…ou tapez-le :"],
  previewTitle: ["If you make this swap", "Si vous faites cet échange"],
  previewGive: ["Without this card", "Sans cette carte"],
  yourHandNow: ["Your hand now", "Votre main maintenant"],
  better: ["Better hand", "Meilleure main"],
  worse: ["Weaker hand", "Main plus faible"],
  same: ["About the same", "À peu près pareil"],
  scoreChange: ["Score {a} → {b}", "Score {a} → {b}"],
  receipt: ["Trade receipt", "Reçu d’échange"],
  receiptHint: ["Both phones should show the same receipt.", "Les deux téléphones doivent afficher le même reçu."],
  tradeCompleteHand: ["Trade complete! You got the {card}. Your hand: {hand}", "Échange terminé ! Vous recevez : {card}. Votre main : {hand}"],
  masterPin: ["That’s the dealer’s own PIN. Ask the Secret Dealer for your personal code.", "C’est le NIP du croupier lui-même. Demandez au croupier secret votre code personnel."],
  showDealer: ["Show the dealer your name:", "Montrez votre nom au croupier :"],
  personalCodeHint: ["They’ll give you a code that only works for you.", "Il vous donnera un code qui ne fonctionne que pour vous."],
  imDealer: ["I’m a Secret Dealer", "Je suis un croupier secret"],
  dealerTitle: ["Secret Dealer mode", "Mode croupier secret"],
  dealerSub: ["Give players their personal codes", "Donner aux joueurs leur code personnel"],
  dealerIntro: ["Enter the PIN printed on your dealer card. Then type each player’s name (or scan it) to get their personal code.", "Entrez le NIP imprimé sur votre carte de croupier. Tapez ensuite le nom de chaque joueur (ou scannez-le) pour obtenir son code personnel."],
  dealerOwnPin: ["Your dealer PIN", "Votre NIP de croupier"],
  dealerYouAre: ["You are Secret Dealer {n}", "Vous êtes le croupier secret {n}"],
  scanPlayer: ["Scan the player’s name", "Scanner le nom du joueur"],
  scanPlayerPrompt: ["Point at the QR code on the player’s phone", "Pointez vers le code QR sur le téléphone du joueur"],
  notPlayerCode: ["That isn’t a player’s name code.", "Ce n’est pas le code d’un nom de joueur."],
  typeNameInstead: ["Type the name instead", "Taper le nom plutôt"],
  playerNameLbl: ["Player’s name", "Nom du joueur"],
  nameExactly: ["Spell it like on their phone. Capitals and accents don’t matter.", "Écrivez-le comme sur son téléphone. Majuscules et accents ne comptent pas."],
  codeFor: ["Code for {name}", "Code pour {name}"],
  whisperCode: ["Whisper it to them. It only works on their phone.", "Chuchotez-le-lui. Il ne fonctionne que sur son téléphone."],
  nextPlayer: ["Next player", "Joueur suivant"],
  dealerLock: ["Lock Dealer mode", "Verrouiller le mode croupier"],
  dealerShared: ["This party uses one PIN for everyone: just whisper the PIN on your dealer card.", "Cette fête utilise un seul NIP pour tout le monde : chuchotez simplement le NIP de votre carte de croupier."],
  dealerHowTo: ["Give each player their own code: open the game → ☰ → Secret Dealer mode, enter the PIN below once, then type the player’s name or scan it.", "Donnez à chaque joueur son propre code : ouvrez le jeu → ☰ → Mode croupier secret, entrez une fois le NIP ci-dessous, puis tapez le nom du joueur ou scannez-le."],
  keepPinSecret: ["Keep this PIN to yourself: players need their personal code, not this PIN.", "Gardez ce NIP pour vous : les joueurs ont besoin de leur code personnel, pas de ce NIP."],
  dealerModeLbl: ["How dealers give codes", "Comment les croupiers donnent les codes"],
  dealerModePersonal: ['Personal code for each player', 'Code personnel pour chaque joueur'],
  dealerModePersonalSub: ['Harder to cheat: dealers use Secret Dealer mode on their phone, and codes can’t be passed around.', 'Plus difficile de tricher : les croupiers utilisent le mode croupier sur leur téléphone, et les codes ne peuvent pas circuler.'],
  dealerModeShared: ['Same PIN for everyone (default)', 'Même NIP pour tout le monde (par défaut)'],
  dealerModeSharedSub: ['Simplest: dealers just whisper the PIN on their card. No phone needed.', 'Le plus simple : les croupiers chuchotent le NIP de leur carte. Pas besoin de téléphone.'],
  proofTitle: ["For the host", "Pour l’hôte"],
  proofHint: ["The host scans this to check your hand.", "L’hôte scanne ceci pour vérifier votre main."],
  checkTitle: ["Check hands & rank players", "Vérifier les mains et classer"],
  checkIntro: ["At the showdown, scan each player’s “For the host” QR code. The game re-checks their cards, matches trade receipts, and ranks everyone.", "À l’abattage, scannez le code QR « Pour l’hôte » de chaque joueur. Le jeu revérifie ses cartes, jumelle les reçus d’échange et classe tout le monde."],
  checkScan: ["Scan a player’s hand", "Scanner la main d’un joueur"],
  checkScanPrompt: ["Point at the “For the host” QR code on the showdown screen", "Pointez vers le code QR « Pour l’hôte » à l’écran d’abattage"],
  notHandCode: ["That isn’t a hand code. Scan the “For the host” QR.", "Ce n’est pas un code de main. Scannez le code QR « Pour l’hôte »."],
  checkPaste: ["…or paste a hand code", "…ou collez un code de main"],
  checkAdd: ["Add", "Ajouter"],
  badHand: ["That hand code isn’t valid.", "Ce code de main n’est pas valide."],
  checkOk: ["Cards check out", "Cartes vérifiées"],
  checkBad: ["Cards don’t add up: these aren’t the cards this name would draw", "Les cartes ne concordent pas : ce ne sont pas les cartes que ce nom aurait tirées"],
  checkJoins: ["Joined {n} times on this phone (new name = new cards?)", "Inscrit {n} fois sur ce téléphone (nouveau nom = nouvelles cartes ?)"],
  checkTradeWaiting: ["Trade with {name}: scan them to match the receipt", "Échange avec {name} : scannez cette personne pour jumeler le reçu"],
  checkTradeOk: ["Trade matched with {name} ✓", "Échange jumelé avec {name} ✓"],
  checkTradeBad: ["Trade receipt doesn’t match (traded more than once?)", "Le reçu d’échange ne concorde pas (plus d’un échange ?)"],
  checkClear: ["Clear the list", "Vider la liste"],
  checkClearConfirm: ["Tap again to clear", "Appuyez de nouveau pour vider"],
  dealerWrongPin: ["That isn’t a dealer PIN. Check your dealer card.", "Ce n’est pas un NIP de croupier. Vérifiez votre carte de croupier."],
  dealerCodeLbl: ["Your code from Dealer {n}", "Votre code du croupier {n}"],
  tradeIntroN: ["Stand next to another player. One of you offers a card, the other swaps one back. You get **{n} trades**, each with a **different** player.", "Placez-vous à côté d’un autre joueur. L’un offre une carte, l’autre en redonne une. Vous avez droit à **{n} échanges**, chacun avec un joueur **différent**."],
  manyLeft: ["{n} trades left", "{n} échanges restants"],
  noTradesLeft: ["You’ve used all your trades.", "Vous avez utilisé tous vos échanges."],
  tradeWith: ["With {name}: gave {gave}, got {got}", "Avec {name} : donné {gave}, reçu {got}"],
  partnerLbl: ["Who are you trading with?", "Avec qui échangez-vous ?"],
  needPartner: ["Type their name first.", "Tapez d’abord son nom."],
  selfTrade: ["That’s your own name! Trade with someone else.", "C’est votre propre nom ! Échangez avec quelqu’un d’autre."],
  samePartner: ["You already traded with {name}. Pick someone new!", "Vous avez déjà échangé avec {name}. Choisissez quelqu’un d’autre !"],
  tradesPerPlayer: ["Trades per player", "Échanges par joueur"],
  tradesPerPlayerHelp: ["Each trade must be with a different player. Save, then share the join link so phones pick it up.", "Chaque échange doit se faire avec un joueur différent. Enregistrez, puis partagez le lien pour que les téléphones le reçoivent."],
  helloTitle: ["Meet & Greet", "Faire connaissance"],
  helloIntro: ["Say hello to **{n} different players**: scan their hello QR (or type their name and hello code). Then you earn a **Joker**: swap one card for a new one from your deck.", "Dites bonjour à **{n} joueurs différents** : scannez leur code QR de bonjour (ou tapez leur nom et leur code). Vous gagnez alors un **Joker** : échangez une carte contre une nouvelle de votre paquet."],
  helloMine: ["My hello card: let others scan it", "Ma carte de bonjour : faites-la scanner"],
  helloCodeLbl: ["Hello code", "Code de bonjour"],
  helloProgress: ["Met {n} of {total} players", "{n} joueurs rencontrés sur {total}"],
  helloScan: ["Scan someone’s hello", "Scanner le bonjour de quelqu’un"],
  helloScanPrompt: ["Point at the hello QR on the other player’s phone", "Pointez vers le code QR de bonjour sur le téléphone de l’autre joueur"],
  notHelloCode: ["That isn’t a hello code. Ask them to open Meet & Greet.", "Ce n’est pas un code de bonjour. Demandez-lui d’ouvrir « Faire connaissance »."],
  helloType: ["…or type their name and hello code:", "…ou tapez son nom et son code de bonjour :"],
  helloAdd: ["Say hello", "Dire bonjour"],
  helloSelf: ["That’s you! Say hello to someone else.", "C’est vous ! Dites bonjour à quelqu’un d’autre."],
  helloAgain: ["You already said hello to {name}.", "Vous avez déjà dit bonjour à {name}."],
  helloBadCode: ["That hello code doesn’t match {name}. Check it with them.", "Ce code ne correspond pas à {name}. Vérifiez-le avec cette personne."],
  helloAdded: ["Hello, {name}! ({n}/{total})", "Bonjour, {name} ! ({n}/{total})"],
  jokerEarned: ["Joker earned! Open Meet & Greet to use it.", "Joker gagné ! Ouvrez Rencontres pour l’utiliser."],
  jokerReady: ["Joker!", "Joker !"],
  jokerTitle: ["Your Joker", "Votre Joker"],
  jokerHelp: ["Pick one card to throw away. You’ll get the next card from your own deck. One use only!", "Choisissez une carte à jeter. Vous recevrez la prochaine carte de votre paquet. Une seule fois !"],
  jokerUse: ["Use my Joker", "Utiliser mon Joker"],
  jokerUsedToast: ["Joker! {gave} out, {got} in.", "Joker ! {gave} part, {got} arrive."],
  jokerDone: ["Joker used: {gave} → {got}", "Joker utilisé : {gave} → {got}"],
  checkSamePartner: ["Traded twice with the same person", "A échangé deux fois avec la même personne"],
  checkBadHello: ["Meet & Greet codes don’t match", "Les codes de bonjour ne concordent pas"],
  checkJoker: ["Used their Meet & Greet Joker", "A utilisé son Joker"],
  revealBtn: ["Showdown reveal (for the TV)", "Dévoilement final (pour la télé)"],
  revealTitle: ["Showdown reveal", "Dévoilement final"],
  revealReady: ["Who won?", "Qui a gagné ?"],
  revealHint: ["{n} hands checked. Reveal them from last place to first.", "{n} mains vérifiées. Dévoilez-les de la dernière à la première place."],
  revealNext: ["Reveal next", "Dévoiler le suivant"],
  revealWinnerBtn: ["Reveal the winner!", "Dévoiler le gagnant !"],
  revealPlace: ["#{n}", "{n}e place"],
  revealWinner: ["Winner!", "Gagnant !"],
  revealTie: ["It’s a tie!", "Égalité !"],
  howTrade: ["How does trading work?", "Comment fonctionne un échange ?"],
  typeCodeInstead: ["Type the code instead", "Taper le code plutôt"],
  tradingWith: ["Trading with {name}", "Échange avec {name}"],
  jokerBlocked: ["The card in your open trade can’t be thrown away.", "La carte de votre échange en cours ne peut pas être jetée."],
  unknownPlayer: ["someone", "quelqu’un"],
};

export const _STRINGS = STRINGS; // for tests

/** Translate a key, filling {placeholders}. Falls back to English, then the key. */
export function tr(key, vars, lang = LANG) {
  const e = STRINGS[key];
  let s = e ? e[lang === 'fr' ? 1 : 0] ?? e[0] : key;
  if (vars) for (const k of Object.keys(vars)) s = s.split(`{${k}}`).join(String(vars[k]));
  if (lang === 'fr') s = s.replace(/ (?=[?!:;»])/g, '\u202F').replace(/« /g, '«\u202F');
  return s;
}

/** Default station names/prompts in both languages (host customisations are shown as typed). */
const DEFAULT_TEXT = {
  names: {
    en: ['Snack Station', 'Photo Wall', 'Couch Corner', 'Secret Dealer 1', 'Secret Dealer 2'],
    fr: ['Coin des collations', 'Mur de photos', 'Coin du divan', 'Croupier secret 1', 'Croupier secret 2'],
  },
  prompts: {
    en: [
      'Where do the crunchy treasures hide? Check the snack bowl!',
      'Look where the family memories hang on the wall.',
      'Peek where everyone naps on a lazy Sunday.',
      'Find the Secret Dealer and tell them your best joke for the PIN 🤡',
      'Find Secret Dealer #2 and give them a compliment (or a high-five!) for the PIN ✋',
    ],
    fr: [
      'Où se cachent les trésors croustillants ? Regardez près du bol de collations !',
      'Cherchez là où les souvenirs de famille sont accrochés au mur.',
      'Jetez un œil là où tout le monde fait la sieste le dimanche.',
      'Trouvez le croupier secret et racontez-lui votre meilleure blague pour obtenir son NIP 🤡',
      'Trouvez le croupier secret nº 2 et faites-lui un compliment (ou un high five !) pour obtenir son NIP ✋',
    ],
  },
};
export function stationName(i, lang = LANG) {
  return DEFAULT_TEXT.names[lang][i];
}
/** A station prompt in the current language, unless the host wrote a custom one. */
/** Undo display-only typography (narrow no-break spaces) so stored text compares cleanly. */
function plainText(t) {
  return String(t).replace(/\u202F/g, ' ');
}
function isDefaultPrompt(cfg, i) {
  const p = plainText(cfg.prompts[i]);
  return p === DEFAULT_TEXT.prompts.en[i] || p === DEFAULT_TEXT.prompts.fr[i];
}
export function stationPrompt(cfg, i, lang = LANG) {
  const out = isDefaultPrompt(cfg, i) ? DEFAULT_TEXT.prompts[lang][i] : cfg.prompts[i];
  return lang === 'fr' ? out.replace(/ (?=[?!:;»])/g, '\u202F') : out;
}

export function detectLang() {
  try {
    const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    return langs.some((l) => /^fr\b/i.test(l || '')) && /^fr\b/i.test(langs[0] || '') ? 'fr' : 'en';
  } catch {
    return 'en';
  }
}

/* =====================================================================
 * 1. PURE GAME LOGIC (exported for unit tests)
 * ===================================================================== */

export const SUITS = ['S', 'H', 'D', 'C'];
const RANK_CHARS = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const RANK_FROM_CHAR = Object.fromEntries(RANK_CHARS.map((c, i) => [c, i + 2]));
const RANK_I18N = {
  en: {
    word: { 14: 'Ace', 13: 'King', 12: 'Queen', 11: 'Jack' },
    plural: { 14: 'Aces', 13: 'Kings', 12: 'Queens', 11: 'Jacks' },
    suit: { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' },
  },
  fr: {
    word: { 14: 'as', 13: 'roi', 12: 'dame', 11: 'valet' },
    plural: { 14: 'as', 13: 'rois', 12: 'dames', 11: 'valets' },
    suit: { S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' },
  },
};

export const DEFAULT_SALT = 'FAMILY-POKER-2026';

export const DEFAULT_CONFIG = {
  words: ['SNACKS', 'PHOTOS', 'COUCH'],
  pins: ['1955', '2026'],
  names: DEFAULT_TEXT.names.en,
  prompts: DEFAULT_TEXT.prompts.en,
  salt: DEFAULT_SALT,
  baseUrl: '',
  dealerMode: 'shared', // 'shared' = one PIN for everyone; 'personal' = each player gets their own dealer code
  tradeLimit: 2, // trades per player, each with a different partner
};

export function cyrb128(str) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0, k; i < str.length; i++) {
    k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normalizeName(name) {
  return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function fullDeck() {
  const d = [];
  for (const s of SUITS) for (const r of RANK_CHARS) d.push(r + s);
  return d;
}

/** Deterministic, fair Fisher–Yates shuffle seeded by player name + salt. */
export function shuffledDeck(name, salt = DEFAULT_SALT) {
  const rand = mulberry32(cyrb128(normalizeName(name) + '|' + salt)[0]);
  const deck = fullDeck();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** Draw the next card from the player's own deck that they don't hold and never gave away. */
export function drawNext(player, salt = DEFAULT_SALT) {
  const deck = shuffledDeck(player.name, salt);
  let pos = player.deckPos || 0;
  const held = new Set([...(player.slots || []).filter(Boolean), ...(player.given || []), ...(player.discarded || [])]);
  while (pos < deck.length) {
    const c = deck[pos++];
    if (!held.has(c)) return { card: c, deckPos: pos };
  }
  return { card: null, deckPos: pos };
}

export function parseCard(id) {
  return { r: RANK_FROM_CHAR[id[0]], s: id[1] };
}
export function rankLabel(r) {
  return r === 10 ? '10' : RANK_CHARS[r - 2];
}
function rankWord(r, lang = LANG) {
  return RANK_I18N[lang].word[r] || String(r);
}
function rankPlural(r, lang = LANG) {
  return RANK_I18N[lang].plural[r] || (lang === 'fr' ? String(r) : `${r}s`);
}
/** French "de Rois" / "d’As" / "de 8". */
function deRank(r) {
  const p = rankPlural(r, 'fr');
  return /^[aeiou]/i.test(p) ? `d’${p}` : `de ${p}`;
}
/** French "à l’as" / "au roi" / "au 10". */
function auRank(r) {
  const w = rankWord(r, 'fr');
  return /^[aeiou]/i.test(w) ? `à l’${w}` : `au ${w}`;
}
export function cardName(id, lang = LANG) {
  const { r, s } = parseCard(id);
  if (lang === 'fr') {
    const n = `${rankWord(r, 'fr')} de ${RANK_I18N.fr.suit[s]}`;
    return n.charAt(0).toUpperCase() + n.slice(1); // "Dame de cœur"
  }
  return `${rankWord(r, 'en')} of ${RANK_I18N.en.suit[s]}`;
}

const CATEGORY_I18N = {
  en: ['High Card', 'One Pair', 'Two Pair', 'Three of a Kind', 'Straight', 'Flush', 'Full House', 'Four of a Kind', 'Straight Flush', 'Royal Flush'],
  fr: ['Carte haute', 'Paire', 'Double paire', 'Brelan', 'Quinte', 'Couleur', 'Full', 'Carré', 'Quinte flush', 'Quinte flush royale'],
};
export const CATEGORY_NAMES = CATEGORY_I18N.en;
export function categoryName(cat, lang = LANG) {
  return CATEGORY_I18N[lang][cat];
}

/** Localised names for made hands and draws (also used for 1–4 card hands). */
function madeTitle(kind, a, b, lang) {
  if (lang === 'fr') {
    switch (kind) {
      case 'royal':
        return 'Quinte flush royale';
      case 'sflush':
        return `Quinte flush ${auRank(a)}`;
      case 'quads':
        return `Carré ${deRank(a)}`;
      case 'full':
        return `Full aux ${rankPlural(a, 'fr')} par les ${rankPlural(b, 'fr')}`;
      case 'flush':
        return `Couleur ${auRank(a)}`;
      case 'straight':
        return `Quinte ${auRank(a)}`;
      case 'trips':
        return `Brelan ${deRank(a)}`;
      case 'twopair':
        return `Double paire, ${rankPlural(a, 'fr')} et ${rankPlural(b, 'fr')}`;
      case 'pair':
        return `Paire ${deRank(a)}`;
      case 'high':
        return `Carte haute\u202F: ${rankWord(a, 'fr')}`;
      case 'none':
        return 'Aucune carte';
      case 'flush4':
        return 'Presque une couleur (4 cartes)';
      case 'oesd':
        return 'Presque une quinte (2 façons)';
      case 'sdraw':
        return 'Presque une quinte';
      case 'flush3':
        return '3 cartes de même couleur';
      default:
        return '';
    }
  }
  switch (kind) {
    case 'royal':
      return 'Royal Flush';
    case 'sflush':
      return `Straight Flush, ${rankWord(a, 'en')} high`;
    case 'quads':
      return `Four of a Kind, ${rankPlural(a, 'en')}`;
    case 'full':
      return `Full House, ${rankPlural(a, 'en')} full of ${rankPlural(b, 'en')}`;
    case 'flush':
      return `Flush, ${rankWord(a, 'en')} high`;
    case 'straight':
      return `Straight, ${rankWord(a, 'en')} high`;
    case 'trips':
      return `Three of a Kind, ${rankPlural(a, 'en')}`;
    case 'twopair':
      return `Two Pair, ${rankPlural(a, 'en')} and ${rankPlural(b, 'en')}`;
    case 'pair':
      return `Pair of ${rankPlural(a, 'en')}`;
    case 'high':
      return `${rankWord(a, 'en')} High`;
    case 'none':
      return 'No cards yet';
    case 'flush4':
      return 'Almost a Flush (4 cards)';
    case 'oesd':
      return 'Almost a Straight (2 ways)';
    case 'sdraw':
      return 'Almost a Straight';
    case 'flush3':
      return '3 cards of one suit';
    default:
      return '';
  }
}

function groupRanks(ranks) {
  const counts = {};
  for (const r of ranks) counts[r] = (counts[r] || 0) + 1;
  return Object.entries(counts)
    .map(([r, n]) => ({ r: +r, n }))
    .sort((a, b) => b.n - a.n || b.r - a.r);
}

function straightHigh(ranks) {
  const u = [...new Set(ranks)].sort((a, b) => b - a);
  if (u.length !== 5) return 0;
  if (u[0] - u[4] === 4) return u[0];
  if (u.join(',') === '14,5,4,3,2') return 5;
  return 0;
}

/** Category + tiebreak key from 5 ranks and a flush flag. */
export function evalRanks(ranks, isFlush) {
  const g = groupRanks(ranks);
  const sh = straightHigh(ranks);
  const desc = [...ranks].sort((a, b) => b - a);
  if (sh && isFlush) return { cat: 8, key: [8, sh] };
  if (g[0].n === 4) return { cat: 7, key: [7, g[0].r, g[1].r] };
  if (g[0].n === 3 && g[1].n === 2) return { cat: 6, key: [6, g[0].r, g[1].r] };
  if (isFlush) return { cat: 5, key: [5, ...desc] };
  if (sh) return { cat: 4, key: [4, sh] };
  if (g[0].n === 3) return { cat: 3, key: [3, g[0].r, g[1].r, g[2].r] };
  if (g[0].n === 2 && g[1].n === 2) return { cat: 2, key: [2, g[0].r, g[1].r, g[2].r] };
  if (g[0].n === 2) return { cat: 1, key: [1, g[0].r, g[1].r, g[2].r, g[3].r] };
  return { cat: 0, key: [0, ...desc] };
}

function keyNum(key) {
  const k = [...key];
  while (k.length < 6) k.push(0);
  return k.reduce((n, x) => n * 15 + x, 0);
}

/** Every distinct 5-card hand class, ordered weakest → strongest (7,462 classes). */
const CLASS_INDEX = (() => {
  const keys = new Set();
  for (let a = 2; a <= 14; a++)
    for (let b = a; b <= 14; b++)
      for (let c = b; c <= 14; c++)
        for (let d = c; d <= 14; d++)
          for (let e = d; e <= 14; e++) {
            if (a === e) continue; // five of a kind is impossible
            const ranks = [a, b, c, d, e];
            keys.add(keyNum(evalRanks(ranks, false).key));
            if (a < b && b < c && c < d && d < e) keys.add(keyNum(evalRanks(ranks, true).key));
          }
  const sorted = [...keys].sort((x, y) => x - y);
  return { map: new Map(sorted.map((k, i) => [k, i])), count: sorted.length };
})();
export const HAND_CLASS_COUNT = CLASS_INDEX.count;

const CAT_KIND = ['high', 'pair', 'twopair', 'trips', 'straight', 'flush', 'full', 'quads', 'sflush', 'royal'];
function titleFor(cat, key, lang = LANG) {
  return madeTitle(CAT_KIND[cat], key[1], key[2], lang);
}

/** Official evaluation of a complete 5-card hand. Score 0–9999, unique per hand class. */
export function evaluate5(ids, lang = LANG) {
  const cards = ids.map(parseCard);
  const isFlush = cards.every((c) => c.s === cards[0].s);
  const { cat, key } = evalRanks(cards.map((c) => c.r), isFlush);
  const idx = CLASS_INDEX.map.get(keyNum(key));
  const score = Math.floor((idx * 9999) / (CLASS_INDEX.count - 1));
  const displayCat = cat === 8 && key[1] === 14 ? 9 : cat;
  return { cat: displayCat, title: titleFor(displayCat, key, lang), score, category: categoryName(displayCat, lang) };
}

/** Live label for 0–5 cards, e.g. "Pair of Queens" or "4-Card Flush Draw". */
export function describeHand(ids, lang = LANG) {
  const cards = ids.filter(Boolean);
  const T = (kind, a, b) => madeTitle(kind, a, b, lang);
  if (cards.length === 0) return { title: T('none'), cat: -1, made: false };
  if (cards.length === 5) {
    const e = evaluate5(cards, lang);
    return { title: e.title, cat: e.cat, made: e.cat >= 1, score: e.score };
  }
  const parsed = cards.map(parseCard);
  const ranks = parsed.map((c) => c.r);
  const g = groupRanks(ranks);
  if (g[0].n === 4) return { title: T('quads', g[0].r), cat: 7, made: true };
  if (g[0].n === 3) return { title: T('trips', g[0].r), cat: 3, made: true };
  if (g[0].n === 2 && g[1] && g[1].n === 2)
    return { title: T('twopair', g[0].r, g[1].r), cat: 2, made: true };
  if (g[0].n === 2) return { title: T('pair', g[0].r), cat: 1, made: true };
  const sameSuit = parsed.every((c) => c.s === parsed[0].s);
  if (cards.length === 4 && sameSuit) return { title: T('flush4'), cat: 0, made: false };
  if (cards.length === 4) {
    const u = [...ranks].sort((a, b) => b - a);
    const span = u[0] - u[3];
    if (span === 3 && u[0] < 14 && u[3] > 2) return { title: T('oesd'), cat: 0, made: false };
    const low = u.map((r) => (r === 14 ? 1 : r)).sort((a, b) => b - a);
    if (span <= 4 || low[0] - low[3] <= 4) return { title: T('sdraw'), cat: 0, made: false };
  }
  if (cards.length === 3 && sameSuit) return { title: T('flush3'), cat: 0, made: false };
  return { title: T('high', Math.max(...ranks)), cat: 0, made: false };
}

/** Which cards make up the hand (for gold highlights). */
export function keyCards(ids) {
  const cards = ids.filter(Boolean);
  if (cards.length === 5) {
    const { cat } = evaluate5(cards);
    if ([4, 5, 6, 8, 9].includes(cat)) return new Set(cards);
  }
  const g = groupRanks(cards.map((c) => parseCard(c).r)).filter((x) => x.n >= 2).map((x) => x.r);
  return new Set(cards.filter((c) => g.includes(parseCard(c).r)));
}

/* ---------- Trade codes: rank + suit + check digit ---------- */

function checkDigit(str) {
  return cyrb128(str)[1] % 10;
}
export function offerCode(card) {
  return card + checkDigit('OFFER|' + card);
}
export function returnCode(returnCard, offeredCard) {
  return returnCard + checkDigit('RETURN|' + returnCard + '|' + offeredCard);
}
export function formatCode(code) {
  return code ? `${code.slice(0, 2)}-${code.slice(2)}` : '';
}
/** Normalise what a player typed: case, dashes, spaces, "10" → T, suit symbols. */
export function normalizeCodeInput(input) {
  return String(input || '')
    .toUpperCase()
    .replace(/♠|♤/g, 'S')
    .replace(/♥|♡/g, 'H')
    .replace(/♦|♢/g, 'D')
    .replace(/♣|♧/g, 'C')
    .replace(/[\s\-_.·]/g, '')
    .replace(/^10/, 'T')
    .replace(/^0/, 'T');
}
function splitCode(input) {
  const s = normalizeCodeInput(input);
  if (!/^[2-9TJQKA][SHDC][0-9]$/.test(s)) return null;
  return { card: s.slice(0, 2), digit: +s[2] };
}
export function parseOfferCode(input) {
  const p = splitCode(input);
  if (!p || checkDigit('OFFER|' + p.card) !== p.digit) return null;
  return p.card;
}
export function parseReturnCode(input, offeredCard) {
  const p = splitCode(input);
  if (!p || checkDigit('RETURN|' + p.card + '|' + offeredCard) !== p.digit) return null;
  return p.card;
}

/* ---------- Base64url helpers (UTF-8 safe) ---------- */

function bytesToB64u(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64uToBytes(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* ---------- Host config sharing (?g=) ---------- */

const XOR_KEY = 'POKER-RUN';
function xorBytes(bytes) {
  return bytes.map((b, i) => b ^ XOR_KEY.charCodeAt(i % XOR_KEY.length));
}
export function isCustomConfig(cfg) {
  return (
    cfg.words.join('|') !== DEFAULT_CONFIG.words.join('|') ||
    cfg.pins.join('|') !== DEFAULT_CONFIG.pins.join('|') ||
    cfg.salt !== DEFAULT_CONFIG.salt ||
    (cfg.dealerMode || 'shared') !== DEFAULT_CONFIG.dealerMode ||
    (cfg.tradeLimit || 2) !== DEFAULT_CONFIG.tradeLimit ||
    cfg.prompts[3] !== DEFAULT_CONFIG.prompts[3] ||
    cfg.prompts[4] !== DEFAULT_CONFIG.prompts[4]
  );
}
export function encodeConfig(cfg) {
  const o = { w: cfg.words, p: cfg.pins, s: cfg.salt };
  if (cfg.dealerMode === 'personal') o.m = 'p';
  if ((cfg.tradeLimit || 2) !== 2) o.t = cfg.tradeLimit;
  if (cfg.prompts[3] !== DEFAULT_CONFIG.prompts[3] || cfg.prompts[4] !== DEFAULT_CONFIG.prompts[4])
    o.d = [cfg.prompts[3], cfg.prompts[4]];
  return bytesToB64u(xorBytes(new TextEncoder().encode(JSON.stringify(o))));
}
export function decodeConfig(str, base = DEFAULT_CONFIG) {
  try {
    const o = JSON.parse(new TextDecoder().decode(xorBytes(b64uToBytes(str))));
    if (!Array.isArray(o.w) || o.w.length !== 3 || !Array.isArray(o.p) || o.p.length !== 2) return null;
    if (!o.w.every((w) => typeof w === 'string' && w.trim())) return null;
    if (!o.p.every((p) => /^\d{4}$/.test(p))) return null;
    const prompts = [...base.prompts];
    if (Array.isArray(o.d) && o.d.length === 2) {
      prompts[3] = String(o.d[0]);
      prompts[4] = String(o.d[1]);
    }
    return { words: o.w.map(String), pins: o.p.map(String), salt: String(o.s || DEFAULT_SALT), prompts, dealerMode: o.m === 'p' ? 'personal' : 'shared', tradeLimit: [1, 2, 3].includes(o.t) ? o.t : 2 };
  } catch {
    return null;
  }
}

/* ---------- Station matching ---------- */

export function normalizeWord(s) {
  return String(s || '').trim().toUpperCase().replace(/\s+/g, '');
}
export const MASTER_PIN = -2;
/** Returns station index 0–4, -1 for no match, or MASTER_PIN when a dealer's own PIN is typed in personal mode. */
export function matchStation(input, cfg, playerName = '') {
  const w = normalizeWord(input);
  if (!w) return -1;
  for (let i = 0; i < 3; i++) if (w === normalizeWord(cfg.words[i])) return i;
  if (/^\d{4}$/.test(w)) {
    if (cfg.dealerMode !== 'personal') {
      for (let j = 0; j < 2; j++) if (w === cfg.pins[j]) return 3 + j;
    } else {
      if (playerName) for (let j = 0; j < 2; j++) if (w === dealerCode(j, playerName, cfg)) return 3 + j;
      if (cfg.pins.includes(w)) return MASTER_PIN;
    }
  }
  return -1;
}

/** Turn a scanned QR payload into { code, g }: a game URL (?code=&g=) or a bare word/PIN. */
export function codeFromScan(text) {
  const t = String(text || '').trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) {
    try {
      const u = new URL(t);
      const code = u.searchParams.get('code');
      const g = u.searchParams.get('g');
      if (code) return { code: normalizeWord(code), g: g || null };
      if (g) return { code: null, g };
    } catch {
      /* not a URL after all */
    }
    return null;
  }
  const w = normalizeWord(t);
  return /^[A-Z0-9]{2,16}$/.test(w) ? { code: w, g: null } : null;
}

/* ---------- Fair play: dealer codes, trade receipts, QR payloads, hand check ---------- */

/** Name as the dealer might type it: case, spaces and accents don't matter ("Pépère" = "pepere"). */
export function dealerName(name) {
  return normalizeName(name)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}
/** A dealer's personal 4-digit code for one player (never equal to the dealer's own PIN). */
export function dealerCode(j, name, cfg) {
  let n = cyrb128(`DEALER|${j}|${dealerName(name)}|${cfg.pins[j]}|${cfg.salt}`)[3] % 10000;
  let code = String(n).padStart(4, '0');
  while (cfg.pins.includes(code)) {
    n = (n + 1) % 10000;
    code = String(n).padStart(4, '0');
  }
  return code;
}
/** Short code both trading phones show; the host matches them in pairs. */
export function tradeReceipt(offeredCard, returnedCard) {
  return cyrb128(`RECEIPT|${offeredCard}|${returnedCard}`)[0].toString(36).toUpperCase().padStart(4, '0').slice(-4);
}

const QR_PREFIX = { offer: 'POKERRUN-OFFER:', return: 'POKERRUN-RETURN:', player: 'POKERRUN-PLAYER:', hand: 'POKERRUN-HAND:', hello: 'POKERRUN-HELLO:' };
export function qrPayload(kind, value) {
  return QR_PREFIX[kind] + value;
}
/** "code|name" pieces used in trade and hello QR codes. */
export function packParts(...parts) {
  return parts.map((x) => encodeURIComponent(String(x ?? ''))).join('|');
}
export function unpackParts(value) {
  return String(value || '')
    .split('|')
    .map((x) => {
      try {
        return decodeURIComponent(x);
      } catch {
        return x;
      }
    });
}
/** Read one of our QR payloads; returns the value or null. Also accepts a bare value for codes. */
export function readQr(kind, text) {
  const t = String(text || '').trim();
  if (t.startsWith(QR_PREFIX[kind])) return t.slice(QR_PREFIX[kind].length);
  if (kind === 'hand' && /^PR1-/i.test(t)) return t;
  if ((kind === 'offer' || kind === 'return') && /^[0-9A-Z]{2,3}[-\s]?\d$/i.test(t)) return t;
  return null;
}

/** Hello code a player shows at Meet & Greet; proves you actually met them (host can re-check it). */
export function helloCode(name, salt = DEFAULT_SALT) {
  return cyrb128(`HELLO|${dealerName(name)}|${salt}`)[2].toString(36).toUpperCase().padStart(4, '0').slice(-4);
}
export const HELLOS_FOR_JOKER = 3;

/** Bring older saved hands (single `trade` object) up to the multi-trade shape. */
export function normalizePlayer(p) {
  if (!p) return p;
  const out = { given: [], deckPos: 0, discarded: [], met: [], joker: null, ...p };
  const legacy = out.trade || {};
  if (!Array.isArray(out.trades) || (!out.trades.length && legacy.used && legacy.got)) {
    const t = legacy;
    out.trades = t.used && t.got ? [{ role: t.role || 'A', partner: t.partner || '', gave: t.gave, got: t.got, receipt: t.receipt || tradeReceipt(t.role === 'B' ? t.got : t.gave, t.role === 'B' ? t.gave : t.got) }] : [];
    out.trade = t.offer ? { offer: t.offer } : t.used && t.role === 'B' && t.returnCode && !t.bDone ? { pending: { returnCode: t.returnCode, receipt: t.receipt, gave: t.gave, got: t.got, slot: t.slot, partner: '' } } : {};
  }
  if (!out.trade || typeof out.trade !== 'object') out.trade = {};
  return out;
}

/**
 * Recompute a hand from the player's own shuffled deck. Every card the player ever held
 * (hand + traded away + discarded with the Joker) must come from their deck in draw order,
 * or from a trade. Also checks the number of trades, distinct partners and Meet & Greet codes.
 */
export function verifyHand(p0, salt = DEFAULT_SALT, tradeLimit = 2) {
  const p = normalizePlayer(p0);
  const problems = [];
  const deck = shuffledDeck(p.name, salt);
  const pos = Number(p.deckPos) || 0;
  if (pos < 0 || pos > 52) problems.push('deck');
  const early = new Set(deck.slice(0, pos));
  const slots = (p.slots || []).filter(Boolean);
  const holdings = [...slots, ...(p.given || []), ...(p.discarded || [])];
  const count = (arr) => arr.reduce((m, c) => m.set(c, (m.get(c) || 0) + 1), new Map());
  const held = count(holdings);
  const received = count(p.trades.map((t) => t.got));
  for (const [c, n] of held) if (n > (early.has(c) ? 1 : 0) + (received.get(c) || 0)) problems.push('cards');
  for (const c of early) if (!held.has(c)) problems.push('cards'); // a card drawn from the deck that vanished
  if (new Set(slots).size !== slots.length) problems.push('cards');
  if ((p.given || []).length !== p.trades.length) problems.push('cards');
  if (p.trades.length > tradeLimit) problems.push('trades');
  const partners = p.trades.map((t) => dealerName(t.partner || '')).filter(Boolean);
  if (new Set(partners).size !== partners.length) problems.push('partners');
  const met = p.met || [];
  const metNames = met.map((m) => dealerName(m.n));
  if (met.some((m) => m.c !== helloCode(m.n, salt)) || new Set(metNames).size !== metNames.length || metNames.includes(dealerName(p.name)))
    problems.push('met');
  if ((p.discarded || []).length > 1 || ((p.discarded || []).length && met.length < HELLOS_FOR_JOKER)) problems.push('joker');
  return { ok: problems.length === 0, problems: [...new Set(problems)] };
}

/* ---------- Backup / restore save string ---------- */

function chk(str) {
  return (cyrb128('SAVE|' + str)[2] % 1296).toString(36).toUpperCase().padStart(2, '0');
}
export function newPlayer(name, avatar) {
  return {
    name: String(name).trim().slice(0, 24),
    avatar,
    slots: [null, null, null, null, null],
    deckPos: 0,
    given: [],
    trade: {},
    trades: [],
    met: [],
    discarded: [],
    showdownSeen: false,
  };
}
function compactTrade(t) {
  if (!t) return {};
  if (t.offer) return { offer: t.offer };
  if (t.pending) return { pending: { ...t.pending, before: undefined } };
  return {};
}
export function encodeSave(player, cfg) {
  const o = {
    v: 1,
    n: player.name,
    a: player.avatar,
    s: player.slots.map((c) => c || '--').join(''),
    p: player.deckPos,
    g: (player.given || []).join(''),
    t: compactTrade(player.trade),
    x: player.trades || [],
  };
  if ((player.discarded || []).length) o.d = player.discarded.join('');
  if ((player.met || []).length) o.m = player.met;
  if (player.joinNo > 1) o.j = player.joinNo;
  if (cfg && isCustomConfig(cfg)) o.c = encodeConfig(cfg);
  const body = bytesToB64u(new TextEncoder().encode(JSON.stringify(o)));
  return `PR1-${body}-${chk(body)}`;
}
export function decodeSave(str) {
  const m = String(str || '').replace(/\s+/g, '').match(/^PR1-([A-Za-z0-9_-]+)-([A-Z0-9]{2})$/i);
  if (!m || chk(m[1]) !== m[2].toUpperCase()) return null;
  try {
    const o = JSON.parse(new TextDecoder().decode(b64uToBytes(m[1])));
    if (o.v !== 1 || typeof o.n !== 'string' || typeof o.s !== 'string' || o.s.length !== 10) return null;
    const valid = new Set(fullDeck());
    const slots = [];
    for (let i = 0; i < 5; i++) {
      const c = o.s.slice(i * 2, i * 2 + 2);
      if (c === '--') slots.push(null);
      else if (valid.has(c)) slots.push(c);
      else return null;
    }
    const given = (o.g || '').match(/.{2}/g) || [];
    const player = {
      name: o.n,
      avatar: o.a || '🙂',
      slots,
      deckPos: Number(o.p) || 0,
      given: given.filter((c) => valid.has(c)),
      trade: o.t && typeof o.t === 'object' ? o.t : {},
      showdownSeen: slots.every(Boolean),
      joinNo: Number(o.j) || 1,
      discarded: ((o.d || '').match(/.{2}/g) || []).filter((c) => valid.has(c)),
      met: Array.isArray(o.m) ? o.m.filter((m) => m && typeof m.n === 'string') : [],
    };
    if (Array.isArray(o.x)) player.trades = o.x.filter((t) => t && valid.has(t.got) && valid.has(t.gave));
    return { player: normalizePlayer(player), config: o.c ? decodeConfig(o.c) : null };
  } catch {
    return null;
  }
}

/* =====================================================================
 * 2. BROWSER HELPERS (storage, confetti bus, platform detection)
 * ===================================================================== */

const KEY_PLAYER = 'pokerrun.player.v1';
const KEY_CONFIG = 'pokerrun.config.v1';
const KEY_PENDING = 'pokerrun.pendingCode';
const KEY_BANNER = 'pokerrun.bannerHidden';
const KEY_LANG = 'pokerrun.lang';
const KEY_JOINS = 'pokerrun.joins';

const store = (() => {
  let ok = false;
  const mem = {};
  try {
    const k = '__pr_test__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    ok = true;
  } catch {
    ok = false;
  }
  return {
    ok,
    get(k) {
      try {
        if (ok) return window.localStorage.getItem(k);
      } catch {
        /* fall through */
      }
      return k in mem ? mem[k] : null;
    },
    set(k, v) {
      mem[k] = v;
      try {
        if (ok) window.localStorage.setItem(k, v);
      } catch {
        /* storage full or blocked: memory copy still works */
      }
    },
    del(k) {
      delete mem[k];
      try {
        if (ok) window.localStorage.removeItem(k);
      } catch {
        /* ignore */
      }
    },
  };
})();

function sessionGet(k) {
  try {
    return window.sessionStorage.getItem(k);
  } catch {
    return null;
  }
}
function sessionSet(k, v) {
  try {
    window.sessionStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
}

function loadConfig() {
  try {
    const raw = store.get(KEY_CONFIG);
    if (raw) {
      const c = JSON.parse(raw);
      // Settings saved before v2 defaulted dealers to personal codes; the default is now one shared PIN.
      if (c.v !== 2) delete c.dealerMode;
      return {
        ...DEFAULT_CONFIG,
        ...c,
        names: DEFAULT_CONFIG.names,
        prompts: Array.isArray(c.prompts) && c.prompts.length === 5 ? c.prompts : DEFAULT_CONFIG.prompts,
      };
    }
  } catch {
    /* ignore corrupt config */
  }
  return { ...DEFAULT_CONFIG };
}
function loadPlayer() {
  try {
    const raw = store.get(KEY_PLAYER);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || !Array.isArray(p.slots) || p.slots.length !== 5) return null;
    return normalizePlayer(p);
  } catch {
    return null;
  }
}

function isInAppBrowser() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|Twitter|MicroMessenger|; wv\)|GSA\/|LinkedInApp|Pinterest/i.test(ua);
}

export function isStandalone() {
  try {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  } catch {
    return false;
  }
}
function isIOS() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function isIOSSafari() {
  const ua = navigator.userAgent || '';
  return isIOS() && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua) && !isInAppBrowser();
}

/** Install state: Chrome/Android's deferred prompt (captured early in main.jsx) + installed flag. */
function useInstall() {
  const [evt, setEvt] = useState(() => (typeof window !== 'undefined' ? window.__pokerRunInstallPrompt || null : null));
  const [installed, setInstalled] = useState(isStandalone);
  useEffect(() => {
    const onBip = () => setEvt(window.__pokerRunInstallPrompt || null);
    const onInstalled = () => {
      setInstalled(true);
      setEvt(null);
    };
    window.addEventListener('pokerrun:installprompt', onBip);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('pokerrun:installprompt', onBip);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);
  const promptInstall = async () => {
    if (!evt) return false;
    try {
      evt.prompt();
      const choice = await evt.userChoice;
      window.__pokerRunInstallPrompt = null;
      setEvt(null);
      return choice && choice.outcome === 'accepted';
    } catch {
      return false;
    }
  };
  return { installed, canPrompt: !!evt, promptInstall };
}

const confettiListeners = new Set();
export function fireConfetti(power = 1) {
  confettiListeners.forEach((f) => f(power));
}
function buzz(ms = 40) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    /* unsupported (iOS) */
  }
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall back below */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.fontSize = '16px';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function defaultBaseUrl() {
  if (typeof window === 'undefined') return '';
  return window.location.origin + window.location.pathname;
}

/* =====================================================================
 * 3. VISUAL BUILDING BLOCKS
 * ===================================================================== */

const SUIT_PATHS = {
  H: 'M50 90C22 68 5 51 5 31 5 16 17 6 30 6c9 0 16 5 20 13 4-8 11-13 20-13 13 0 25 10 25 25 0 20-17 37-45 59z',
  D: 'M50 3 88 50 50 97 12 50z',
  S: 'M50 5C37 26 8 40 8 61c0 13 10 22 22 22 7 0 13-3 17-8-1 9-5 15-12 20h30c-7-5-11-11-12-20 4 5 10 8 17 8 12 0 22-9 22-22C92 40 63 26 50 5z',
};

export function SuitIcon({ suit, className = 'w-4 h-4' }) {
  const red = suit === 'H' || suit === 'D';
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" focusable="false">
      <g fill={red ? '#c4202f' : '#1b1b1f'}>
        {suit === 'C' ? (
          <>
            <circle cx="50" cy="28" r="20" />
            <circle cx="27" cy="57" r="20" />
            <circle cx="73" cy="57" r="20" />
            <circle cx="50" cy="52" r="12" />
            <path d="M45 52c0 20-5 33-14 43h38c-9-10-14-23-14-43z" />
          </>
        ) : (
          <path d={SUIT_PATHS[suit]} />
        )}
      </g>
    </svg>
  );
}

const CARD_SIZES = {
  xs: { corner: 'text-[11px] leading-none', cs: 'w-2 h-2', center: 'w-4 h-4', face: 'text-sm', ring: '', pad: 'p-[3px]', round: 'rounded-[5px]' },
  sm: { corner: 'text-sm leading-none', cs: 'w-3 h-3', center: 'w-6 h-6 sm:w-9 sm:h-9', face: 'text-lg sm:text-2xl', ring: 'w-[50%]', pad: 'p-1', round: 'rounded-lg' },
  md: { corner: 'text-xl leading-none', cs: 'w-3.5 h-3.5', center: 'w-10 h-10', face: 'text-2xl', ring: 'w-[52%]', pad: 'p-1.5', round: 'rounded-xl' },
  lg: { corner: 'text-2xl leading-none', cs: 'w-5 h-5', center: 'w-16 h-16', face: 'text-5xl', ring: 'w-[56%]', pad: 'p-2.5', round: 'rounded-2xl' },
};

/** Ivory card face. Fills its parent; give the parent an aspect ratio. */
export function CardFace({ card, size = 'md', highlight = false }) {
  const { r, s } = parseCard(card);
  const z = CARD_SIZES[size];
  const red = s === 'H' || s === 'D';
  const ink = red ? 'text-suitred' : 'text-ink';
  const isFace = r >= 11 && r <= 13;
  const corner = (
    <>
      <span className={`${z.corner} font-black tracking-[-0.04em]`}>{rankLabel(r)}</span>
      <SuitIcon suit={s} className={`${z.cs} mt-[2px]`} />
    </>
  );
  return (
    <div
      className={`ivory-card relative w-full h-full ${z.round} ${z.pad} select-none font-display ${highlight ? 'gold-ring' : 'shadow-[0_4px_14px_rgba(0,0,0,0.35)]'}`}
      role="img"
      aria-label={cardName(card)}
    >
      <div className={`absolute top-[5%] left-[7%] flex flex-col items-center ${ink}`}>{corner}</div>
      <div className={`absolute bottom-[5%] right-[7%] flex flex-col items-center rotate-180 ${ink}`}>{corner}</div>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {isFace ? (
          // Court cards: the letter in a gold ring, suit beneath, so K/Q/J read differently from aces and pips.
          <div className={`${z.ring ? `${z.ring} aspect-square rounded-full ring-2 ring-gold-500/70 bg-gold-300/15` : ''} flex flex-col items-center justify-center ${ink}`}>
            <span className={`${z.face} font-black leading-none`}>{rankLabel(r)}</span>
            <SuitIcon suit={s} className={`${z.cs} mt-0.5`} />
          </div>
        ) : (
          <SuitIcon suit={s} className={z.center} />
        )}
      </div>
    </div>
  );
}

function CardBack({ station, size = 'md' }) {
  const big = size === 'md' || size === 'lg';
  return (
    <div className="card-back-pattern relative w-full h-full rounded-xl shadow-[0_4px_14px_rgba(0,0,0,0.4)] ring-2 ring-ivory-100/80 flex items-center justify-center select-none">
      <div className="absolute inset-[7%] rounded-lg border-2 border-gold-400/70" />
      <div className="relative flex flex-col items-center text-ivory-50 font-display">
        <Lock className={big ? 'w-5 h-5 mb-1 opacity-90' : 'w-3 h-3 opacity-90'} />
        {big && <span className="text-xs uppercase tracking-[0.18em] opacity-90">Station</span>}
        <span className={`${big ? 'text-3xl' : 'text-base'} font-black leading-none gold-text`}>{station}</span>
      </div>
    </div>
  );
}

/** A 3D flipping slot: back shows station number, front shows the card. */
function CardSlot({ station, card, revealed, highlight, size = 'md' }) {
  const flipped = !!card && revealed;
  return (
    <div className="card-scene aspect-[5/7] w-full" data-testid={`slot-${station}`} data-card={card || ''}>
      <div className={`card-inner ${flipped ? 'is-flipped' : ''}`}>
        <div className="card-face card-back">
          <CardBack station={station} size={size} />
        </div>
        <div className="card-face card-front">{card ? <CardFace card={card} size={size} highlight={highlight} /> : null}</div>
      </div>
    </div>
  );
}

function MiniHand({ cards, size = 'xs', width = 'w-9' }) {
  return (
    <div className="flex gap-1">
      {cards.map((c) => (
        <div key={c} className={`${width} aspect-[5/7]`}>
          <CardFace card={c} size={size} />
        </div>
      ))}
    </div>
  );
}

function QRCodeSVG({ text, className = 'w-32 h-32' }) {
  const { path, n } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < count; r++)
      for (let c = 0; c < count; c++) if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
    return { path: d, n: count + 8 };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className={className} shapeRendering="crispEdges" role="img" aria-label="QR code">
      <rect width={n} height={n} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}

function ConfettiCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let parts = [];
    let raf = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    const colors = ['#efc75e', '#f7dc8b', '#fffdf7', '#c4202f', '#1fa06f', '#d4a63a'];
    const tick = () => {
      const W = window.innerWidth;
      const H = window.innerHeight;
      ctx.clearRect(0, 0, W, H);
      parts = parts.filter((p) => p.life > 0 && p.y < H + 40);
      for (const p of parts) {
        p.vy += 0.16;
        p.vx *= 0.99;
        p.vy *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life -= 1;
        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life / 30);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.rot * 2));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      raf = parts.length ? requestAnimationFrame(tick) : 0;
    };
    const burst = (power) => {
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const W = window.innerWidth;
      const H = window.innerHeight;
      const n = Math.round((reduce ? 25 : 90) * power);
      const origins =
        power > 1.5
          ? [
              { x: 0, y: H * 0.85, ang: -Math.PI / 3 },
              { x: W, y: H * 0.85, ang: (-2 * Math.PI) / 3 },
              { x: W / 2, y: H * 0.35, ang: -Math.PI / 2 },
            ]
          : [{ x: W / 2, y: H * 0.38, ang: -Math.PI / 2 }];
      for (const o of origins)
        for (let i = 0; i < n / origins.length; i++) {
          const spread = power > 1.5 ? 0.6 : Math.PI;
          const a = o.ang + (Math.random() - 0.5) * spread;
          const sp = 4 + Math.random() * (power > 1.5 ? 11 : 7);
          parts.push({
            x: o.x,
            y: o.y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            w: 6 + Math.random() * 6,
            h: 8 + Math.random() * 8,
            rot: Math.random() * Math.PI,
            vr: (Math.random() - 0.5) * 0.3,
            color: colors[(Math.random() * colors.length) | 0],
            life: 140 + Math.random() * 80,
          });
        }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    confettiListeners.add(burst);
    return () => {
      confettiListeners.delete(burst);
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[100]" style={{ width: '100vw', height: '100vh' }} />;
}

/**
 * One hook for every overlay (sheet, showdown, scanner):
 * - Back button / iOS swipe-back closes the TOP overlay instead of leaving the game
 *   (all open overlays share one history entry; closing from the UI pops it again),
 * - focus moves in, Tab stays inside, Escape closes the top overlay, focus is restored.
 */
const overlayStack = [];
let selfPops = 0; // popstates caused by our own history.back(), to ignore exactly once each
let popListening = false;
function listenForBack() {
  if (popListening) return;
  popListening = true;
  // One listener for the whole app: Back closes only the top overlay.
  window.addEventListener('popstate', () => {
    if (selfPops > 0) {
      selfPops -= 1;
      return;
    }
    const top = overlayStack[overlayStack.length - 1];
    if (top) top.onBack();
  });
}
function useOverlay(open, onClose, rootRef, initialRef) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    listenForBack();
    let closedByBack = false;
    const token = {
      onBack: () => {
        closedByBack = true;
        if (closeRef.current) closeRef.current();
      },
    };
    overlayStack.push(token);
    const isTop = () => overlayStack[overlayStack.length - 1] === token;
    try {
      if (!(window.history.state && window.history.state.pokerRunOverlay)) window.history.pushState({ pokerRunOverlay: true }, '');
    } catch {
      /* ignore */
    }
    const prev = document.activeElement;
    const el = rootRef && rootRef.current;
    const first = initialRef && initialRef.current;
    // Don't auto-focus text inputs (that would pop the phone keyboard unasked).
    if (first || el) (first || el).focus({ preventScroll: true });
    const onKey = (e) => {
      if (!isTop()) return;
      if (e.key === 'Escape') {
        if (closeRef.current) closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !el) return;
      const items = [...el.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),textarea,select,[tabindex]:not([tabindex="-1"])')].filter(
        (n) => n.offsetParent !== null
      );
      if (!items.length) return;
      const a = items[0];
      const z = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === a || document.activeElement === el)) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && document.activeElement === z) {
        e.preventDefault();
        a.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const i = overlayStack.indexOf(token);
      if (i >= 0) overlayStack.splice(i, 1);
      if (prev && prev.focus && document.contains(prev)) prev.focus({ preventScroll: true });
      if (closedByBack) {
        // Back used up the shared entry: re-arm it for any overlay still open underneath.
        if (overlayStack.length) {
          try {
            window.history.pushState({ pokerRunOverlay: true }, '');
          } catch {
            /* ignore */
          }
        }
        return;
      }
      // Wait a tick: if another overlay opened in the same update (e.g. scanner → code sheet), keep the entry for it.
      setTimeout(() => {
        if (overlayStack.length === 0 && window.history.state && window.history.state.pokerRunOverlay) {
          selfPops += 1;
          window.history.back();
        }
      }, 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}

/** Stop the page behind an overlay from scrolling (html *and* body, for iOS). */
function useScrollLock(open) {
  useEffect(() => {
    if (!open) return undefined;
    const h = document.documentElement.style.overflow;
    const b = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = h;
      document.body.style.overflow = b;
    };
  }, [open]);
}

/** Keep a focused field visible above the on-screen keyboard. */
function keepFieldVisible(e) {
  const t = e.target;
  if (!t || !/^(INPUT|TEXTAREA)$/.test(t.tagName)) return;
  setTimeout(() => {
    try {
      t.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch {
      /* ignore */
    }
  }, 300);
}

function Modal({ open, onClose, title, icon, children, testId }) {
  const panelRef = useRef(null);
  useScrollLock(open);
  useOverlay(open, onClose, panelRef);
  if (!open) return null;
  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60"
      onClick={(e) => e.target === e.currentTarget && onClose && onClose()}
      data-testid={testId}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onFocus={keepFieldVisible}
        className="modal-panel pop-in w-full sm:max-w-md overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-felt-900 border-t-2 sm:border-2 border-gold-500/70 text-ivory-50 safe-bottom outline-none"
      >
        <div className="sticky top-0 z-10 flex items-center gap-2 px-4 pt-4 pb-3 bg-felt-800 border-b border-white/10">
          {icon}
          <h2 className="flex-1 font-display text-xl font-black leading-tight">{title}</h2>
          {onClose && (
            <button onClick={onClose} aria-label={tr('close')} className="btn-press w-12 h-12 -mr-2 shrink-0 rounded-full flex items-center justify-center hover:bg-white/10">
              <X className="w-6 h-6" />
            </button>
          )}
        </div>
        <div className="px-4 pt-4 pb-4">{children}</div>
      </div>
    </div>
  );
}

function BigButton({ children, onClick, variant = 'gold', disabled, className = '', testId, type = 'button' }) {
  const styles = {
    gold: 'bg-gradient-to-b from-gold-300 via-gold-400 to-gold-600 text-felt-950 shadow-[0_6px_0_#7a5a17,0_10px_20px_rgba(0,0,0,0.35)] active:translate-y-[4px] active:shadow-[0_2px_0_#7a5a17]',
    ivory: 'bg-ivory-50 text-felt-900 shadow-[0_5px_0_#c9bf9f,0_10px_18px_rgba(0,0,0,0.3)] active:translate-y-[3px] active:shadow-[0_2px_0_#c9bf9f]',
    ghost: 'bg-white/10 text-ivory-50 border-2 border-white/30 active:bg-white/20',
    red: 'bg-gradient-to-b from-red-600 to-red-800 text-white shadow-[0_5px_0_#5a0d14] active:translate-y-[3px] active:shadow-[0_2px_0_#5a0d14]',
  };
  // Disabled: a clearly "not yet" dashed outline instead of a muddy faded primary.
  const off = 'bg-none bg-white/5 text-ivory-100/90 border-2 border-dashed border-white/35 shadow-none';
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      data-testid={testId}
      className={`btn-press relative w-full min-h-[58px] px-5 py-3 rounded-2xl font-bold text-lg flex items-center justify-center gap-2 transition-all disabled:pointer-events-none ${disabled ? off : styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

/** Renders **bold** and [[slot]] markers from translated strings. */
function Rich({ text, slots = {} }) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|\[\[\w+\]\])/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) return <b key={i}>{part.slice(2, -2)}</b>;
        if (/^\[\[\w+\]\]$/.test(part)) return <React.Fragment key={i}>{slots[part.slice(2, -2)] || null}</React.Fragment>;
        return part;
      })}
    </>
  );
}

function LangToggle({ lang, onChange, className = '' }) {
  return (
    <div role="group" aria-label={tr('language')} className={`inline-flex gap-1 rounded-full bg-black/25 border border-white/20 p-0.5 ${className}`}>
      {[
        ['en', 'EN', 'English'],
        ['fr', 'FR', 'Français'],
      ].map(([l, short, full]) => (
        <button
          key={l}
          type="button"
          lang={l}
          onClick={() => onChange(l)}
          aria-pressed={lang === l}
          aria-label={full}
          data-testid={`lang-${l}`}
          className={`btn-press min-w-[56px] min-h-[48px] px-3 rounded-full font-bold text-base ${lang === l ? 'bg-gold-400 text-felt-950' : 'text-ivory-100/90'}`}
        >
          {short}
        </button>
      ))}
    </div>
  );
}

const inputCls =
  'w-full min-h-[56px] rounded-2xl bg-ivory-50 text-ink px-4 text-xl font-bold tracking-wider placeholder:text-ink/75 placeholder:font-normal placeholder:tracking-normal outline-none ring-2 ring-transparent focus:ring-4 focus:ring-gold-300';

/** Always-mounted live region at the bottom (so screen readers announce it and it never covers headers). */
function Toast({ toast, onDismiss }) {
  const tone =
    toast && toast.tone === 'bad'
      ? 'bg-red-800 text-white border-2 border-red-300/70'
      : toast && toast.tone === 'info'
        ? 'bg-felt-950 text-ivory-50 border-2 border-ivory-100/50'
        : 'bg-felt-950 text-ivory-50 border-2 border-gold-400';
  return (
    <div
      role={toast && toast.tone === 'bad' ? 'alert' : 'status'}
      aria-live={toast && toast.tone === 'bad' ? 'assertive' : 'polite'}
      className="fixed left-0 right-0 z-[95] flex justify-center px-4 pointer-events-none"
      style={{ bottom: 'max(1rem, env(safe-area-inset-bottom))' }}
    >
      {toast && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={`${toast.msg} (${tr('dismiss')})`}
          className={`pop-in pointer-events-auto max-w-md w-full rounded-2xl px-4 py-3 flex items-center gap-3 text-left font-bold text-lg shadow-[0_8px_24px_rgba(0,0,0,0.45)] ${tone}`}
          data-testid="toast"
        >
          {toast.tone === 'bad' ? <AlertTriangle className="w-6 h-6 shrink-0" /> : <Check className="w-6 h-6 shrink-0 text-gold-300" />}
          <span className="flex-1">{toast.msg}</span>
        </button>
      )}
    </div>
  );
}

/* =====================================================================
 * 4. SCREENS & MODALS
 * ===================================================================== */

const AVATARS = ['🦊', '🐼', '🐸', '🦄', '🐙', '🦁', '🐯', '🐨', '🐵', '🐧', '🦖', '🐢', '🐝', '🦋', '🌻', '🍕', '🚀', '⭐', '🎩', '👑'];

function Welcome({ onJoin, pendingCode, storageOk, inApp, install, onInstall, onRestore, lang, onLang, onDealer }) {
  const [name, setName] = useState('');
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [avatar, setAvatar] = useState('🦊');
  const can = name.trim().length >= 1;
  return (
    <main className="safe-top safe-x">
      <div className="relative max-w-md mx-auto pt-2">
        <div className="absolute right-0 top-2 z-10">
          <LangToggle lang={lang} onChange={onLang} />
        </div>
        <div className="text-center pt-14">
          <div className="flex justify-center gap-1 mb-3" aria-hidden="true">
            {['AS', 'KH', 'QD', 'JC', 'TS'].map((c, i) => (
              <div key={c} className="w-12 aspect-[5/7]" style={{ transform: `rotate(${(i - 2) * 8}deg) translateY(${Math.abs(i - 2) * 5}px)` }}>
                <CardFace card={c} size="xs" />
              </div>
            ))}
          </div>
          <p className="uppercase tracking-[0.18em] text-gold-300 text-sm font-bold">{tr('familyParty')}</p>
          <h1 className="font-display text-5xl font-black gold-text leading-tight">Poker Run</h1>
          <p className="mt-2 text-ivory-100/90 text-lg">{tr('tagline')}</p>
        </div>

        {pendingCode && (
          <div className="mt-5 rounded-2xl bg-gold-400/15 border-2 border-gold-400/60 p-4 text-ivory-50">
            <p className="font-bold text-lg">{tr('foundCode', { code: String(pendingCode).toUpperCase() })}</p>
            <p className="mt-1 text-ivory-100/90">
              <Rich text={tr('foundCodeBody', { code: String(pendingCode).toUpperCase() })} />
            </p>
          </div>
        )}
        {(inApp || !storageOk) && <PlatformWarning inApp={inApp} storageOk={storageOk} />}

        <form
          className="mt-6 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (can) onJoin(name, avatar);
          }}
        >
          <label className="block">
            <span className="block text-lg font-bold mb-2">{tr('yourName')}</span>
            <input
              className={inputCls}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={24}
              placeholder={tr('namePh')}
              autoComplete="given-name"
              enterKeyHint="done"
              data-testid="name-input"
            />
          </label>
          <div>
            <span className="block text-lg font-bold mb-2">{tr('pickAvatar')}</span>
            <div className="grid grid-cols-5 gap-2">
              {AVATARS.map((a) => (
                <button
                  type="button"
                  key={a}
                  onClick={() => setAvatar(a)}
                  aria-label={tr('avatarAria', { a })}
                  aria-pressed={avatar === a}
                  className={`btn-press aspect-square rounded-2xl text-4xl flex items-center justify-center transition ${
                    avatar === a ? 'bg-gold-400/30 gold-ring scale-105' : 'bg-white/10 hover:bg-white/15'
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>
          {/* Join stays reachable at the bottom of the screen while scrolling through avatars. */}
          <div className="sticky bottom-0 z-10 -mx-4 px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-felt-950 via-felt-950/95 to-transparent">
            <BigButton type="submit" disabled={!can} testId="join-btn">
              <span className="text-2xl">{avatar}</span> {tr('join')}
            </BigButton>
          </div>
        </form>

        <div className="mt-2 pb-2 flex flex-col items-center gap-2">
          <button className="w-full min-h-[48px] underline text-ivory-100/90 font-semibold" onClick={() => setRestoreOpen(true)} data-testid="welcome-restore">
            {tr('restoreLink')}
          </button>
          <button
            onClick={onDealer}
            className="w-full min-h-[48px] flex items-center justify-center gap-2 underline text-ivory-100/90 font-semibold"
            data-testid="welcome-dealer"
          >
            <KeyRound className="w-5 h-5 text-gold-300 shrink-0" />
            {tr('imDealer')}
          </button>
          {!install.installed && (
            <button
              onClick={onInstall}
              className="w-full min-h-[48px] flex items-center justify-center gap-2 underline text-ivory-100/90 font-semibold"
              data-testid="welcome-install"
            >
              <Download className="w-5 h-5 text-gold-300 shrink-0" />
              {tr('installTitle')}
            </button>
          )}
        </div>

        <Modal open={restoreOpen} onClose={() => setRestoreOpen(false)} title={tr('restoreTitle')} icon={<RotateCcw className="w-6 h-6 text-gold-300" />} testId="welcome-restore-modal">
          <p className="mb-3 text-ivory-100/90">{tr('restoreHelp')}</p>
          <RestoreForm
            onRestore={(d) => {
              setRestoreOpen(false);
              onRestore(d);
            }}
          />
        </Modal>
      </div>
    </main>
  );
}

function PlatformWarning({ inApp, storageOk }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-4 rounded-2xl bg-red-800 border-2 border-red-300/60 p-4 text-white">
      <div className="flex gap-2 items-start">
        <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" />
        <div>
          {inApp ? (
            <p className="font-bold">{tr('inAppWarn')}</p>
          ) : null}
          {!storageOk ? <p className="font-bold">{tr('noStorage')}</p> : null}
          {inApp && (
            <button
              className="btn-press mt-2 min-h-[48px] px-4 rounded-xl bg-white text-red-800 font-bold inline-flex items-center gap-2"
              onClick={async () => setCopied(await copyText(defaultBaseUrl()))}
            >
              <Copy className="w-4 h-4" /> {copied ? tr('linkCopied') : tr('copyGameLink')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Header({ player, hand, count, onRankings, onMenu }) {
  // Only stick while the header is a small share of the screen (large text / landscape would otherwise bury the page).
  const ref = useRef(null);
  const [stick, setStick] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const check = () => setStick(el.offsetHeight < window.innerHeight * 0.33);
    check();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    if (ro) ro.observe(el);
    window.addEventListener('resize', check);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', check);
    };
  }, []);
  return (
    <header ref={ref} className={`${stick ? 'sticky' : 'relative'} top-0 z-30 safe-top safe-x pb-3 bg-felt-950 border-b border-gold-500/30`}>
      <div className="max-w-md mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 sm:w-14 sm:h-14 shrink-0 rounded-full bg-ivory-50/10 ring-2 ring-gold-400 flex items-center justify-center text-2xl sm:text-4xl" aria-hidden="true">
            {player.avatar}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-black text-xl leading-tight line-clamp-2 break-words" data-testid="player-name">
              {player.name}
            </h1>
            <div className="text-ivory-100/90 font-semibold text-sm whitespace-nowrap" data-testid="card-count">
              {tr('cardsCount', { n: count })}
            </div>
          </div>
          <button onClick={onMenu} aria-label={tr('menuAria')} className="btn-press w-12 h-12 shrink-0 rounded-full bg-white/10 border border-white/30 flex items-center justify-center" data-testid="menu-btn">
            <Menu className="w-6 h-6" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-stretch gap-2">
          <div
            className={`flex-1 min-w-[180px] max-w-full rounded-2xl px-3 py-1.5 flex items-center gap-2 font-bold ${
              hand.made ? 'bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 text-felt-950 glow' : 'bg-gold-400/15 text-gold-300 border border-gold-400/50'
            }`}
          >
            <Trophy className="w-6 h-6 shrink-0" />
            <span className="min-w-0 flex flex-col leading-tight">
              <span className="text-xs uppercase tracking-[0.18em] opacity-90">{tr('bestHand')}</span>
              <span className="text-lg break-words" data-testid="best-hand">
                {hand.title}
              </span>
            </span>
          </div>
          <button
            onClick={onRankings}
            className="btn-press grow-0 basis-[84px] min-w-[84px] min-h-[56px] px-1.5 py-1 rounded-2xl bg-white/10 border border-white/30 font-bold text-xs leading-tight flex flex-col items-center justify-center gap-0.5 text-center"
            data-testid="rankings-btn"
          >
            <HelpCircle className="w-5 h-5 shrink-0 text-gold-300" />
            <span>{tr('rankingsBtn')}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

const RANKING_EXAMPLES = [
  { cat: 9, cards: ['AS', 'KS', 'QS', 'JS', 'TS'], tip: 'tip9' },
  { cat: 8, cards: ['9H', '8H', '7H', '6H', '5H'], tip: 'tip8' },
  { cat: 7, cards: ['7C', '7D', '7H', '7S', 'KD'], tip: 'tip7' },
  { cat: 6, cards: ['JS', 'JH', 'JD', '4C', '4S'], tip: 'tip6' },
  { cat: 5, cards: ['AD', 'JD', '8D', '6D', '2D'], tip: 'tip5' },
  { cat: 4, cards: ['TC', '9D', '8S', '7H', '6C'], tip: 'tip4' },
  { cat: 3, cards: ['8S', '8H', '8D', 'KC', '3S'], tip: 'tip3' },
  { cat: 2, cards: ['KH', 'KC', '7D', '7S', '2H'], tip: 'tip2' },
  { cat: 1, cards: ['QS', 'QD', '9C', '5H', '3D'], tip: 'tip1' },
  { cat: 0, cards: ['AH', 'JC', '8D', '5S', '2C'], tip: 'tip0' },
];

function RankingsModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title={tr('rankingsTitle')} icon={<HelpCircle className="w-6 h-6 text-gold-300" />} testId="rankings-modal">
      <p className="text-ivory-100/90 mb-3">{tr('rankingsIntro')}</p>
      <ol className="space-y-2">
        {RANKING_EXAMPLES.map((ex, i) => (
          <li key={ex.cat} className={`rounded-2xl p-3 flex items-center gap-3 ${i === 0 ? 'bg-gold-400/20 border border-gold-400/60' : 'bg-white/5 border border-white/10'}`}>
            <span className="w-7 text-center font-display font-black text-2xl text-gold-300 shrink-0">{10 - i}</span>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-lg leading-tight">{categoryName(ex.cat)}</div>
              <div className="text-sm text-ivory-100/90 leading-snug">{tr(ex.tip)}</div>
              <div className="mt-2">
                <MiniHand cards={ex.cards} />
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Modal>
  );
}

function UnlockModal({ open, onClose, player, config, onSubmit }) {
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [focusDealer, setFocusDealer] = useState(null);
  const inputRef = useRef(null);
  const msgRef = useRef(null);
  useEffect(() => {
    // Keep the message (and the field above it) in view when an error appears.
    if (msg && msgRef.current) msgRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [msg, shakeKey]);
  useEffect(() => {
    // Reset when the sheet closes (not when it opens), so fast typing right after opening is never wiped.
    if (!open) {
      setCode('');
      setMsg(null);
      setFocusDealer(null);
    }
  }, [open]);

  const submit = (e) => {
    e && e.preventDefault();
    const r = onSubmit(code);
    if (r.status === 'ok') {
      onClose();
    } else if (r.status === 'dup') {
      setMsg({ tone: 'info', text: tr('already', { n: r.station + 1 }) });
    } else if (r.status === 'master') {
      setMsg({ tone: 'bad', text: tr('masterPin') });
      setShakeKey((k) => k + 1);
    } else {
      setMsg({ tone: 'bad', text: focusDealer !== null ? tr('notQuitePin') : tr('notQuite') });
      setShakeKey((k) => k + 1);
    }
  };
  const isPinMode = focusDealer !== null;

  return (
    <Modal open={open} onClose={onClose} title={tr('unlockTitle')} icon={<KeyRound className="w-6 h-6 text-gold-300" />} testId="unlock-modal">
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="block font-bold text-lg mb-2">{isPinMode ? tr(config.dealerMode === 'personal' ? 'dealerCodeLbl' : 'dealerPin', { n: focusDealer - 2 }) : tr('enterCode')}</span>
          <div key={shakeKey} className={shakeKey ? 'shake' : ''}>
            {isPinMode ? (
              <input
                ref={inputRef}
                className={`${inputCls} text-center text-3xl tracking-[0.5em]`}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                placeholder="••••"
                enterKeyHint="go"
                data-testid="code-input"
                aria-label={tr('pinAria')}
              />
            ) : (
              <input
                ref={inputRef}
                className={`${inputCls} text-center uppercase`}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                placeholder={tr('codePh')}
                data-testid="code-input"
                aria-label={tr('codeAria')}
              />
            )}
          </div>
        </label>
        {isPinMode && config.dealerMode === 'personal' && (
          <div className="rounded-2xl bg-ivory-50 text-ink p-3 flex items-center gap-3" data-testid="dealer-badge">
            <QRCodeSVG text={qrPayload('player', player.name)} className="w-24 h-24 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-felt-700">{tr('showDealer')}</div>
              <div className="font-display font-black text-2xl leading-tight break-words">{player.name}</div>
              <div className="text-sm text-ink/75">{tr('personalCodeHint')}</div>
            </div>
          </div>
        )}
        {msg && (
          <p ref={msgRef} role="alert" className={`rounded-xl px-3 py-2 font-bold ${msg.tone === 'bad' ? 'bg-red-800 border border-red-300/60' : 'bg-gold-400/20 text-gold-300'}`} data-testid="unlock-msg">
            {msg.text}
          </p>
        )}
        <BigButton type="submit" disabled={!code.trim()} testId="unlock-submit">
          <Sparkles className="w-5 h-5" /> {tr('unlockBtn')}
        </BigButton>
      </form>

      <div className="mt-6">
        <div className="text-sm uppercase tracking-[0.18em] text-gold-300 font-bold mb-1">{tr('fiveStations')}</div>
        <p className="text-base text-ivory-100/90 mb-3">{tr('unlockHelp')}</p>
        <div className="grid grid-cols-1 gap-2">
          {[0, 1, 2, 3, 4].map((i) => {
            const nm = stationName(i);
            const got = !!player.slots[i];
            const dealer = i >= 3;
            return (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setMsg(null);
                  setCode('');
                  setFocusDealer(dealer ? i : null);
                  setTimeout(() => inputRef.current && inputRef.current.focus(), 30);
                }}
                className={`btn-press text-left rounded-2xl p-3 min-h-[64px] flex items-center gap-3 border-2 ${
                  got ? 'border-gold-400/70 bg-gold-400/10' : focusDealer === i ? 'border-ivory-50 bg-white/10' : 'border-white/15 bg-white/5'
                }`}
                data-testid={`station-tile-${i + 1}`}
              >
                <div className="w-10 h-14 shrink-0">{got ? <CardFace card={player.slots[i]} size="xs" /> : <CardBack station={i + 1} size="xs" />}</div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-lg leading-tight">
                    {i + 1}. {nm}
                  </div>
                  <div className="text-sm text-ivory-100/90 leading-snug">
                    {got ? tr('collected') : dealer ? stationPrompt(config, i) : tr('findClue')}
                  </div>
                  {!got && dealer && <div className="mt-1 text-sm font-bold text-gold-300">{tr('tapForPin')}</div>}
                </div>
                {got ? <Check className="w-6 h-6 text-gold-300 shrink-0" /> : dealer ? <ChevronRight className="w-6 h-6 text-gold-300 shrink-0" /> : null}
              </button>
            );
          })}
        </div>
        {isPinMode && (
          <button type="button" className="mt-3 underline text-ivory-100/90 min-h-[48px]" onClick={() => setFocusDealer(null)}>
            {tr('typeWordInstead')}
          </button>
        )}
      </div>
    </Modal>
  );
}

function CardPicker({ player, selected, onSelect, testPrefix = 'pick' }) {
  return (
    <div className="grid grid-cols-5 gap-2 pt-2">
      {player.slots.map((c, i) => (
        <button
          key={i}
          type="button"
          disabled={!c}
          onClick={() => onSelect(i)}
          className="btn-press relative aspect-[5/7] rounded-lg"
          aria-label={c ? tr('chooseCard', { card: cardName(c) }) : tr('stationLocked', { n: i + 1 })}
          aria-pressed={selected === i}
          data-testid={`${testPrefix}-${i + 1}`}
        >
          {c ? <CardFace card={c} size="sm" highlight={selected === i} /> : <CardBack station={i + 1} size="sm" />}
          {selected === i && (
            <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-gold-400 text-felt-950 flex items-center justify-center shadow" aria-hidden="true">
              <Check className="w-5 h-5" />
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function BigCode({ code, label, testId, card, qr, qrLabel }) {
  return (
    <div className="rounded-3xl bg-ivory-50 text-ink px-4 py-3 text-center ring-4 ring-gold-400">
      <div className="text-sm uppercase tracking-[0.18em] font-bold text-felt-700">{label}</div>
      <div className="mt-1 flex items-center justify-center gap-3">
        {card && (
          <div className="w-11 aspect-[5/7] shrink-0" aria-hidden="true">
            <CardFace card={card} size="xs" />
          </div>
        )}
        <div className="font-sans font-black text-6xl leading-tight tracking-wide tabular-nums" data-testid={testId}>
          {formatCode(code)}
        </div>
      </div>
      {qr && (
        <div className="mt-2 flex flex-col items-center">
          <QRCodeSVG text={qr} className="w-40 h-40" />
          {qrLabel && <div className="mt-1 text-sm font-bold text-felt-700">{qrLabel}</div>}
        </div>
      )}
    </div>
  );
}

/** Rough strength for comparing hands of the same size (score when complete, category otherwise). */
function handStrength(slots) {
  const h = describeHand(slots);
  if (h.score != null) return 100 + h.score / 100;
  // Same kind of partial hand: the higher cards win (e.g. King High beats 5 High).
  const ranks = slots.filter(Boolean).map((c) => parseCard(c).r).sort((a, b) => b - a);
  return h.cat + ranks.reduce((n, r, i) => n + r / 15 ** (i + 1), 0) / 2;
}

/** "Pair of Kings → Two Pair · Better hand" preview shown before a swap. */
function HandDelta({ before, after, title, compare = true }) {
  const b = describeHand(before);
  const a = describeHand(after);
  const dir = Math.sign(handStrength(after) - handStrength(before));
  const tone = dir > 0 ? 'text-gold-300' : dir < 0 ? 'text-red-200' : 'text-ivory-100/90';
  const Icon = dir > 0 ? TrendingUp : dir < 0 ? TrendingDown : Minus;
  return (
    <div className="rounded-2xl bg-felt-950/60 border border-white/25 p-3" data-testid="trade-preview">
      <div className="text-sm uppercase tracking-[0.18em] font-bold text-gold-300">{title}</div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-lg font-bold leading-tight">
        <span className="text-ivory-100/90">{b.title}</span>
        <ChevronRight className="w-5 h-5 shrink-0 text-gold-300" aria-hidden="true" />
        <span data-testid="preview-after">{a.title}</span>
      </div>
      {b.score != null && a.score != null && <div className="text-sm text-ivory-100/90">{tr('scoreChange', { a: b.score, b: a.score })}</div>}
      {compare && (
        <div className={`mt-1 flex items-center gap-1.5 font-bold ${tone}`} data-testid="preview-verdict">
          <Icon className="w-5 h-5" aria-hidden="true" /> {dir > 0 ? tr('better') : dir < 0 ? tr('worse') : tr('same')}
        </div>
      )}
    </div>
  );
}

function Receipt({ code }) {
  if (!code) return null;
  return (
    <div className="rounded-2xl bg-white/5 border border-white/25 p-3 text-center" data-testid="trade-receipt">
      <div className="text-sm uppercase tracking-[0.18em] font-bold text-gold-300">{tr('receipt')}</div>
      <div className="font-sans font-black text-3xl tracking-[0.2em] tabular-nums">{code}</div>
      <div className="text-sm text-ivory-100/90">{tr('receiptHint')}</div>
    </div>
  );
}

function TradeModal({ open, onClose, player, setPlayer, onCardChanged, notify, config }) {
  const t = player.trade || {};
  const trades = player.trades || [];
  const limit = config.tradeLimit || 2;
  const left = Math.max(0, limit - trades.length);
  const initialMode = () => (t.offer ? 'offer-show' : t.pending ? 'accept-done' : 'menu');
  const [mode, setMode] = useState(initialMode);
  const [sel, setSel] = useState(null);
  const [input, setInput] = useState('');
  const [partner, setPartner] = useState('');
  const [err, setErr] = useState('');
  const [incoming, setIncoming] = useState(null);
  const [undoArm, setUndoArm] = useState(false);
  const [cancelArm, setCancelArm] = useState(false);
  const [scanKind, setScanKind] = useState(null); // 'offer' | 'return' | null
  const [lastDone, setLastDone] = useState(null); // Player A's finished trade, for the summary screen
  const [typing, setTyping] = useState(false); // show the type-it-in form instead of scanning

  useEffect(() => {
    if (open) {
      setMode(initialMode());
      setSel(null);
      setInput('');
      setPartner('');
      setErr('');
      setIncoming(null);
      setUndoArm(false);
      setCancelArm(false);
      setScanKind(null);
      setTyping(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const go = (m) => {
    setMode(m);
    setSel(null);
    setInput('');
    setPartner('');
    setErr('');
    setTyping(false);
  };

  /** Each trade must be with someone new (and not yourself). Returns an error message or ''. */
  const partnerProblem = (name) => {
    const n = dealerName(name);
    if (!n) return tr('needPartner');
    if (n === dealerName(player.name)) return tr('selfTrade');
    const prev = trades.find((x) => dealerName(x.partner) === n);
    if (prev) return tr('samePartner', { name: prev.partner });
    return '';
  };

  /** Player A finishes the swap with Player B's return code (typed or scanned). */
  const completeWith = (raw, partnerName) => {
    if (!t.offer) return;
    const pp = partnerProblem(partnerName);
    if (pp) {
      setErr(pp);
      return;
    }
    const got = parseReturnCode(raw, t.offer.card);
    if (!got) {
      setErr(tr('returnMismatch'));
      return;
    }
    if (player.slots.some((c, i) => c === got && i !== t.offer.slot)) {
      setErr(tr('alreadyHold', { card: cardName(got) }));
      return;
    }
    const slot = t.offer.slot;
    const before = player.slots;
    const after = player.slots.map((c, i) => (i === slot ? got : c));
    const rec = { role: 'A', partner: partnerName.trim(), gave: t.offer.card, got, receipt: tradeReceipt(t.offer.card, got) };
    setPlayer((p) => ({ ...p, slots: after, given: [...(p.given || []), t.offer.card], trades: [...(p.trades || []), rec], trade: {} }));
    onCardChanged(slot);
    setLastDone({ ...rec, before }); // the summary screen shows the result (no toast on top of it)
    go('a-done');
  };

  const codeInput = (props) => (
    <input
      className={`${inputCls} text-center text-3xl uppercase`}
      value={input}
      onChange={(e) => {
        setInput(e.target.value.slice(0, 6));
        setErr('');
      }}
      autoCapitalize="characters"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      placeholder={tr('tradeCodePh')}
      {...props}
    />
  );
  const partnerInput = (testId) => (
    <label className="block">
      <span className="block font-bold text-lg mb-1">{tr('partnerLbl')}</span>
      <input
        className={inputCls}
        value={partner}
        onChange={(e) => {
          setPartner(e.target.value.slice(0, 24));
          setErr('');
        }}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder={tr('namePh')}
        data-testid={testId}
      />
    </label>
  );
  const errBox = err && <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold">{err}</p>;
  const tradesLeftText = left === 1 ? tr('oneLeft') : tr('manyLeft', { n: left });

  let body = null;
  if (mode === 'menu') {
    body = (
      <div className="space-y-4">
        <div className="rounded-2xl bg-gold-400/15 border border-gold-400/50 px-3 py-2 font-bold text-lg flex items-center gap-2" data-testid="trades-left">
          <ArrowLeftRight className="w-5 h-5 text-gold-300" /> {left > 0 ? tradesLeftText : tr('noTradesLeft')}
        </div>
        {trades.length > 0 && (
          <ul className="space-y-1 text-ivory-100/90" data-testid="trade-history">
            {trades.map((x, i) => (
              <li key={i} className="flex items-center gap-2">
                <Check className="w-4 h-4 text-gold-300 shrink-0" />
                <span>{tr('tradeWith', { name: x.partner || '?', gave: cardName(x.gave), got: cardName(x.got) })}</span>
              </li>
            ))}
          </ul>
        )}
        {left > 0 && (
          <>
            <BigButton onClick={() => go('offer-pick')} testId="offer-btn">
              <Share2 className="w-5 h-5" /> {tr('offerBtn')}
            </BigButton>
            <BigButton variant="ivory" onClick={() => go('accept-enter')} testId="accept-btn">
              <ArrowLeftRight className="w-5 h-5" /> {tr('acceptBtn')}
            </BigButton>
            <details className="rounded-2xl bg-white/5 border border-white/25 p-3">
              <summary className="min-h-[44px] flex items-center font-bold text-lg cursor-pointer">{tr('howTrade')}</summary>
              <p className="mt-2 text-ivory-100/90"><Rich text={tr('tradeIntroN', { n: limit })} /></p>
              <ol className="mt-2 space-y-2 text-ivory-100/90">
                {['step1', 'step2', 'step3'].map((k, i) => (
                  <li key={k} className="flex gap-3">
                    <span className="w-8 h-8 shrink-0 rounded-full bg-gold-400 text-felt-950 font-black flex items-center justify-center">{i + 1}</span>
                    <span><Rich text={tr(k)} /></span>
                  </li>
                ))}
              </ol>
            </details>
          </>
        )}
        {left === 0 && (
          <BigButton onClick={onClose} testId="trade-close">
            {tr('close')}
          </BigButton>
        )}
      </div>
    );
  } else if (mode === 'offer-pick') {
    body = (
      <div className="space-y-4">
        <p className="text-lg"><Rich text={tr('pickGive')} /></p>
        <CardPicker player={player} selected={sel} onSelect={setSel} testPrefix="offer-pick" />
        {sel !== null && <HandDelta title={tr('previewGive')} before={player.slots} after={player.slots.map((c, i) => (i === sel ? null : c))} compare={false} />}
        <BigButton
          disabled={sel === null}
          testId="create-offer"
          onClick={() => {
            const card = player.slots[sel];
            setPlayer((p) => ({ ...p, trade: { offer: { slot: sel, card, code: offerCode(card) } } }));
            go('offer-show');
          }}
        >
          {tr('createOffer')}
        </BigButton>
        <button className="w-full min-h-[48px] underline text-ivory-100/90" onClick={() => go('menu')}>{tr('back')}</button>
      </div>
    );
  } else if (mode === 'offer-show' && t.offer) {
    body = (
      <div className="space-y-4">
        <BigCode
          code={t.offer.code}
          label={tr('yourOffer')}
          testId="offer-code"
          card={t.offer.card}
          qr={qrPayload('offer', packParts(t.offer.code, player.name))}
          qrLabel={tr('scanMe')}
        />
        <p className="text-center text-xl font-bold">{tr('showCode')}</p>
        <div className="space-y-3 rounded-2xl bg-white/5 border border-white/25 p-3">
          <div className="font-bold text-lg">{tr('step3Label')}</div>
          <BigButton variant="ivory" onClick={() => setScanKind('return')} testId="scan-return">
            <ScanLine className="w-5 h-5" /> {tr('scanReturnBtn')}
          </BigButton>
          {!typing && (
            <button type="button" className="w-full min-h-[48px] underline font-semibold text-ivory-100/90" onClick={() => setTyping(true)} data-testid="type-return">
              {tr('typeCodeInstead')}
            </button>
          )}
          {errBox && !typing && errBox}
          {typing && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              completeWith(input, partner);
            }}
          >
            {partnerInput('return-partner')}
            <label className="block">
              <span className="block font-bold text-lg mb-1">{tr('returnAria')}</span>
              {codeInput({ 'data-testid': 'return-input', enterKeyHint: 'done', 'aria-label': tr('returnAria') })}
            </label>
            {errBox}
            <BigButton type="submit" disabled={normalizeCodeInput(input).length < 3 || !partner.trim()} testId="complete-swap">
              <Check className="w-5 h-5" /> {tr('completeSwap')}
            </BigButton>
          </form>
          )}
        </div>
        <p className="text-sm text-ivory-100/90">{tr('bothOffered')}</p>
        <button
          className={`w-full min-h-[48px] rounded-xl font-bold ${cancelArm ? 'bg-red-800 text-white' : 'underline text-ivory-100/90'}`}
          data-testid="cancel-offer"
          onClick={() => {
            if (!cancelArm) {
              setCancelArm(true);
              return;
            }
            setPlayer((p) => ({ ...p, trade: {} }));
            go('menu');
          }}
        >
          {tr('cancelOffer')}
        </button>
        {cancelArm && <p role="alert" className="text-sm font-bold text-red-200">{tr('cancelOfferWarn')}</p>}
      </div>
    );
  } else if (mode === 'a-done' && lastDone) {
    body = (
      <div className="space-y-4">
        <p className="text-center text-xl font-bold text-gold-300">{tr('tradeWith', { name: lastDone.partner, gave: cardName(lastDone.gave), got: cardName(lastDone.got) })}</p>
        <Receipt code={lastDone.receipt} />
        <HandDelta title={tr('yourHandNow')} before={lastDone.before} after={player.slots} />
        <p className="text-center font-bold">{left > 0 ? tradesLeftText : tr('noTradesLeft')}</p>
        <BigButton onClick={onClose} testId="trade-close">
          {tr('done')}
        </BigButton>
      </div>
    );
  } else if (mode === 'accept-enter') {
    const card = parseOfferCode(input);
    const dup = card && player.slots.includes(card);
    body = (
      <div className="space-y-4">
        <BigButton variant="ivory" onClick={() => setScanKind('offer')} testId="scan-offer">
          <ScanLine className="w-5 h-5" /> {tr('scanOfferBtn')}
        </BigButton>
        {!typing && !card && (
          <button type="button" className="w-full min-h-[48px] underline font-semibold text-ivory-100/90" onClick={() => setTyping(true)} data-testid="type-offer">
            {tr('typeCodeInstead')}
          </button>
        )}
        {typing && (
          <>
            {partnerInput('offer-partner')}
            <label className="block">
              <span className="block font-bold text-lg mb-1">{tr('typeOffer')}</span>
              {codeInput({ 'data-testid': 'offer-input', enterKeyHint: 'next', 'aria-label': tr('offerAria') })}
            </label>
            <p className="text-sm text-ivory-100/90">{tr('tradeCodeNote')}</p>
          </>
        )}
        {!typing && card && partner && <p className="font-bold text-gold-300">{tr('tradingWith', { name: partner })}</p>}
        {card ? (
          <div className="pop-in flex flex-col items-center gap-2">
            <div className="text-gold-300 font-bold text-lg">{tr('theyOffer')}</div>
            <div className="w-32 aspect-[5/7]"><CardFace card={card} size="lg" highlight /></div>
            <div className="font-display font-black text-2xl" data-testid="offered-name">{cardName(card)}</div>
          </div>
        ) : normalizeCodeInput(input).length >= 3 ? (
          <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold">{tr('badCode')}</p>
        ) : null}
        {dup && <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold">{tr('dupOffer')}</p>}
        {errBox}
        <BigButton
          disabled={!card || dup || !partner.trim()}
          testId="accept-next"
          onClick={() => {
            const pp = partnerProblem(partner);
            if (pp) {
              setErr(pp);
              return;
            }
            setIncoming(card);
            setMode('accept-pick');
            setSel(null);
            setErr('');
          }}
        >
          {tr('nextPick')}
        </BigButton>
        <button className="w-full min-h-[48px] underline text-ivory-100/90" onClick={() => go('menu')}>{tr('back')}</button>
      </div>
    );
  } else if (mode === 'accept-pick' && incoming) {
    body = (
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-2xl bg-gold-400/15 border border-gold-400/50 p-3">
          <div className="w-12 aspect-[5/7] shrink-0"><CardFace card={incoming} size="xs" highlight /></div>
          <p><Rich text={tr('willReceive', { card: cardName(incoming) })} /></p>
        </div>
        <CardPicker player={player} selected={sel} onSelect={setSel} testPrefix="accept-pick" />
        {sel !== null && <HandDelta title={tr('previewTitle')} before={player.slots} after={player.slots.map((c, i) => (i === sel ? incoming : c))} />}
        <BigButton
          disabled={sel === null}
          testId="confirm-swap"
          onClick={() => {
            const gave = player.slots[sel];
            const code = returnCode(gave, incoming);
            const slot = sel;
            const rec = { role: 'B', partner: partner.trim(), gave, got: incoming, receipt: tradeReceipt(incoming, gave) };
            setPlayer((p) => ({
              ...p,
              slots: p.slots.map((c, i) => (i === slot ? incoming : c)),
              given: [...(p.given || []), gave],
              trades: [...(p.trades || []), rec],
              trade: { pending: { ...rec, returnCode: code, slot, before: player.slots } },
            }));
            onCardChanged(slot);
            setMode('accept-done');
          }}
        >
          <ArrowLeftRight className="w-5 h-5" /> {tr('confirmSwap')}
        </BigButton>
        <button className="w-full min-h-[48px] underline text-ivory-100/90" onClick={() => setMode('accept-enter')}>{tr('back')}</button>
      </div>
    );
  } else if (mode === 'accept-done' && t.pending) {
    const pd = t.pending;
    body = (
      <div className="space-y-4">
        <p className="text-center text-xl font-bold text-gold-300">{tr('swapDone')}</p>
        <BigCode
          code={pd.returnCode}
          label={tr('yourReturn')}
          testId="return-code"
          card={pd.gave}
          qr={qrPayload('return', packParts(pd.returnCode, player.name))}
          qrLabel={tr('scanMe')}
        />
        <p className="text-center text-xl font-bold">{tr('showReturn')}</p>
        <Receipt code={pd.receipt} />
        {pd.before && <HandDelta title={tr('yourHandNow')} before={pd.before} after={player.slots} />}
        <BigButton
          onClick={() => {
            setPlayer((p) => ({ ...p, trade: {} }));
            onClose();
          }}
          testId="trade-done"
        >
          {tr('done')}
        </BigButton>
        {!undoArm ? (
          <BigButton variant="ghost" className="text-base" onClick={() => setUndoArm(true)} testId="partner-error">
            {tr('partnerErr')}
          </BigButton>
        ) : (
          <>
            <p className="text-sm text-ivory-100/90">{tr('undoWarn')}</p>
            <BigButton
              variant="red"
              testId="undo-swap"
              onClick={() => {
                setPlayer((p) => {
                  const given = [...(p.given || [])];
                  const gi = given.lastIndexOf(pd.gave);
                  if (gi >= 0) given.splice(gi, 1);
                  return { ...p, slots: p.slots.map((c, i) => (i === pd.slot ? pd.gave : c)), given, trades: (p.trades || []).slice(0, -1), trade: {} };
                });
                onCardChanged(pd.slot);
                notify(tr('undone'), 'info');
                go('menu');
              }}
            >
              <Undo2 className="w-5 h-5" /> {tr('undoBtn')}
            </BigButton>
          </>
        )}
      </div>
    );
  }

  return (
    <>
      <Modal open={open} onClose={onClose} title={tr('tradeTitle')} icon={<ArrowLeftRight className="w-6 h-6 text-gold-300" />} testId="trade-modal">
        {body}
      </Modal>
      <ScannerModal
        open={open && !!scanKind}
        testId="trade-scanner"
        onClose={() => setScanKind(null)}
        onTypeInstead={() => setScanKind(null)}
        parse={(text) => (scanKind ? readQr(scanKind, text) : null)}
        title={scanKind === 'return' ? tr('scanReturnTitle') : tr('scanOfferTitle')}
        prompt={tr('scanCodePrompt')}
        wrongMsg={tr('notTradeCode')}
        onResult={(v) => {
          const kind = scanKind;
          setScanKind(null);
          setErr('');
          const [code, name = ''] = unpackParts(v);
          setInput(normalizeCodeInput(code));
          if (name) setPartner(name);
          if (kind === 'return') completeWith(code, name || partner);
        }}
      />
    </>
  );
}

function Showdown({ open, onClose, player }) {
  const rootRef = useRef(null);
  const closeRef = useRef(null);
  useScrollLock(open);
  useOverlay(open, onClose, rootRef, closeRef);
  const cards = player.slots.filter(Boolean);
  const complete = cards.length === 5;
  const ev = complete ? evaluate5(cards) : null;
  const partial = describeHand(player.slots);
  const keys = keyCards(player.slots);

  useEffect(() => {
    if (!open) return undefined;
    let lock = null;
    let cancelled = false;
    (async () => {
      try {
        if (navigator.wakeLock) {
          lock = await navigator.wakeLock.request('screen');
          if (cancelled) lock.release();
        }
      } catch {
        /* unsupported */
      }
    })();
    return () => {
      cancelled = true;
      try {
        if (lock) lock.release();
      } catch {
        /* ignore */
      }
    };
  }, [open]);

  if (!open) return null;
  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label={tr('showdownLbl')} className="fixed inset-0 z-[60] felt-bg overflow-y-auto modal-backdrop" data-testid="showdown">
      <div className="min-h-full safe-top safe-bottom safe-x flex flex-col">
        <div className="max-w-2xl w-full mx-auto flex justify-between items-center">
          <span className="uppercase tracking-[0.18em] text-gold-300 font-bold text-sm">{tr('showdownLbl')}</span>
          <button ref={closeRef} onClick={onClose} aria-label={tr('closeShowdown')} className="btn-press w-12 h-12 rounded-full bg-white/10 flex items-center justify-center" data-testid="close-showdown">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="max-w-2xl w-full mx-auto flex-1 flex flex-col items-center justify-center text-center py-4">
          <div className="w-24 h-24 rounded-full bg-ivory-50/10 ring-4 ring-gold-400 flex items-center justify-center text-6xl glow">{player.avatar}</div>
          <h2 className="mt-3 font-display font-black text-4xl break-words max-w-full">{player.name}</h2>
          <div className="mt-5 w-full grid grid-cols-5 gap-2 sm:gap-3">
            {player.slots.map((c, i) => (
              <div key={i} className="aspect-[5/7]">
                {c ? <CardFace card={c} size="sm" highlight={keys.has(c)} /> : <CardBack station={i + 1} size="sm" />}
              </div>
            ))}
          </div>
          <div className="mt-6 font-display font-black text-3xl sm:text-4xl gold-text leading-tight" data-testid="showdown-title">
            {complete ? ev.title : partial.title}
          </div>
          {complete ? (
            <div className="mt-4 rounded-3xl bg-ivory-50 text-ink px-6 py-3 ring-4 ring-gold-400">
              <div className="text-sm uppercase tracking-[0.18em] font-bold text-felt-700">{tr('handScore')}</div>
              <div className="font-sans font-black text-6xl leading-none tabular-nums" data-testid="showdown-score">{ev.score}</div>
              <div className="text-sm text-ink/75 mt-2 max-w-[18rem]">{tr('scoreNote')}</div>
            </div>
          ) : (
            <div className="mt-4 rounded-2xl bg-white/10 px-5 py-3 font-bold text-lg" data-testid="showdown-incomplete">
              {tr('incomplete', { n: cards.length })}
            </div>
          )}
          <HandProof player={player} />
        </div>
        <div className="max-w-md w-full mx-auto space-y-3 pb-2">
          {complete && (
            <BigButton onClick={() => fireConfetti(2.2)} testId="celebrate">
              <PartyPopper className="w-6 h-6" /> {tr('celebrate')}
            </BigButton>
          )}
          <BigButton variant={complete ? 'ghost' : 'gold'} onClick={onClose}>
            <ChevronLeft className="w-5 h-5" /> {tr('backToCards')}
          </BigButton>
        </div>
      </div>
    </div>
  );
}

/** Save code with Share / Copy buttons (used by Backup and the install sheet). */
function SaveCodeBox({ player, config }) {
  const [copied, setCopied] = useState(null);
  const save = useMemo(() => encodeSave(player, config), [player, config]);
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;
  return (
    <div className="space-y-3">
      <textarea readOnly value={save} onFocus={(e) => e.target.select()} rows={4} className="w-full rounded-2xl bg-ivory-50 text-ink p-3 font-mono text-base break-all" data-testid="save-string" aria-label={tr('saveAria')} />
      {canShare && (
        <BigButton
          onClick={async () => {
            try {
              await navigator.share({ title: tr('shareTitle'), text: save });
            } catch {
              /* cancelled */
            }
          }}
        >
          <Share2 className="w-5 h-5" /> {tr('shareSave')}
        </BigButton>
      )}
      <BigButton variant={canShare ? 'ivory' : 'gold'} onClick={async () => setCopied(await copyText(save))} testId="copy-save">
        <Copy className="w-5 h-5" /> {copied ? tr('copied') : tr('copySave')}
      </BigButton>
      {copied === false && <p className="text-sm text-ivory-100/90">{tr('copyFail')}</p>}
    </div>
  );
}

/** Paste a PR1- save code, preview it, then restore. */
function RestoreForm({ onRestore }) {
  const [paste, setPaste] = useState('');
  const [preview, setPreview] = useState(null);
  const [err, setErr] = useState('');
  return (
    <div className="space-y-3">
      <p className="text-ivory-100/90"><Rich text={tr('pasteHelp')} /></p>
      <textarea
        value={paste}
        onChange={(e) => {
          setPaste(e.target.value);
          setPreview(null);
          setErr('');
        }}
        rows={4}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="PR1-…"
        className="w-full rounded-2xl bg-ivory-50 text-ink p-3 font-mono text-base break-all"
        data-testid="restore-input"
        aria-label={tr('pasteAria')}
      />
      {err && <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold">{err}</p>}
      {!preview ? (
        <BigButton
          disabled={!paste.trim()}
          testId="check-restore"
          onClick={() => {
            const d = decodeSave(paste);
            if (!d) setErr(tr('badSave'));
            else setPreview(d);
          }}
        >
          <RotateCcw className="w-5 h-5" /> {tr('checkSave')}
        </BigButton>
      ) : (
        <div className="rounded-2xl bg-gold-400/15 border border-gold-400/60 p-3 space-y-3">
          <p className="font-bold text-lg">
            {tr('restoreQ', { avatar: preview.player.avatar, name: preview.player.name, n: preview.player.slots.filter(Boolean).length })}
          </p>
          <p className="text-sm text-ivory-100/90">{tr('restoreReplaces')}</p>
          <BigButton testId="confirm-restore" onClick={() => onRestore(preview)}>
            <Check className="w-5 h-5" /> {tr('yesRestore')}
          </BigButton>
        </div>
      )}
    </div>
  );
}

function SettingsModal({ open, onClose, player, config, onRestore, onLeave, install, onInstall, lang, onLang, onDealer }) {
  const [tab, setTab] = useState('backup');
  const [leaveArm, setLeaveArm] = useState(false);
  useEffect(() => {
    if (open) setLeaveArm(false);
  }, [open]);
  return (
    <Modal open={open} onClose={onClose} title={tr('settingsTitle')} icon={<Settings className="w-6 h-6 text-gold-300" />} testId="settings-modal">
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="font-bold text-lg">{tr('language')}</span>
        <LangToggle lang={lang} onChange={onLang} />
      </div>
      <div className="grid grid-cols-2 gap-2 mb-4">
        {[
          ['backup', tr('backupTab')],
          ['restore', tr('restoreTab')],
        ].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className={`btn-press min-h-[56px] px-2 rounded-xl font-bold leading-tight ${tab === k ? 'bg-gold-400 text-felt-950' : 'bg-white/10 border border-white/30'}`} data-testid={`tab-${k}`}>
            {l}
          </button>
        ))}
      </div>
      {tab === 'backup' ? (
        <div className="space-y-3">
          <p className="text-ivory-100/90"><Rich text={tr('backupHelp')} /></p>
          {open && <SaveCodeBox player={player} config={config} />}
        </div>
      ) : (
        <RestoreForm key={open ? 'o' : 'c'} onRestore={onRestore} />
      )}
      <button
        onClick={onDealer}
        className="btn-press mt-6 w-full min-h-[64px] rounded-2xl bg-white/5 border-2 border-white/30 px-4 flex items-center gap-3 text-left"
        data-testid="settings-dealer"
      >
        <KeyRound className="w-6 h-6 text-gold-300 shrink-0" />
        <span className="flex-1">
          <span className="block font-bold text-lg leading-tight">{tr('dealerTitle')}</span>
          <span className="block text-sm text-ivory-100/90">{tr('dealerSub')}</span>
        </span>
      </button>
      {!install.installed && (
        <button
          onClick={onInstall}
          className="btn-press mt-3 w-full min-h-[64px] rounded-2xl bg-white/5 border-2 border-white/30 px-4 flex items-center gap-3 text-left"
          data-testid="settings-install"
        >
          <Download className="w-6 h-6 text-gold-300 shrink-0" />
          <span className="flex-1">
            <span className="block font-bold text-lg leading-tight">{tr('installApp')}</span>
            <span className="block text-sm text-ivory-100/90">{tr('installAppSub')}</span>
          </span>
        </button>
      )}
      <div className="mt-8 pt-4 border-t border-white/10">
        {leaveArm && <p className="mb-2 text-sm text-ivory-100/90">{tr('leaveWarn')}</p>}
        {!leaveArm ? (
          <button className="min-h-[48px] w-full rounded-xl bg-white/5 font-bold flex items-center justify-center gap-2" onClick={() => setLeaveArm(true)}>
            <LogOut className="w-5 h-5" /> {tr('leave')}
          </button>
        ) : (
          <BigButton variant="red" onClick={onLeave}>
            <LogOut className="w-5 h-5" /> {tr('leaveConfirm')}
          </BigButton>
        )}
      </div>
    </Modal>
  );
}

function Step({ n, children }) {
  return (
    <li className="flex gap-3 items-start">
      <span className="w-9 h-9 shrink-0 rounded-full bg-gold-400 text-felt-950 font-black text-lg flex items-center justify-center">{n}</span>
      <span className="pt-1 text-lg leading-snug">{children}</span>
    </li>
  );
}

/** Platform-specific "Add to Home Screen" instructions. */
function InstallSheet({ open, onClose, player, config }) {
  const ios = isIOS();
  const iosSafari = ios && isIOSSafari();
  return (
    <Modal open={open} onClose={onClose} title={tr('installSheetTitle')} icon={<Download className="w-6 h-6 text-gold-300" />} testId="install-sheet">
      <div className="space-y-5">
        {ios && !iosSafari ? (
          <div className="rounded-2xl bg-red-800/70 border border-red-300/60 p-4">
            <p className="font-bold text-lg">{tr('iosSafariOnly')}</p>
            <p className="mt-1 text-ivory-100/90">{tr('iosSafariOnlyBody')}</p>
            <button className="btn-press mt-3 min-h-[48px] px-4 rounded-xl bg-white text-red-800 font-bold inline-flex items-center gap-2" onClick={() => copyText(defaultBaseUrl())}>
              <Copy className="w-4 h-4" /> {tr('copyGameLink')}
            </button>
          </div>
        ) : ios ? (
          <ol className="space-y-4" data-testid="ios-steps">
            <Step n={1}>
              <Rich text={tr('ios1')} slots={{ share: <Share className="inline w-5 h-5 -mt-1 text-sky-300" /> }} />
            </Step>
            <Step n={2}>
              <Rich text={tr('ios2')} slots={{ plus: <SquarePlus className="inline w-5 h-5 -mt-1" /> }} />
            </Step>
            <Step n={3}>
              <Rich text={tr('ios3')} />
            </Step>
          </ol>
        ) : (
          <ol className="space-y-4" data-testid="generic-steps">
            <Step n={1}>
              <Rich text={tr('gen1')} />
            </Step>
            <Step n={2}>
              <Rich text={tr('gen2')} />
            </Step>
            <Step n={3}>
              <Rich text={tr('gen3')} />
            </Step>
          </ol>
        )}

        <div className="rounded-2xl bg-white/5 border border-white/15 p-4 flex gap-3">
          <ScanLine className="w-6 h-6 text-gold-300 shrink-0 mt-0.5" />
          <p className="text-ivory-100/90">
            <Rich text={tr('scanTip') + (ios ? tr('scanTipIOS') : '')} />
          </p>
        </div>

        {player && player.slots.some(Boolean) && (
          <div className="rounded-2xl bg-gold-400/10 border border-gold-400/50 p-4 space-y-3">
            <p className="font-bold text-lg">{tr('haveCards')}</p>
            <p className="text-ivory-100/90">
              {ios ? tr('haveCardsIOS') : tr('haveCardsOther')}
            </p>
            <SaveCodeBox player={player} config={config} />
          </div>
        )}
        <BigButton variant="ghost" onClick={onClose}>
          {tr('close')}
        </BigButton>
      </div>
    </Modal>
  );
}

/** Full-screen camera QR scanner: native BarcodeDetector when present, jsQR otherwise (iOS). */
/**
 * Full-screen camera QR scanner. `parse` turns scanned text into a result (or null = not ours);
 * defaults to station clue cards. Also used for trade codes, player names and host hand checks.
 */
function ScannerModal({ open, onClose, onResult, onTypeInstead, parse = codeFromScan, title, prompt, wrongMsg, typeLabel, testId = 'scanner' }) {
  const parseRef = useRef(parse);
  parseRef.current = parse;
  const rootRef = useRef(null);
  const closeBtnRef = useRef(null);
  useScrollLock(open);
  useOverlay(open, onClose, rootRef, closeBtnRef);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const resultRef = useRef(onResult);
  resultRef.current = onResult;
  const [err, setErr] = useState('');
  const [hint, setHint] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setErr('');
    setHint('');
    let stream = null;
    let timer = 0;
    let stopped = false;
    let detector = null;
    const stop = () => {
      clearTimeout(timer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = null;
    };
    const decodeFrame = async (v) => {
      if (!v || v.readyState < 2 || !v.videoWidth) return null;
      if (detector) {
        const codes = await detector.detect(v);
        return codes && codes[0] ? codes[0].rawValue : null;
      }
      const c = canvasRef.current;
      const scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
      const w = Math.round(v.videoWidth * scale);
      const h = Math.round(v.videoHeight * scale);
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(v, 0, 0, w, h);
      const img = ctx.getImageData(0, 0, w, h);
      const hit = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
      return hit ? hit.data : null;
    };
    (async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nocam');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (stopped) return stop();
        const v = videoRef.current;
        v.srcObject = stream;
        await v.play().catch(() => {});
        if (typeof window.BarcodeDetector !== 'undefined') {
          try {
            const fmts = await window.BarcodeDetector.getSupportedFormats();
            if (fmts.includes('qr_code')) detector = new window.BarcodeDetector({ formats: ['qr_code'] });
          } catch {
            detector = null;
          }
        }
        const tick = async () => {
          if (stopped) return;
          try {
            const text = await decodeFrame(v);
            if (text) {
              const r = parseRef.current(text);
              if (r) {
                stopped = true;
                stop();
                buzz(40);
                resultRef.current(r);
                return;
              }
              setHint(wrongMsg || tr('notStation'));
            }
          } catch {
            /* keep trying */
          }
          timer = setTimeout(tick, 200);
        };
        tick();
      } catch (e) {
        setErr(
          e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')
            ? tr('camBlocked')
            : tr('noCam')
        );
      }
    })();
    return () => {
      stopped = true;
      stop();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label={title || tr('scanTitle')} className="fixed inset-0 z-[70] bg-black text-ivory-50 modal-backdrop" data-testid={testId}>
      <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" playsInline muted autoPlay aria-hidden="true" />
      <canvas ref={canvasRef} className="hidden" />
      <div className="absolute inset-0 flex flex-col overflow-y-auto">
        <div className="safe-top safe-x pb-3 flex items-center bg-gradient-to-b from-black/70 to-transparent">
          <h2 className="flex-1 font-display font-black text-xl">{title || tr('scanTitle')}</h2>
          <button ref={closeBtnRef} onClick={onClose} aria-label={tr('closeScanner')} className="btn-press w-12 h-12 rounded-full bg-white/15 flex items-center justify-center" data-testid="close-scanner">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="flex-1 flex items-center justify-center px-8 py-2 [@media(max-height:480px)]:hidden">
          <div className="relative w-full aspect-square" style={{ maxWidth: 'min(280px, 45vh)' }}>
            {['top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl', 'top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl', 'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl', 'bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl'].map((c) => (
              <span key={c} className={`absolute w-12 h-12 border-gold-400 ${c}`} />
            ))}
          </div>
        </div>
        <div className="safe-x safe-bottom pt-4 bg-gradient-to-t from-black/80 to-transparent space-y-3">
          {err ? (
            <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold" data-testid="scanner-error">{err}</p>
          ) : (
            <p className="text-center text-lg font-bold">{hint || prompt || tr('pointCam')}</p>
          )}
          <div className="max-w-md mx-auto">
            <BigButton variant="ivory" onClick={onTypeInstead} testId="scanner-type">
              <KeyRound className="w-5 h-5" /> {typeLabel || tr('typeInstead')}
            </BigButton>
          </div>
        </div>
      </div>
    </div>
  );
}

const KEY_DEALER = 'pokerrun.dealerUnlocked';

/** Secret Dealer mode: after the dealer's own PIN, type (or scan) a player's name to get their personal code. */
function DealerModal({ open, onClose, config }) {
  const [dealer, setDealer] = useState(() => {
    const v = sessionGet(KEY_DEALER);
    return v === '0' || v === '1' ? Number(v) : null;
  });
  const [pin, setPin] = useState('');
  const [pinErr, setPinErr] = useState(false);
  const [name, setName] = useState('');
  const [scanning, setScanning] = useState(false);
  useEffect(() => {
    if (!open) {
      setPin('');
      setPinErr(false);
      setName('');
    }
  }, [open]);
  const shared = config.dealerMode !== 'personal';
  const code = dealer !== null && name.trim() ? dealerCode(dealer, name, config) : '';

  let body;
  if (shared) {
    body = <p className="text-lg">{tr('dealerShared')}</p>;
  } else if (dealer === null) {
    body = (
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const j = config.pins.indexOf(pin);
          if (j < 0) {
            setPinErr(true);
            return;
          }
          setDealer(j);
          sessionSet(KEY_DEALER, String(j));
        }}
      >
        <p className="text-ivory-100/90">{tr('dealerIntro')}</p>
        <label className="block">
          <span className="block font-bold text-lg mb-2">{tr('dealerOwnPin')}</span>
          <input
            className={`${inputCls} text-center text-3xl tracking-[0.5em]`}
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
              setPinErr(false);
            }}
            inputMode="numeric"
            pattern="[0-9]*"
            type="password"
            placeholder="••••"
            data-testid="dealer-pin"
            aria-label={tr('dealerOwnPin')}
          />
        </label>
        {pinErr && <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold">{tr('dealerWrongPin')}</p>}
        <BigButton type="submit" disabled={pin.length !== 4} testId="dealer-enter">
          {tr('enter')}
        </BigButton>
      </form>
    );
  } else {
    body = (
      <div className="space-y-4">
        <p className="font-bold text-gold-300">{tr('dealerYouAre', { n: dealer + 1 })}</p>
        <BigButton variant="ivory" onClick={() => setScanning(true)} testId="dealer-scan">
          <ScanLine className="w-5 h-5" /> {tr('scanPlayer')}
        </BigButton>
        <label className="block">
          <span className="block font-bold text-lg mb-2">{tr('playerNameLbl')}</span>
          <input
            className={inputCls}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={tr('namePh')}
            data-testid="dealer-player"
          />
          <span className="block mt-1 text-sm text-ivory-100/90">{tr('nameExactly')}</span>
        </label>
        {code && (
          <div className="rounded-3xl bg-ivory-50 text-ink px-4 py-3 text-center ring-4 ring-gold-400 pop-in">
            <div className="text-sm uppercase tracking-[0.18em] font-bold text-felt-700">{tr('codeFor', { name: name.trim() })}</div>
            <div className="font-sans font-black text-6xl tracking-[0.15em] tabular-nums" data-testid="dealer-code">
              {code}
            </div>
            <div className="text-sm text-ink/75">{tr('whisperCode')}</div>
          </div>
        )}
        {code && (
          <BigButton variant="ghost" onClick={() => setName('')} testId="dealer-next">
            {tr('nextPlayer')}
          </BigButton>
        )}
        <button
          className="w-full min-h-[48px] underline text-ivory-100/90"
          onClick={() => {
            setDealer(null);
            sessionSet(KEY_DEALER, '');
            onClose();
          }}
        >
          {tr('dealerLock')}
        </button>
      </div>
    );
  }
  return (
    <>
      <Modal open={open} onClose={onClose} title={tr('dealerTitle')} icon={<KeyRound className="w-6 h-6 text-gold-300" />} testId="dealer-modal">
        {body}
      </Modal>
      <ScannerModal
        open={open && scanning}
        testId="dealer-scanner"
        onClose={() => setScanning(false)}
        onTypeInstead={() => setScanning(false)}
        parse={(text) => readQr('player', text)}
        title={tr('scanPlayer')}
        prompt={tr('scanPlayerPrompt')}
        wrongMsg={tr('notPlayerCode')}
        typeLabel={tr('typeNameInstead')}
        onResult={(n) => {
          setScanning(false);
          setName(n);
        }}
      />
    </>
  );
}

/** Proof of a player's hand, for the host to scan at the showdown. */
function HandProof({ player }) {
  return (
    <div className="mt-4 rounded-2xl bg-ivory-50 text-ink p-3 flex items-center gap-3 text-left" data-testid="hand-proof">
      <QRCodeSVG text={qrPayload('hand', encodeSave(player))} className="w-28 h-28 shrink-0" />
      <div>
        <div className="font-bold">{tr('proofTitle')}</div>
        <div className="text-sm text-ink/75">{tr('proofHint')}</div>
      </div>
    </div>
  );
}

/** Meet & Greet: say hello to 3 different players (scan their hello QR or type their hello code) to earn a Joker. */
function HelloModal({ open, onClose, player, setPlayer, config, onCardChanged, notify }) {
  const [scanning, setScanning] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [sel, setSel] = useState(null);
  useEffect(() => {
    if (!open) {
      setName('');
      setCode('');
      setErr('');
      setSel(null);
    }
  }, [open]);
  const met = player.met || [];
  const jokerUsed = (player.discarded || []).length > 0;
  const hasJoker = met.length >= HELLOS_FOR_JOKER && !jokerUsed;
  const myCode = helloCode(player.name, config.salt);
  // A card in an open offer, or just received in a trade that may still be undone, can't be thrown away.
  const lockedSlot = player.trade && player.trade.offer ? player.trade.offer.slot : player.trade && player.trade.pending ? player.trade.pending.slot : null;

  const addMet = (n, avatar, c) => {
    const nn = dealerName(n);
    if (!nn) return setErr(tr('needPartner'));
    if (nn === dealerName(player.name)) return setErr(tr('helloSelf'));
    const already = met.find((m) => dealerName(m.n) === nn);
    if (already) return setErr(tr('helloAgain', { name: already.n }));
    if (normalizeWord(c) !== helloCode(n, config.salt)) return setErr(tr('helloBadCode', { name: n.trim() }));
    const next = [...met, { n: n.trim(), a: avatar || '🙂', c: helloCode(n, config.salt) }];
    setPlayer((p) => ({ ...p, met: next }));
    setErr('');
    setName('');
    setCode('');
    if (next.length === HELLOS_FOR_JOKER) {
      fireConfetti(1.6); // the Joker panel appears right here, no toast needed
    } else notify(tr('helloAdded', { name: n.trim(), n: next.length, total: HELLOS_FOR_JOKER }));
    return undefined;
  };

  const applyJoker = () => {
    const card = player.slots[sel];
    if (!card) return;
    const tmp = { ...player, slots: player.slots.map((c, i) => (i === sel ? null : c)), discarded: [...(player.discarded || []), card] };
    const { card: fresh, deckPos } = drawNext(tmp, config.salt);
    if (!fresh) return;
    const slot = sel;
    setPlayer((p) => ({ ...p, slots: p.slots.map((c, i) => (i === slot ? fresh : c)), deckPos, discarded: [...(p.discarded || []), card], joker: { swapped: card, got: fresh } }));
    onCardChanged(slot);
    notify(tr('jokerUsedToast', { gave: cardName(card), got: cardName(fresh) }));
    setSel(null);
  };

  return (
    <>
      <Modal open={open} onClose={onClose} title={tr('helloTitle')} icon={<Users className="w-6 h-6 text-gold-300" />} testId="hello-modal">
        <div className="space-y-4">
          <p className="text-ivory-100/90"><Rich text={tr('helloIntro', { n: HELLOS_FOR_JOKER })} /></p>
          <div className="rounded-2xl bg-ivory-50 text-ink p-3 flex items-center gap-3">
            <QRCodeSVG text={qrPayload('hello', packParts(myCode, player.avatar, player.name))} className="w-28 h-28 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-felt-700">{tr('helloMine')}</div>
              <div className="font-display font-black text-xl leading-tight break-words">
                {player.avatar} {player.name}
              </div>
              <div className="text-sm text-ink/75">{tr('helloCodeLbl')}</div>
              <div className="font-sans font-black text-3xl tracking-[0.2em] tabular-nums" data-testid="my-hello-code">
                {myCode}
              </div>
            </div>
          </div>

          <div data-testid="hello-progress">
            <div className="font-bold text-lg">{tr('helloProgress', { n: Math.min(met.length, HELLOS_FOR_JOKER), total: HELLOS_FOR_JOKER })}</div>
            <div className="mt-2 flex gap-2" aria-hidden="true">
              {Array.from({ length: HELLOS_FOR_JOKER }).map((_, i) => (
                <div key={i} className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl ${met[i] ? 'bg-gold-400/25 ring-2 ring-gold-400' : 'bg-white/5 border-2 border-dashed border-white/30'}`}>
                  {met[i] ? met[i].a : ''}
                </div>
              ))}
            </div>
            {met.length > 0 && <p className="mt-2 text-sm text-ivory-100/90">{met.map((m) => m.n).join(' · ')}</p>}
          </div>

          {!jokerUsed && met.length < HELLOS_FOR_JOKER && (
            <>
              <BigButton onClick={() => setScanning(true)} testId="hello-scan">
                <ScanLine className="w-5 h-5" /> {tr('helloScan')}
              </BigButton>
              <form
                className="space-y-2 rounded-2xl bg-white/5 border border-white/25 p-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  addMet(name, '🙂', code);
                }}
              >
                <span className="block text-sm font-bold text-ivory-100/90">{tr('helloType')}</span>
                <input className={inputCls} value={name} onChange={(e) => { setName(e.target.value.slice(0, 24)); setErr(''); }} placeholder={tr('playerNameLbl')} autoComplete="off" autoCorrect="off" spellCheck={false} data-testid="hello-name" aria-label={tr('playerNameLbl')} />
                <input className={`${inputCls} text-center uppercase tracking-[0.2em]`} value={code} onChange={(e) => { setCode(e.target.value.slice(0, 4)); setErr(''); }} placeholder={tr('helloCodeLbl')} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} data-testid="hello-code" aria-label={tr('helloCodeLbl')} />
                {err && <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold">{err}</p>}
                <BigButton type="submit" variant="ivory" disabled={!name.trim() || code.trim().length < 4} testId="hello-add">
                  {tr('helloAdd')}
                </BigButton>
              </form>
            </>
          )}

          {hasJoker && (
            <div className="rounded-2xl bg-gold-400/15 border-2 border-gold-400 p-3 space-y-3" data-testid="joker-panel">
              <div className="flex items-center gap-2 font-display font-black text-2xl text-gold-300">
                <Sparkles className="w-6 h-6" /> {tr('jokerTitle')}
              </div>
              <p>{tr('jokerHelp')}</p>
              {lockedSlot !== null && <p className="text-sm font-bold text-ivory-100/90">{tr('jokerBlocked')}</p>}
              <div className="grid grid-cols-5 gap-2 pt-2">
                {player.slots.map((c, i) => (
                  <button
                    key={i}
                    type="button"
                    disabled={!c || i === lockedSlot}
                    onClick={() => setSel(i)}
                    className={`btn-press relative aspect-[5/7] rounded-lg ${i === lockedSlot ? 'opacity-40' : ''}`}
                    aria-pressed={sel === i}
                    aria-label={c ? tr('chooseCard', { card: cardName(c) }) : tr('stationLocked', { n: i + 1 })}
                    data-testid={`joker-pick-${i + 1}`}
                  >
                    {c ? <CardFace card={c} size="sm" highlight={sel === i} /> : <CardBack station={i + 1} size="sm" />}
                    {sel === i && (
                      <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-gold-400 text-felt-950 flex items-center justify-center shadow" aria-hidden="true">
                        <Check className="w-5 h-5" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <BigButton disabled={sel === null} onClick={applyJoker} testId="joker-use">
                <Sparkles className="w-5 h-5" /> {tr('jokerUse')}
              </BigButton>
            </div>
          )}
          {jokerUsed && player.joker && (
            <p className="rounded-2xl bg-white/5 border border-white/25 p-3 font-bold" data-testid="joker-done">
              {tr('jokerDone', { gave: cardName(player.joker.swapped), got: cardName(player.joker.got) })}
            </p>
          )}
        </div>
      </Modal>
      <ScannerModal
        open={open && scanning}
        testId="hello-scanner"
        onClose={() => setScanning(false)}
        onTypeInstead={() => setScanning(false)}
        parse={(text) => readQr('hello', text)}
        title={tr('helloScan')}
        prompt={tr('helloScanPrompt')}
        wrongMsg={tr('notHelloCode')}
        typeLabel={tr('typeNameInstead')}
        onResult={(v) => {
          setScanning(false);
          const [c, a, n] = unpackParts(v);
          addMet(n || '', a, c);
        }}
      />
    </>
  );
}

/** Host's big-screen ending: reveal players from last place to first, winner last with confetti. */
function RevealOverlay({ open, onClose, entries }) {
  const rootRef = useRef(null);
  const closeRef = useRef(null);
  useScrollLock(open);
  useOverlay(open, onClose, rootRef, closeRef);
  const [step, setStep] = useState(0);
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (open) {
      setStep(0);
      setCount(0);
    }
  }, [open]);
  const n = entries.length;
  const tiedTop = n ? entries.filter((e) => e.h.score === entries[0].h.score).length : 0; // players sharing first place
  const tie = tiedTop > 1;
  const shown = entries.slice(n - step); // revealed so far (best first)
  const current = step > 0 ? entries[n - step] : null;
  const isWinner = step === n && n > 0;
  const next = () => {
    // Everyone tied for first is revealed together, after the countdown.
    if (step >= n - tiedTop) {
      // drumroll countdown before the winner
      setCount(3);
      let k = 3;
      const id = setInterval(() => {
        k -= 1;
        setCount(k);
        if (k === 0) {
          clearInterval(id);
          setStep(n);
          fireConfetti(2.4);
          setTimeout(() => fireConfetti(2.4), 700);
        }
      }, 800);
      return;
    }
    setStep((s) => Math.min(n, s + 1));
  };
  if (!open) return null;
  return (
    <div ref={rootRef} role="dialog" aria-modal="true" aria-label={tr('revealTitle')} className="fixed inset-0 z-[80] felt-bg overflow-y-auto modal-backdrop" data-testid="reveal">
      <div className="min-h-full safe-top safe-x flex flex-col max-w-5xl mx-auto">
        <div className="flex items-center justify-between">
          <span className="uppercase tracking-[0.18em] text-gold-300 font-bold text-sm">{tr('revealTitle')}</span>
          <button ref={closeRef} onClick={onClose} aria-label={tr('close')} className="btn-press w-12 h-12 rounded-full bg-white/10 flex items-center justify-center" data-testid="reveal-close">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center py-2" aria-live="polite">
          {count > 0 ? (
            <div className="font-sans font-black text-[9rem] leading-none gold-text pop-in" key={count} data-testid="reveal-count">
              {count}
            </div>
          ) : current ? (
            <div className="w-full pop-in" key={step} data-testid="reveal-current">
              <div className={`font-display font-black ${isWinner ? 'text-5xl [@media(min-width:1024px)_and_(min-height:820px)]:text-7xl gold-text' : 'text-3xl [@media(min-width:1024px)_and_(min-height:820px)]:text-5xl text-gold-300'}`}>
                {isWinner ? (tie ? tr('revealTie') : tr('revealWinner')) : tr('revealPlace', { n: n - step + 1 })}
              </div>
              <div className={`mt-2 grid gap-4 ${isWinner && tie ? 'sm:grid-cols-2' : ''}`}>
                {(isWinner ? entries.slice(0, tiedTop) : [current]).map((e) => (
                  <div key={e.p.name}>
                    <div
                      className={`mx-auto w-20 h-20 [@media(min-width:1024px)_and_(min-height:820px)]:w-32 [@media(min-width:1024px)_and_(min-height:820px)]:h-32 [@media(max-height:480px)]:hidden rounded-full bg-ivory-50/10 ring-4 ring-gold-400 flex items-center justify-center text-5xl [@media(min-width:1024px)_and_(min-height:820px)]:text-7xl ${isWinner ? 'glow' : ''}`}
                    >
                      {e.p.avatar}
                    </div>
                    <div className="mt-1 font-display font-black text-4xl [@media(min-width:1024px)_and_(min-height:820px)]:text-6xl break-words" data-testid="reveal-name">
                      {e.p.name}
                    </div>
                    <div className="mt-2 mx-auto max-w-md [@media(max-height:820px)]:max-w-sm [@media(min-width:1024px)_and_(min-height:820px)]:max-w-xl grid grid-cols-5 gap-2">
                      {e.p.slots.map((c, i) => (
                        <div key={i} className="aspect-[5/7]">
                          {c ? <CardFace card={c} size="sm" highlight={isWinner} /> : <CardBack station={i + 1} size="sm" />}
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 font-display font-black text-2xl [@media(min-width:1024px)_and_(min-height:820px)]:text-4xl">{e.h.title}</div>
                    <div className="font-sans font-black text-5xl [@media(min-width:1024px)_and_(min-height:820px)]:text-7xl tabular-nums" data-testid="reveal-score">{e.h.score}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <div className="font-display font-black text-5xl gold-text">{tr('revealReady')}</div>
              <p className="mt-2 text-lg text-ivory-100/90">{tr('revealHint', { n })}</p>
            </div>
          )}
        </div>
        {shown.length > (isWinner ? tiedTop : 1) && (
          <ol className="mb-2 space-y-1 text-ivory-100/90 [@media(min-width:1024px)_and_(min-height:820px)]:text-xl" data-testid="reveal-list">
            {shown.slice(isWinner ? tiedTop : 1, (isWinner ? tiedTop : 1) + 3).map((e) => (
              <li key={e.p.name} className="flex items-center gap-2">
                <span className="w-8 text-right font-sans font-black tabular-nums text-gold-300">{entries.indexOf(e) + 1}</span>
                <span className="text-xl" aria-hidden="true">{e.p.avatar}</span>
                <span className="flex-1 font-bold">{e.p.name}</span>
                <span className="tabular-nums font-bold">{e.h.score}</span>
              </li>
            ))}
          </ol>
        )}
        <div className="sticky bottom-0 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-felt-900/90">
          {step < n ? (
            <BigButton onClick={next} disabled={count > 0} testId="reveal-next">
              {step >= n - tiedTop ? tr('revealWinnerBtn') : tr('revealNext')}
            </BigButton>
          ) : (
            <BigButton onClick={() => fireConfetti(2.4)} testId="reveal-celebrate">
              <PartyPopper className="w-6 h-6" /> {tr('celebrate')}
            </BigButton>
          )}
        </div>
      </div>
    </div>
  );
}

const KEY_CHECKS = 'pokerrun.hostChecks.v1';

/** Host: scan each player's showdown QR, verify the cards, match trade receipts and rank everyone. */
function HostCheckModal({ open, onClose, config }) {
  const [saves, setSaves] = useState(() => {
    try {
      return JSON.parse(store.get(KEY_CHECKS) || '[]');
    } catch {
      return [];
    }
  });
  const [scanning, setScanning] = useState(false);
  const [paste, setPaste] = useState('');
  const [err, setErr] = useState('');
  const [clearArm, setClearArm] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const persist = (list) => {
    setSaves(list);
    store.set(KEY_CHECKS, JSON.stringify(list));
  };
  const add = (raw) => {
    const save = readQr('hand', raw) || String(raw).trim();
    const d = decodeSave(save);
    if (!d) {
      setErr(tr('badHand'));
      return false;
    }
    setErr('');
    const key = dealerName(d.player.name);
    persist([...saves.filter((s) => {
      const o = decodeSave(s);
      return !o || dealerName(o.player.name) !== key;
    }), save]);
    return true;
  };
  const rows = useMemo(() => {
    const list = saves.map((s) => decodeSave(s)).filter(Boolean).map((d) => d.player);
    // Every trade receipt should appear on exactly two phones, each naming the other as partner.
    const receipts = {};
    for (const p of list) for (const x of p.trades || []) (receipts[x.receipt] = receipts[x.receipt] || []).push({ name: p.name, partner: x.partner });
    return list
      .map((p) => {
        const v = verifyHand(p, config.salt, config.tradeLimit || 2);
        const h = describeHand(p.slots);
        const trades = (p.trades || []).map((x) => {
          const entries = receipts[x.receipt] || [];
          const others = entries.filter((e) => e.name !== p.name);
          if (entries.length > 2) return { status: 'bad', partner: x.partner };
          if (!others.length) return { status: 'waiting', partner: x.partner };
          const o = others[0];
          const consistent = dealerName(o.partner || o.name) === dealerName(p.name) || !o.partner;
          const mine = !x.partner || dealerName(x.partner) === dealerName(o.name);
          return { status: consistent && mine ? 'ok' : 'bad', partner: o.name };
        });
        return { p, ok: v.ok, problems: v.problems, h, complete: p.slots.every(Boolean), trades };
      })
      // Genuine hands first (a failed check never outranks anyone), then complete hands, then score.
      .sort((a, b) => Number(b.ok) - Number(a.ok) || Number(b.complete) - Number(a.complete) || (b.h.score ?? -1) - (a.h.score ?? -1));
  }, [saves, config.salt]);

  return (
    <>
      <Modal open={open} onClose={onClose} title={tr('checkTitle')} icon={<ShieldCheck className="w-6 h-6 text-gold-300" />} testId="check-modal">
        <div className="space-y-4">
          <p className="text-ivory-100/90">{tr('checkIntro')}</p>
          <BigButton onClick={() => setScanning(true)} testId="check-scan">
            <ScanLine className="w-5 h-5" /> {tr('checkScan')}
          </BigButton>
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (add(paste)) setPaste('');
            }}
          >
            <span className="block text-sm font-bold text-ivory-100/90">{tr('checkPaste')}</span>
            <textarea
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              rows={2}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="PR1-…"
              className="w-full rounded-2xl bg-ivory-50 text-ink p-3 font-mono text-base break-all"
              data-testid="check-input"
              aria-label={tr('checkPaste')}
            />
            <BigButton type="submit" variant="ivory" disabled={!paste.trim()} testId="check-add">
              {tr('checkAdd')}
            </BigButton>
          </form>
          {err && <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold">{err}</p>}
          {rows.filter((r) => r.ok && r.complete).length > 0 && (
            <BigButton variant="ivory" onClick={() => setRevealing(true)} testId="reveal-btn">
              <Trophy className="w-5 h-5" /> {tr('revealBtn')}
            </BigButton>
          )}
          <ol className="space-y-2" data-testid="check-list">
            {rows.map(({ p, ok, problems, h, complete, trades }, i) => (
              <li
                key={p.name}
                className={`rounded-2xl p-3 border-2 ${i === 0 && ok && complete ? 'border-gold-400 bg-gold-400/15' : 'border-white/20 bg-white/5'}`}
                data-testid="check-row"
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 text-center font-sans font-black text-2xl text-gold-300 tabular-nums">{ok ? i + 1 : '—'}</span>
                  <span className="text-3xl" aria-hidden="true">{p.avatar}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-lg leading-tight break-words">{p.name}</div>
                    <div className="text-ivory-100/90 leading-tight">{h.title}</div>
                  </div>
                  <div className="font-sans font-black text-2xl tabular-nums">{complete ? h.score : `${p.slots.filter(Boolean).length}/5`}</div>
                </div>
                <ul className="mt-2 space-y-1 text-sm font-bold">
                  <li className={ok ? 'text-gold-300' : 'text-red-200'} data-testid="check-verdict">
                    {ok ? <Check className="inline w-4 h-4 -mt-0.5" /> : <AlertTriangle className="inline w-4 h-4 -mt-0.5" />} {ok ? tr('checkOk') : tr('checkBad')}
                  </li>
                  {p.joinNo > 1 && <li className="text-red-200">⚠︎ {tr('checkJoins', { n: p.joinNo })}</li>}
                  {!ok && problems.includes('partners') && <li className="text-red-200">⚠︎ {tr('checkSamePartner')}</li>}
                  {!ok && problems.includes('met') && <li className="text-red-200">⚠︎ {tr('checkBadHello')}</li>}
                  {trades.map((x, k) => (
                    <li key={k} className={x.status === 'ok' ? 'text-gold-300' : x.status === 'bad' ? 'text-red-200' : 'text-ivory-100/90'}>
                      {x.status === 'ok' ? tr('checkTradeOk', { name: x.partner }) : x.status === 'bad' ? `⚠︎ ${tr('checkTradeBad')}` : tr('checkTradeWaiting', { name: x.partner || tr('unknownPlayer') })}
                    </li>
                  ))}
                  {(p.discarded || []).length > 0 && <li className="text-ivory-100/90">{tr('checkJoker')}</li>}
                </ul>
              </li>
            ))}
          </ol>
          {saves.length > 0 && (
            <BigButton
              variant={clearArm ? 'red' : 'ghost'}
              onClick={() => {
                if (!clearArm) {
                  setClearArm(true);
                  return;
                }
                persist([]);
                setClearArm(false);
              }}
              testId="check-clear"
            >
              {clearArm ? tr('checkClearConfirm') : tr('checkClear')}
            </BigButton>
          )}
        </div>
      </Modal>
      <RevealOverlay open={open && revealing} onClose={() => setRevealing(false)} entries={rows.filter((r) => r.ok && r.complete)} />
      <ScannerModal
        open={open && scanning}
        testId="check-scanner"
        onClose={() => setScanning(false)}
        onTypeInstead={() => setScanning(false)}
        parse={(text) => readQr('hand', text)}
        title={tr('checkScan')}
        prompt={tr('checkScanPrompt')}
        wrongMsg={tr('notHandCode')}
        typeLabel={tr('close')}
        onResult={(save) => {
          setScanning(false);
          add(save);
        }}
      />
    </>
  );
}

function HostPanel({ open, onClose, config, onSave, onReset, onPrint, onCheck }) {
  const [authed, setAuthed] = useState(false);
  const [pin, setPin] = useState('');
  const [pinErr, setPinErr] = useState(false);
  const [draft, setDraft] = useState(config);
  const [errs, setErrs] = useState([]);
  const [resetArm, setResetArm] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (open) {
      setPin('');
      setPinErr(false);
      setDraft({ ...config, prompts: config.prompts.map((_, i) => plainText(stationPrompt(config, i))) });
      setErrs([]);
      setResetArm(false);
      setCopied(false);
    } else {
      setAuthed(false);
    }
  }, [open, config]);

  const validate = (d) => {
    const e = [];
    const words = d.words.map(normalizeWord);
    if (words.some((w) => !/^[A-Z0-9]{2,16}$/.test(w))) e.push(tr('errWords'));
    if (new Set(words).size !== 3) e.push(tr('errWordsDup'));
    if (d.pins.some((p) => !/^\d{4}$/.test(p))) e.push(tr('errPins'));
    if (d.pins[0] === d.pins[1]) e.push(tr('errPinsDup'));
    if (!d.salt.trim()) e.push(tr('errSalt'));
    return e;
  };
  /** Validate and save the draft; returns true when saved. */
  const saveDraft = () => {
    // Untouched default prompts (in either language) are stored as "default" so they stay bilingual.
    const prompts = draft.prompts.map((pr, i) => (isDefaultPrompt(draft, i) ? DEFAULT_CONFIG.prompts[i] : plainText(pr)));
    const d = { ...draft, prompts, words: draft.words.map(normalizeWord), salt: draft.salt.trim() };
    const e = validate(d);
    setErrs(e);
    if (e.length) return false;
    onSave(d);
    return true;
  };
  const set = (field, i, v) => setDraft((d) => ({ ...d, [field]: d[field].map((x, k) => (k === i ? v : x)) }));
  const base = (draft.baseUrl || defaultBaseUrl()).trim();
  const joinLink = base + (isCustomConfig(config) ? `?g=${encodeConfig(config)}` : '');

  if (!open) return null;
  if (!authed) {
    return (
      <Modal open={open} onClose={onClose} title={tr('hostTitle')} icon={<Lock className="w-6 h-6 text-gold-300" />} testId="host-modal">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (pin === '0000') setAuthed(true);
            else setPinErr(true);
          }}
        >
          <label className="block">
            <span className="block font-bold text-lg mb-2">{tr('hostPin')}</span>
            <input
              className={`${inputCls} text-center text-3xl tracking-[0.5em]`}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                setPinErr(false);
              }}
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder="••••"
              type="password"
              data-testid="host-pin"
              aria-label={tr('hostPin')}
            />
          </label>
          {pinErr && <p role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold">{tr('wrongPin')}</p>}
          <BigButton type="submit" disabled={pin.length !== 4} testId="host-enter">{tr('enter')}</BigButton>
        </form>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title={tr('hostTitle')} icon={<Settings className="w-6 h-6 text-gold-300" />} testId="host-modal">
      <div className="space-y-5">
        <section className="space-y-3">
          <h3 className="font-bold text-gold-300 uppercase tracking-[0.18em] text-sm">{tr('houseStations')}</h3>
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
              <div className="font-bold">{tr('stationN', { n: i + 1, name: stationName(i) })}</div>
              <span className="block text-sm font-bold text-ivory-100/90">{tr('wordLbl')}</span>
              <input className={`${inputCls} uppercase`} value={draft.words[i]} onChange={(e) => set('words', i, e.target.value.toUpperCase())} autoCapitalize="characters" autoCorrect="off" spellCheck={false} aria-label={tr('wordAria', { n: i + 1 })} data-testid={`host-word-${i + 1}`} />
              <span className="block text-sm font-bold text-ivory-100/90">{tr('clueLbl')}</span>
              <textarea className="w-full rounded-xl bg-ivory-50 text-ink p-2 text-base" rows={3} value={draft.prompts[i]} onChange={(e) => set('prompts', i, e.target.value)} aria-label={tr('clueAria', { n: i + 1 })} />
            </div>
          ))}
        </section>
        <section className="space-y-3">
          <h3 className="font-bold text-gold-300 uppercase tracking-[0.18em] text-sm">{tr('dealerPins')}</h3>
          <div role="group" aria-label={tr('dealerModeLbl')} className="grid grid-cols-1 gap-2">
            {[
              ['shared', tr('dealerModeShared'), tr('dealerModeSharedSub')],
              ['personal', tr('dealerModePersonal'), tr('dealerModePersonalSub')],
            ].map(([m, label, sub]) => (
              <button
                key={m}
                type="button"
                aria-pressed={(draft.dealerMode || 'shared') === m}
                onClick={() => setDraft((d) => ({ ...d, dealerMode: m }))}
                className={`btn-press text-left rounded-2xl p-3 min-h-[56px] border-2 ${
                  (draft.dealerMode || 'shared') === m ? 'border-gold-400 bg-gold-400/15' : 'border-white/30 bg-white/5'
                }`}
                data-testid={`dealer-mode-${m}`}
              >
                <span className="block font-bold">{label}</span>
                <span className="block text-sm text-ivory-100/90">{sub}</span>
              </button>
            ))}
          </div>
          {[0, 1].map((j) => (
            <div key={j} className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
              <div className="font-bold">{tr('stationDealer', { s: j + 4, n: j + 1 })}</div>
              <span className="block text-sm font-bold text-ivory-100/90">{tr('pinLbl')}</span>
              <input className={`${inputCls} tracking-[0.4em]`} value={draft.pins[j]} onChange={(e) => set('pins', j, e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" pattern="[0-9]*" aria-label={tr('dealerPin', { n: j + 1 })} data-testid={`host-pin-${j + 1}`} />
              <span className="block text-sm font-bold text-ivory-100/90">{tr('promptLbl')}</span>
              <textarea className="w-full rounded-xl bg-ivory-50 text-ink p-2 text-base" rows={3} value={draft.prompts[j + 3]} onChange={(e) => set('prompts', j + 3, e.target.value)} aria-label={tr('dealerPromptAria', { n: j + 1 })} />
            </div>
          ))}
        </section>
        <section className="space-y-2">
          <h3 className="font-bold text-gold-300 uppercase tracking-[0.18em] text-sm">{tr('tradesPerPlayer')}</h3>
          <div role="group" aria-label={tr('tradesPerPlayer')} className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={(draft.tradeLimit || 2) === n}
                onClick={() => setDraft((d) => ({ ...d, tradeLimit: n }))}
                className={`btn-press min-h-[56px] rounded-2xl font-sans font-black text-2xl border-2 ${(draft.tradeLimit || 2) === n ? 'border-gold-400 bg-gold-400/15' : 'border-white/30 bg-white/5'}`}
                data-testid={`trade-limit-${n}`}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="text-sm text-ivory-100/90">{tr('tradesPerPlayerHelp')}</p>
        </section>
        <section className="space-y-2">
          <h3 className="font-bold text-gold-300 uppercase tracking-[0.18em] text-sm">{tr('advanced')}</h3>
          <label className="block">
            <span className="block text-sm mb-1">{tr('saltLbl')}</span>
            <input className={`${inputCls} text-base`} value={draft.salt} onChange={(e) => setDraft((d) => ({ ...d, salt: e.target.value }))} autoCorrect="off" spellCheck={false} />
          </label>
          <label className="block">
            <span className="block text-sm mb-1">{tr('baseUrlLbl')}</span>
            <input className={`${inputCls} text-base`} value={draft.baseUrl} placeholder={defaultBaseUrl()} onChange={(e) => setDraft((d) => ({ ...d, baseUrl: e.target.value.trim() }))} autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="url" />
          </label>
          {!/^https?:\/\//.test(base) && <p className="text-sm text-red-300">{tr('needHttps')}</p>}
        </section>
        {errs.length > 0 && (
          <ul role="alert" className="rounded-xl px-3 py-2 bg-red-800 border border-red-300/60 font-bold list-disc pl-6">
            {errs.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}
        <BigButton testId="host-save" onClick={saveDraft}>
          <Save className="w-5 h-5" /> {tr('saveSettings')}
        </BigButton>
        <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
          <div className="font-bold">{tr('joinLink')}</div>
          <p className="text-sm text-ivory-100/90 break-all">{joinLink}</p>
          <p className="text-sm text-ivory-100/90">{tr('joinLinkNote')}</p>
          <button className="btn-press min-h-[48px] px-4 rounded-xl bg-white/10 font-bold inline-flex items-center gap-2" onClick={async () => setCopied(await copyText(joinLink))}>
            <Copy className="w-4 h-4" /> {copied ? tr('copied') : tr('copyLink')}
          </button>
        </div>
        <BigButton onClick={onCheck} testId="check-hands">
          <ShieldCheck className="w-5 h-5" /> {tr('checkTitle')}
        </BigButton>
        <BigButton variant="ivory" onClick={() => saveDraft() && onPrint()} testId="print-clues">
          <Printer className="w-5 h-5" /> {tr('printClues')}
        </BigButton>
        {!resetArm ? (
          <BigButton variant="ghost" onClick={() => setResetArm(true)}>
            <RotateCcw className="w-5 h-5" /> {tr('reset')}
          </BigButton>
        ) : (
          <BigButton variant="red" onClick={onReset} testId="confirm-reset">
            <AlertTriangle className="w-5 h-5" /> {tr('resetConfirm')}
          </BigButton>
        )}
      </div>
    </Modal>
  );
}

/** Short label in both languages, e.g. "Secret word · Mot secret". */
function both(key, vars) {
  const en = tr(key, vars, 'en');
  const fr = tr(key, vars, 'fr');
  return en === fr ? en : `${en} · ${fr}`;
}
/** Two stacked lines: English, then French in italics (skipped when identical). */
function Both({ en, fr, className = '' }) {
  return (
    <div className={className}>
      <p lang="en">
        <Rich text={en} />
      </p>
      {fr && fr !== en && (
        <p lang="fr" className="italic">
          <Rich text={fr} />
        </p>
      )}
    </div>
  );
}

function PrintView({ config, onClose }) {
  const base = (config.baseUrl || defaultBaseUrl()).trim();
  const g = isCustomConfig(config) ? `&g=${encodeConfig(config)}` : '';
  const joinUrl = base + (g ? `?${g.slice(1)}` : '');
  return (
    <div className="print-sheet fixed inset-0 z-[90] overflow-y-auto bg-stone-100 text-ink" data-testid="print-view">
      <div className="no-print sticky top-0 z-10 safe-top safe-x pb-3 bg-felt-900 text-ivory-50 flex items-center gap-2 shadow-lg">
        <button onClick={onClose} className="btn-press min-h-[48px] px-3 rounded-xl bg-white/10 font-bold flex items-center gap-1">
          <ChevronLeft className="w-5 h-5" /> <span className="max-[359px]:sr-only">{tr('back')}</span>
        </button>
        <h1 className="flex-1 font-display font-black text-lg leading-tight">{tr('clueCards')}</h1>
        <button onClick={() => window.print()} className="btn-press min-h-[48px] px-4 rounded-xl bg-gold-400 text-felt-950 font-bold flex items-center gap-2">
          <Printer className="w-5 h-5" /> {tr('print')}
        </button>
      </div>
      <div className="p-4 max-w-3xl mx-auto">
        <p className="no-print mb-4 text-ink/80">{tr('printHelp')}</p>
        <div className="print-grid grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="clue-card rounded-2xl border-2 border-dashed border-stone-400 bg-white p-4 flex flex-col items-center text-center shadow">
              <div className="flex items-center gap-1 text-sm uppercase tracking-[0.18em] font-bold text-felt-700">
                <SuitIcon suit={SUITS[i]} className="w-4 h-4" /> Station {i + 1}
              </div>
              <div className="font-display font-black text-2xl mt-1 leading-tight">
                {stationName(i, 'en')}
                <span className="block text-lg opacity-70">{stationName(i, 'fr')}</span>
              </div>
              <Both className="mt-1 text-ink/75 text-sm space-y-0.5" en={stationPrompt(config, i, 'en')} fr={stationPrompt(config, i, 'fr')} />
              <div className="mt-3 text-xs uppercase tracking-[0.18em] text-ink/75">{both('secretWord')}</div>
              <div className="font-display font-black text-4xl tracking-widest">{config.words[i]}</div>
              <QRCodeSVG text={`${base}?code=${encodeURIComponent(config.words[i])}${g}`} className="w-36 h-36 mt-3" />
              <Both className="mt-2 text-xs text-ink/75 space-y-0.5" en={tr('scanOrType', null, 'en')} fr={tr('scanOrType', null, 'fr')} />
              <Both className="mt-1 text-xs text-ink/75 space-y-0.5" en={tr('installedScan', null, 'en')} fr={tr('installedScan', null, 'fr')} />
            </div>
          ))}
          {[0, 1].map((j) => (
            <div key={j} className="clue-card rounded-2xl border-2 border-dashed border-stone-400 bg-white p-4 flex flex-col items-center text-center shadow">
              <div className="text-sm uppercase tracking-[0.18em] font-bold text-suitred">{both('topSecret', { n: j + 4 })}</div>
              <div className="font-display font-black text-2xl mt-1 leading-tight">
                {tr('giveDealer', { n: j + 1 }, 'en')}
                <span className="block text-lg opacity-70">{tr('giveDealer', { n: j + 1 }, 'fr')}</span>
              </div>
              <Both
                className="mt-1 text-ink/75 text-sm space-y-0.5"
                en={tr('dealerReminder', { prompt: stationPrompt(config, j + 3, 'en') }, 'en')}
                fr={tr('dealerReminder', { prompt: stationPrompt(config, j + 3, 'fr') }, 'fr')}
              />
              {config.dealerMode === 'personal' && (
                <Both className="mt-2 text-ink text-sm font-bold space-y-0.5" en={tr('dealerHowTo', null, 'en')} fr={tr('dealerHowTo', null, 'fr')} />
              )}
              <div className="mt-3 text-xs uppercase tracking-[0.18em] text-ink/75">{config.dealerMode === 'personal' ? both('dealerOwnPin') : both('yourPin')}</div>
              <div className="font-sans font-black text-6xl tracking-[0.15em] tabular-nums">{config.pins[j]}</div>
              <Both
                className="mt-2 text-xs text-ink/75 space-y-0.5"
                en={tr(config.dealerMode === 'personal' ? 'keepPinSecret' : 'whisper', null, 'en')}
                fr={tr(config.dealerMode === 'personal' ? 'keepPinSecret' : 'whisper', null, 'fr')}
              />
            </div>
          ))}
          <div className="clue-card rounded-2xl border-2 border-dashed border-stone-400 bg-white p-4 flex flex-col items-center text-center shadow">
            <div className="text-sm uppercase tracking-[0.18em] font-bold text-felt-700">{both('startHere')}</div>
            <div className="font-display font-black text-2xl mt-1 leading-tight">
              {tr('joinRun', null, 'en')}
              <span className="block text-lg opacity-70">{tr('joinRun', null, 'fr')}</span>
            </div>
            <QRCodeSVG text={joinUrl} className="w-36 h-36 mt-3" />
            <p className="mt-2 text-xs text-ink/75 break-all">{joinUrl}</p>
            <Both className="mt-1 text-xs text-ink/75 space-y-0.5" en={tr('keepOpen', null, 'en')} fr={tr('keepOpen', null, 'fr')} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * 5. APP
 * ===================================================================== */

export default function App() {
  const [lang, setLangState] = useState(() => {
    const saved = store.get(KEY_LANG);
    return saved === 'fr' || saved === 'en' ? saved : detectLang();
  });
  setLang(lang); // every component below renders in this language
  const changeLang = useCallback((l) => {
    setLangState(l);
    store.set(KEY_LANG, l);
  }, []);
  useEffect(() => {
    try {
      document.documentElement.lang = lang;
      document.title = tr('appTitle', null, lang);
    } catch {
      /* ignore */
    }
  }, [lang]);
  const [config, setConfigState] = useState(loadConfig);
  const [player, setPlayerState] = useState(loadPlayer);
  const configRef = useRef(config);
  const playerRef = useRef(player);
  const [revealed, setRevealed] = useState(() => new Set((player ? player.slots : []).map((c, i) => (c ? i : -1)).filter((i) => i >= 0)));
  const [modal, setModal] = useState(null);
  const [showdown, setShowdown] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [toast, setToast] = useState(null);
  const [pendingCode, setPendingCode] = useState(() => store.get(KEY_PENDING));
  const [bannerHidden, setBannerHidden] = useState(() => sessionGet(KEY_BANNER) === '1');
  const inApp = useMemo(isInAppBrowser, []);
  const install = useInstall();
  const [scanning, setScanning] = useState(false);
  // A toast must never sit on top of a sheet, the showdown or the scanner: clear it when one opens.
  useEffect(() => {
    if (modal || showdown || scanning) setToast(null);
  }, [modal, showdown, scanning]);
  const toastTimer = useRef(0);
  const urlHandled = useRef(false);
  const showdownQueued = useRef(false);

  const setPlayer = useCallback((next) => {
    const val = typeof next === 'function' ? next(playerRef.current) : next;
    playerRef.current = val;
    setPlayerState(val);
    if (val) store.set(KEY_PLAYER, JSON.stringify(val));
    else store.del(KEY_PLAYER);
  }, []);
  const setConfig = useCallback((val) => {
    configRef.current = val;
    setConfigState(val);
    store.set(KEY_CONFIG, JSON.stringify({ ...val, v: 2 }));
  }, []);

  const notify = useCallback((msg, tone = 'good') => {
    setToast({ msg, tone });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), tone === 'bad' ? 8000 : 4000);
  }, []);

  /** Flip a slot face-down then face-up; celebrate pairs+; auto-open showdown at 5/5. */
  const animateReveal = useCallback((i) => {
    setRevealed((s) => {
      const n = new Set(s);
      n.delete(i);
      return n;
    });
    setTimeout(() => setRevealed((s) => new Set(s).add(i)), 160);
    setTimeout(() => {
      const p = playerRef.current;
      if (!p) return;
      buzz(50);
      const h = describeHand(p.slots);
      if (h.made) fireConfetti(h.cat >= 4 ? 1.6 : 1);
      if (p.slots.every(Boolean) && !p.showdownSeen && !showdownQueued.current) {
        // Mark it now so overlapping reveal timers (fast unlocks) can't queue it twice.
        showdownQueued.current = true;
        setPlayer((q) => (q ? { ...q, showdownSeen: true } : q));
        setTimeout(() => {
          showdownQueued.current = false;
          setModal(null);
          setShowdown(true);
        }, 1500);
      }
    }, 950);
  }, [setPlayer]);

  const doUnlock = useCallback(
    (raw) => {
      const p = playerRef.current;
      const cfg = configRef.current;
      const i = matchStation(raw, cfg, p ? p.name : '');
      if (i === MASTER_PIN) return { status: 'master' };
      if (i < 0) return { status: 'bad' };
      if (!p) return { status: 'nojoin', station: i };
      if (p.slots[i]) return { status: 'dup', station: i };
      const { card, deckPos } = drawNext(p, cfg.salt);
      if (!card) return { status: 'bad' };
      setPlayer({ ...p, slots: p.slots.map((c, k) => (k === i ? card : c)), deckPos });
      animateReveal(i);
      setTimeout(() => notify(tr('unlockedToast', { n: i + 1, card: cardName(card) })), 900);
      return { status: 'ok', station: i, card };
    },
    [animateReveal, notify, setPlayer]
  );

  const reportUrlUnlock = useCallback(
    (r) => {
      if (r.status === 'dup') notify(tr('dupToast', { n: r.station + 1 }), 'info');
      else if (r.status === 'master') notify(tr('masterPin'), 'bad');
      else if (r.status === 'bad') notify(tr('badQR'), 'bad');
    },
    [notify]
  );

  // Handle ?code= and ?g= once on load.
  useEffect(() => {
    if (urlHandled.current) return;
    urlHandled.current = true;
    let params;
    try {
      params = new URLSearchParams(window.location.search);
    } catch {
      return;
    }
    const g = params.get('g');
    const code = params.get('code');
    if (g) {
      const c = decodeConfig(g, configRef.current);
      if (c) setConfig({ ...configRef.current, ...c });
    }
    if (g || code) {
      params.delete('g');
      params.delete('code');
      const qs = params.toString();
      try {
        window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
      } catch {
        /* ignore */
      }
    }
    if (code) {
      if (playerRef.current) setTimeout(() => reportUrlUnlock(doUnlock(code)), 350);
      else {
        store.set(KEY_PENDING, code);
        setPendingCode(code);
      }
    }
  }, [doUnlock, reportUrlUnlock, setConfig]);

  const restoreFrom = (d) => {
    if (d.config) setConfig({ ...configRef.current, ...d.config });
    setPlayer(d.player);
    setRevealed(new Set(d.player.slots.map((c, i) => (c ? i : -1)).filter((i) => i >= 0)));
    setModal(null);
    store.del(KEY_PENDING);
    setPendingCode(null);
    notify(tr('welcomeBack', { name: d.player.name }));
  };

  const openInstall = async () => {
    if (install.canPrompt) {
      const ok = await install.promptInstall();
      if (ok) notify(tr('installedToast'));
      return;
    }
    setModal('install');
  };

  const onScan = (r) => {
    setScanning(false);
    if (r.g) {
      const c = decodeConfig(r.g, configRef.current);
      if (c) setConfig({ ...configRef.current, ...c });
    }
    if (r.code) setTimeout(() => reportUrlUnlock(doUnlock(r.code)), 250);
    else notify(tr('settingsLoaded'), 'info');
  };

  const join = (name, avatar) => {
    const joins = (Number(store.get(KEY_JOINS)) || 0) + 1;
    store.set(KEY_JOINS, String(joins));
    try {
      window.scrollTo(0, 0);
    } catch {
      /* ignore */
    }
    setPlayer({ ...newPlayer(name, avatar), joinNo: joins });
    setRevealed(new Set());
    if (pendingCode) {
      const code = pendingCode;
      store.del(KEY_PENDING);
      setPendingCode(null);
      setTimeout(() => reportUrlUnlock(doUnlock(code)), 500);
    }
  };

  const hostGear = (
    <div className="safe-x pb-2 flex justify-end" style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
      <button
        onClick={() => setModal('host')}
        aria-label={tr('hostTitle')}
        className="w-12 h-12 rounded-full flex items-center justify-center text-ivory-50/60 hover:text-ivory-50/90"
        data-testid="host-gear"
      >
        <Settings className="w-6 h-6" />
      </button>
    </div>
  );
  const sharedSheets = (
    <>
      <DealerModal open={modal === 'dealer'} onClose={() => setModal(null)} config={config} />
      <HostCheckModal open={modal === 'check'} onClose={() => setModal(null)} config={config} />
    </>
  );
  const hostPanel = (
    <HostPanel
      open={modal === 'host'}
      onClose={() => setModal(null)}
      config={config}
      onSave={(d) => {
        setConfig(d);
        notify(tr('hostSaved'));
      }}
      onPrint={() => {
        setModal(null);
        setPrinting(true);
      }}
      onCheck={() => setModal('check')}
      onReset={() => {
        [KEY_PLAYER, KEY_CONFIG, KEY_PENDING, KEY_JOINS, KEY_CHECKS].forEach((k) => store.del(k));
        setConfig({ ...DEFAULT_CONFIG });
        store.del(KEY_CONFIG);
        setPlayer(null);
        setPendingCode(null);
        setModal(null);
        notify(tr('erased'), 'info');
      }}
    />
  );

  if (printing) return <PrintView config={config} onClose={() => setPrinting(false)} />;

  if (!player) {
    return (
      <>
        <div className="felt-bg">
          <Welcome
            onJoin={join}
            pendingCode={pendingCode}
            storageOk={store.ok}
            inApp={inApp}
            install={install}
            onInstall={openInstall}
            onRestore={restoreFrom}
            lang={lang}
            onLang={changeLang}
            onDealer={() => setModal('dealer')}
          />
          {hostGear}
        </div>
        {hostPanel}
        {sharedSheets}
        <InstallSheet open={modal === 'install'} onClose={() => setModal(null)} player={null} config={config} />
        <ConfettiCanvas />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  const count = player.slots.filter(Boolean).length;
  const hand = describeHand(player.slots);
  const keys = keyCards(player.slots);
  const t = player.trade || {};
  const tradesLeft = Math.max(0, (config.tradeLimit || 2) - (player.trades || []).length);
  const bPending = !!t.pending; // Player B may still need to show their return code
  const allUsed = tradesLeft === 0 && !t.offer && !bPending;
  const tradeLabel = t.offer ? tr('finishTrade') : bPending ? tr('showMyReturn') : allUsed ? tr('tradeUsed') : tr('tradeBtn');
  const tradeLocked = count < 2 && !allUsed && !t.offer && !bPending;

  return (
    <div className="felt-bg">
      <Header player={player} hand={hand} count={count} onRankings={() => setModal('rankings')} onMenu={() => setModal('settings')} />
      <main className="safe-x safe-bottom pt-4">
        <div className="max-w-md sm:max-w-2xl mx-auto space-y-4">
          {(inApp || !store.ok) && <PlatformWarning inApp={inApp} storageOk={store.ok} />}
          {!bannerHidden && count < 2 && (
            <div className="rounded-2xl bg-felt-950/60 border border-gold-400/50 pl-3 py-1 flex gap-2 items-center" data-testid="tab-tip">
              <Lightbulb className="w-6 h-6 shrink-0 text-gold-300" aria-hidden="true" />
              <p className="flex-1 min-w-0 break-words text-base font-semibold leading-snug">
                {install.installed ? tr('tipInstalled') : tr('tipBrowser')}
              </p>
              <button
                aria-label={tr('hideTip')}
                className="w-12 h-12 rounded-full flex items-center justify-center hover:bg-white/10 shrink-0"
                onClick={() => {
                  setBannerHidden(true);
                  sessionSet(KEY_BANNER, '1');
                }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}

          <section aria-label={tr('yourCards')} className="flex flex-wrap justify-center gap-2 sm:gap-4 py-1">
            {player.slots.map((c, i) => (
              <div key={i} className="w-[29%] sm:w-[17%]">
                <CardSlot station={i + 1} card={c} revealed={revealed.has(i)} highlight={!!c && keys.has(c)} />
              </div>
            ))}
          </section>

          <div className="space-y-4 max-w-md mx-auto">
            <BigButton onClick={() => setModal('unlock')} testId="enter-code-btn" className="min-h-[72px] text-xl">
              <KeyRound className="w-6 h-6" />
              <span className="flex flex-col leading-tight">
                <span>{tr('enterCode')}</span>
                <span className="text-sm font-semibold opacity-80">{tr('unlockSub')}</span>
              </span>
            </BigButton>

            <div className="grid grid-cols-2 gap-3">
              <BigButton variant="ghost" className="flex-col !gap-1 !px-2 text-base leading-tight" onClick={() => setScanning(true)} testId="scan-btn">
                <ScanLine className="w-6 h-6 text-gold-300" /> <span>{tr('scanTitle')}</span>
              </BigButton>
              {(() => {
                const met = (player.met || []).length;
                const jokerReady = met >= HELLOS_FOR_JOKER && !(player.discarded || []).length;
                return (
                  <BigButton
                    variant="ghost"
                    className={`flex-col !gap-1 !px-2 text-base leading-tight ${jokerReady ? 'ring-4 ring-gold-400/70' : ''}`}
                    onClick={() => setModal('hello')}
                    testId="hello-btn"
                  >
                    <Users className="w-6 h-6 text-gold-300" />
                    <span>{tr('helloTitle')}</span>
                    <span className="absolute -top-2.5 -right-1 rounded-full bg-gold-400 text-felt-950 text-sm font-black px-2.5 py-0.5 shadow" data-testid="hello-badge">
                      {jokerReady ? tr('jokerReady') : (player.discarded || []).length ? '✓' : `${Math.min(met, HELLOS_FOR_JOKER)}/${HELLOS_FOR_JOKER}`}
                    </span>
                  </BigButton>
                );
              })()}
            </div>

            <BigButton
              variant="ivory"
              className={t.offer || bPending ? 'ring-4 ring-gold-400/70' : ''}
              onClick={() => setModal('trade')}
              disabled={tradeLocked}
              testId="trade-btn"
            >
              {allUsed ? <Check className="w-5 h-5 shrink-0" /> : <ArrowLeftRight className="w-5 h-5 shrink-0" />}
              <span className="flex flex-col leading-tight">
                <span>{tradeLabel}</span>
                {tradeLocked && <span className="text-sm font-semibold">{tr('need2')}</span>}
              </span>
              {!allUsed && !t.offer && !bPending && !tradeLocked && (
                <span className="absolute -top-2.5 -right-1 rounded-full bg-suitred text-white text-sm font-black px-2.5 py-0.5 shadow" data-testid="trade-badge">
                  {tradesLeft === 1 ? tr('oneLeft') : tr('manyLeft', { n: tradesLeft })}
                </span>
              )}
            </BigButton>

            <BigButton variant="ghost" onClick={() => setShowdown(true)} testId="showdown-btn">
              <Trophy className="w-5 h-5 text-gold-300" /> {tr('finalShowdown')} {count < 5 ? `(${count}/5)` : ''}
            </BigButton>
          </div>
          <div className="h-4" />
        </div>
      </main>

      {hostGear}

      <UnlockModal open={modal === 'unlock'} onClose={() => setModal(null)} player={player} config={config} onSubmit={doUnlock} />
      <RankingsModal open={modal === 'rankings'} onClose={() => setModal(null)} />
      <HelloModal open={modal === 'hello'} onClose={() => setModal(null)} player={player} setPlayer={setPlayer} config={config} onCardChanged={animateReveal} notify={notify} />
      <TradeModal open={modal === 'trade'} onClose={() => setModal(null)} player={player} setPlayer={setPlayer} onCardChanged={animateReveal} notify={notify} config={config} />
      <SettingsModal
        open={modal === 'settings'}
        onClose={() => setModal(null)}
        player={player}
        config={config}
        onRestore={restoreFrom}
        install={install}
        onInstall={openInstall}
        lang={lang}
        onLang={changeLang}
        onDealer={() => setModal('dealer')}
        onLeave={() => {
          setPlayer(null);
          setModal(null);
        }}
      />
      {hostPanel}
      {sharedSheets}
      <InstallSheet open={modal === 'install'} onClose={() => setModal(null)} player={player} config={config} />
      <ScannerModal
        open={scanning}
        onClose={() => setScanning(false)}
        onResult={onScan}
        onTypeInstead={() => {
          setScanning(false);
          setModal('unlock');
        }}
      />
      <Showdown open={showdown} onClose={() => setShowdown(false)} player={player} />
      <ConfettiCanvas />
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
