'use strict';
/* SPDX-License-Identifier: GPL-3.0-or-later (logic); locale text is CC BY-SA 4.0 — see LICENSES.md */

/* Mimo namespace – all shared state and helpers live under window.Mimo. */
window.Mimo = window.Mimo || {};
const M = window.Mimo;

/* ============================================================
   Data
   ============================================================ */
M.FAMILIES = {
  sun:    { name: 'Sun',    icon: '☀️', c1: '#FFC93C', c2: '#F7971E', soft: '#FFF6DA', star: 4 },
  moon:   { name: 'Moon',   icon: '🌙', c1: '#9D8DF1', c2: '#6C5CE7', soft: '#EFECFF', star: 4 },
  shell:  { name: 'Seashell', icon: '🐚', c1: '#FF8FC7', c2: '#E84393', soft: '#FFEAF4', star: 2 },
  leaf:   { name: 'Leaf',   icon: '🍃', c1: '#6BD3A0', c2: '#2E9E6B', soft: '#E7F9EF', star: 2 },
  fossil: { name: 'Fossil', icon: '🦴', c1: '#C9A27E', c2: '#8B5E3C', soft: '#F6EDE3', star: 3 },
};
M.FAMILY_KEYS = Object.keys(M.FAMILIES);
/* Display order for the overview and the start hero: most valuable first. */
M.FAMILY_ORDER = ['sun', 'moon', 'fossil', 'leaf', 'shell'];

/* ============================================================
   Languages
   ============================================================ */
M.LOCALES = {
  en: {
    names: { you: 'You', bot: 'Mimo Bot', p1: 'Player 1', p2: 'Player 2' },
    short: { you: 'You', bot: 'Bot', p1: 'P1', p2: 'P2' },
    families: { sun: 'Sun', moon: 'Moon', shell: 'Seashell', leaf: 'Leaf', fossil: 'Fossil' },
    docTitle: 'Mimo Isle – a card game for little island explorers',
    logo: '🏝️ Mimo Isle',
    startTitle: 'Mimo Isle',
    startSub: 'Collect Mimos and win trophies!',
    startAI: '🤖 1 Player',
    startLocal: '👥 2 Players',
    startRules: '📖 Rules',
    startFoot: '2 players · ages 4+ · about 10 minutes',
    startCredit: 'Inspired by Mooki Island by Florian Sirieix · Code GPL-3.0 · Art & text CC BY-SA 4.0',
    langNames: { en: 'English', de: 'German', fr: 'French' },
    langMenu: 'Language',
    soundTitle: 'Sound on/off',
    langTitle: (next) => `Switch to ${M.L.langNames[next]}`,
    rulesTitle: 'How to play',
    menuTitle: 'Back to menu',
    trophyTitle: (fam) => `${fam} family trophy`,
    empty: 'empty',
    pileAria: (i) => `Draw from pile ${i + 1}`,
    cardCount: (n) => `${n} card${n === 1 ? '' : 's'}`,
    chooseSideBanner: 'Pick a side',
    thinking: (n) => `${n} is thinking…`,
    pickPile: 'Pick a pile',
    destTo: (n, isYou) => isYou ? 'To you' : `To ${n}`,
    barLabel: (fam, n0, a, n1, b) => `${fam}: ${n0} ${a}, ${n1} ${b}`,
    choiceTitle: 'Pick a side',
    choiceThinking: (n) => `${n} is choosing…`,
    stealTitle: 'The spider strikes!',
    stealSub: (n) => `<b>${n}</b>, the spider takes one! Pick one trophy to put back:`,
    endTitle: 'Trophy ceremony!',
    endSub: 'Whoever has the most Mimos wins the trophy!',
    tieBadge: 'Tie',
    stolenTag: '🕷️ stolen!',
    spiderCounts: (p0, c0, p1, c1) => `🕷️ Spiders: ${p0} ${c0} · ${p1} ${c1}`,
    spiderNobody: ' – nobody loses a trophy',
    spiderGaveBack: (n, icon, fam) => ` – ${n} put back ${icon} ${fam}`,
    spiderNoTrophy: (n) => ` – ${n} had no trophy to lose`,
    winTie: 'It’s a tie! 🤝',
    winYou: 'You win! 🎉',
    winOther: (n) => `${n} wins! 🎉`,
    playAgain: 'Play again',
    menu: 'Menu',
    rulesH2: '📖 How to play',
    rules: [
      ['Draw a card', 'On your turn, draw the top card from <b>either</b> pile.'],
      ['Pick a side', 'Every card has two sides. A <b>Mimo</b> goes in your collection. A <b>Spider</b> goes to your opponent!'],
      ['Collect families', 'There are 5 Mimo families: Sun, Moon, Fossil, Leaf and Seashell. <b>Legendary</b> Mimos count for 2 Mimos!'],
      ['Win trophies', 'When one pile is empty, sort your Mimos by family. The most Mimos in a family wins that trophy. In a tie, no one wins it.'],
      ['Beware the spider', 'The player with the most Spiders puts one trophy back in the box.'],
      ['Count your stars', 'Each trophy is worth stars. The most stars wins! In a tie, the youngest player wins.'],
    ],
    rulesNote: 'Tip: check both sides of a card before you choose – one might be legendary!',
    gotIt: 'Got it!',
    close: 'Close',
    spiderChip: 'Spider',
    cardLabel: (fam, legendary) => `${legendary ? 'Legendary ' : ''}${fam} Mimo${legendary ? ', counts for 2 Mimos' : ''}`,
    spiderLabel: 'Spider card – goes to your opponent',
    rulesMore: 'More details',
    steps: [
      { title: 'Draw', text: 'Take the top card from either pile.' },
      { title: 'Choose', text: 'Mimo to your collection, Spider to your opponent!' },
      { title: 'Win', text: 'Most Mimos win the trophy. Most stars wins!' },
    ],
    startChoiceTitle: 'Who is younger?',
    startChoiceSub: 'The youngest player starts the game!',
    tieChoiceTitle: 'It’s a tie!',
    tieChoiceSub: 'Who is younger? They win the game!',
    startsLabel: 'starts',
    winsLabel: 'wins',
  },
  de: {
    names: { you: 'Du', bot: 'Mimo-Bot', p1: 'Spieler 1', p2: 'Spieler 2' },
    short: { you: 'Du', bot: 'Bot', p1: 'S1', p2: 'S2' },
    families: { sun: 'Sonne', moon: 'Mond', shell: 'Muschel', leaf: 'Blatt', fossil: 'Fossil' },
    docTitle: 'Die Insel der Mimos – ein Kartenspiel für kleine Inselentdecker',
    logo: '🏝️ Die Insel der Mimos',
    startTitle: 'Die Insel<br>der Mimos',
    startSub: 'Sammle Mimos und gewinne Trophäen!',
    startAI: '🤖 1 Spieler',
    startLocal: '👥 2 Spieler',
    startRules: '📖 Regeln',
    startFoot: '2 Spieler · ab 4 Jahren · ca. 10 Minuten',
    startCredit: 'Inspiriert von Mooki Island von Florian Sirieix · Code GPL-3.0 · Grafik & Text CC BY-SA 4.0',
    langNames: { en: 'Englisch', de: 'Deutsch', fr: 'Französisch' },
    langMenu: 'Sprache',
    soundTitle: 'Ton an/aus',
    langTitle: (next) => `Zu ${M.L.langNames[next]} wechseln`,
    rulesTitle: 'Spielregeln',
    menuTitle: 'Zurück zum Menü',
    trophyTitle: (fam) => `Trophäe der Familie ${fam}`,
    empty: 'leer',
    pileAria: (i) => `Von Stapel ${i + 1} ziehen`,
    cardCount: (n) => `${n} Karte${n === 1 ? '' : 'n'}`,
    chooseSideBanner: 'Wähle eine Seite',
    thinking: (n) => `${n} überlegt…`,
    pickPile: 'Wähle einen Stapel',
    destTo: (n, isYou) => isYou ? 'Zu dir' : `Zu ${n}`,
    barLabel: (fam, n0, a, n1, b) => `${fam}: ${n0} ${a}, ${n1} ${b}`,
    choiceTitle: 'Wähle eine Seite',
    choiceThinking: (n) => `${n} wählt…`,
    stealTitle: 'Die Spinne schlägt zu!',
    stealSub: (n) => `<b>${n}</b>, die Spinne nimmt eine! Wähle eine Trophäe, die zurück in die Schachtel geht:`,
    endTitle: 'Die Trophäenvergabe!',
    endSub: 'Wer die meisten Mimos hat, gewinnt die Trophäe!',
    tieBadge: 'Gleichstand',
    stolenTag: '🕷️ gestohlen!',
    spiderCounts: (p0, c0, p1, c1) => `🕷️ Spinnen: ${p0} ${c0} · ${p1} ${c1}`,
    spiderNobody: ' – niemand verliert eine Trophäe',
    spiderGaveBack: (n, icon, fam, isYou) => ` – ${n} ${isYou ? 'gabst' : 'gab'} ${icon} ${fam} zurück`,
    spiderNoTrophy: (n, isYou) => ` – ${n} ${isYou ? 'hattest' : 'hatte'} keine Trophäe zu verlieren`,
    winTie: 'Gleichstand! 🤝',
    winYou: 'Du gewinnst! 🎉',
    winOther: (n) => `${n} gewinnt! 🎉`,
    playAgain: 'Nochmal spielen',
    menu: 'Menü',
    rulesH2: '📖 Spielregeln',
    rules: [
      ['Karte ziehen', 'Wenn du dran bist, ziehe die oberste Karte von <b>einem</b> der beiden Stapel.'],
      ['Seite wählen', 'Jede Karte hat zwei Seiten. Ein <b>Mimo</b> kommt in deine Sammlung. Eine <b>Spinne</b> geht zum Gegner!'],
      ['Familien sammeln', 'Es gibt 5 Mimo-Familien: Sonne, Mond, Fossil, Blatt und Muschel. <b>Legendäre</b> Mimos zählen wie 2 Mimos!'],
      ['Trophäen gewinnen', 'Wenn ein Stapel leer ist, sortiere deine Mimos nach Familien. Wer in einer Familie die meisten hat, gewinnt die Trophäe. Bei Gleichstand bekommt sie niemand.'],
      ['Vorsicht, Spinne!', 'Wer die meisten Spinnen hat, legt eine Trophäe zurück in die Schachtel.'],
      ['Sterne zählen', 'Jede Trophäe bringt Sterne. Wer die meisten Sterne hat, gewinnt! Bei Gleichstand gewinnt der Jüngere.'],
    ],
    rulesNote: 'Tipp: Schau dir beide Seiten einer Karte an, bevor du wählst – eine davon könnte legendär sein!',
    gotIt: 'Verstanden!',
    close: 'Schließen',
    spiderChip: 'Spinne',
    cardLabel: (fam, legendary) => `${legendary ? 'Legendärer ' : ''}Mimo der Familie ${fam}${legendary ? ' – zählt wie 2 Mimos' : ''}`,
    spiderLabel: 'Spinnenkarte – geht zum Gegner',
    rulesMore: 'Mehr Details',
    steps: [
      { title: 'Ziehen', text: 'Ziehe die oberste Karte von einem der beiden Stapel.' },
      { title: 'Wählen', text: 'Mimo in deine Sammlung – Spinne zum Gegner!' },
      { title: 'Gewinnen', text: 'Die meisten Mimos gewinnen die Trophäe. Die meisten Sterne gewinnen!' },
    ],
    startChoiceTitle: 'Wer ist jünger?',
    startChoiceSub: 'Der jüngste Spieler beginnt!',
    tieChoiceTitle: 'Gleichstand!',
    tieChoiceSub: 'Wer ist jünger? Der gewinnt das Spiel!',
    startsLabel: 'beginnt',
    winsLabel: 'gewinnt',
  },
  fr: {
    names: { you: 'Toi', bot: 'Mimo Bot', p1: 'Joueur 1', p2: 'Joueur 2' },
    short: { you: 'Toi', bot: 'Bot', p1: 'J1', p2: 'J2' },
    families: { sun: 'Soleil', moon: 'Lune', shell: 'Coquillage', leaf: 'Feuille', fossil: 'Fossile' },
    docTitle: 'L’île de Mimo – un jeu de cartes pour petits explorateurs',
    logo: '🏝️ L’île de Mimo',
    startTitle: 'L’île<br>de Mimo',
    startSub: 'Collectionne les Mimos et gagne les Trophées !',
    startAI: '🤖 1 joueur',
    startLocal: '👥 2 joueurs',
    startRules: '📖 Règles',
    startFoot: '2 joueurs · dès 4 ans · environ 10 minutes',
    startCredit: 'Inspiré de Mooki Island de Florian Sirieix · Code GPL-3.0 · Illustrations & textes CC BY-SA 4.0',
    langNames: { en: 'anglais', de: 'allemand', fr: 'français' },
    langMenu: 'Langue',
    soundTitle: 'Son on/off',
    langTitle: (next) => `Passer ${next === 'fr' ? 'au' : 'à l’'}${M.L.langNames[next]}`,
    rulesTitle: 'Comment jouer',
    menuTitle: 'Retour au menu',
    trophyTitle: (fam) => `Trophée de la famille ${fam}`,
    empty: 'vide',
    pileAria: (i) => `Prendre une carte dans le paquet ${i + 1}`,
    cardCount: (n) => `${n} carte${n === 1 ? '' : 's'}`,
    chooseSideBanner: 'Choisis un côté',
    thinking: (n) => `${n} réfléchit…`,
    pickPile: 'Choisis un paquet',
    destTo: (n, isYou) => isYou ? 'Chez toi' : `Chez ${n}`,
    barLabel: (fam, n0, a, n1, b) => `${fam} : ${n0} ${a}, ${n1} ${b}`,
    choiceTitle: 'Choisis un côté',
    choiceThinking: (n) => `${n} choisit…`,
    stealTitle: 'L’Araignée attaque !',
    stealSub: (n) => `<b>${n}</b>, l’Araignée en prend un ! Choisis un Trophée à remettre dans la boîte :`,
    endTitle: 'La remise des Trophées !',
    endSub: 'Le plus de Mimos gagne le Trophée !',
    tieBadge: 'Égalité',
    stolenTag: '🕷️ volé !',
    spiderCounts: (p0, c0, p1, c1) => `🕷️ Araignées : ${p0} ${c0} · ${p1} ${c1}`,
    spiderNobody: ' – personne ne perd de Trophée',
    spiderGaveBack: (n, icon, fam, isYou) => ` – ${n} ${isYou ? 'as' : 'a'} remis ${icon} ${fam} dans la boîte`,
    spiderNoTrophy: (n, isYou) => ` – ${n} ${isYou ? 'n’avais' : 'n’avait'} aucun Trophée à perdre`,
    winTie: 'Égalité ! 🤝',
    winYou: 'Tu gagnes ! 🎉',
    winOther: (n) => `${n} gagne ! 🎉`,
    playAgain: 'Rejouer',
    menu: 'Menu',
    rulesH2: '📖 Comment jouer',
    rules: [
      ['Pioche', 'À ton tour, prends la carte du dessus de l’un des deux <b>paquets</b>.'],
      ['Choisis un côté', 'Chaque carte a deux côtés. Un <b>Mimo</b> va dans ta Collection. Une <b>Araignée</b> va chez l’adversaire !'],
      ['Collectionne les familles', 'Il y a 5 familles : Soleil, Lune, Fossile, Feuille et Coquillage. Les <b>Mimos Légendaires</b> comptent pour 2 Mimos !'],
      ['Gagne des Trophées', 'Quand un paquet est vide, trie tes Mimos par familles. Le plus de Mimos d’une famille gagne son Trophée. En cas d’égalité, personne ne le gagne.'],
      ['Méfie-toi de l’Araignée', 'Le joueur qui a le plus d’Araignées remet un Trophée dans la boîte.'],
      ['Compte tes étoiles', 'Chaque Trophée vaut des étoiles. Celui qui en a le plus gagne ! En cas d’égalité, c’est le plus jeune qui l’emporte.'],
    ],
    rulesNote: 'Astuce : regarde les deux côtés avant de choisir – l’un peut être Légendaire !',
    gotIt: 'Compris !',
    close: 'Fermer',
    spiderChip: 'Araignée',
    cardLabel: (fam, legendary) => `${legendary ? 'Mimo Légendaire' : 'Mimo'} ${fam}${legendary ? ', compte pour 2 Mimos' : ''}`,
    spiderLabel: 'Carte Araignée – va chez l’adversaire',
    rulesMore: 'Plus de détails',
    steps: [
      { title: 'Pioche', text: 'Prends la carte du dessus d’un des deux paquets.' },
      { title: 'Choisis', text: 'Mimo dans ta Collection, Araignée chez l’adversaire !' },
      { title: 'Gagne', text: 'Le plus de Mimos gagne le Trophée. Le plus d’étoiles gagne !' },
    ],
    startChoiceTitle: 'Qui est le plus jeune ?',
    startChoiceSub: 'Le plus jeune commence la partie !',
    tieChoiceTitle: 'Égalité !',
    tieChoiceSub: 'Qui est le plus jeune ? C’est lui qui gagne !',
    startsLabel: 'commence',
    winsLabel: 'gagne',
  },
};
M.lang = 'en';
M.L = M.LOCALES.en;
M.LANG_CYCLE = ['en', 'de', 'fr'];
/* Language names in their own language (endonyms), for the language menu. */
M.LANG_ENDONYMS = { en: 'English', de: 'Deutsch', fr: 'Français' };

M.nextLang = function () {
  return M.LANG_CYCLE[(M.LANG_CYCLE.indexOf(M.lang) + 1) % M.LANG_CYCLE.length];
};

/* Localized family name for display. FAMILIES keeps the canonical English name;
   never mutate it on language switch. */
M.familyName = function (key) {
  if (M.L && M.L.families && M.L.families[key]) return M.L.families[key];
  return (M.FAMILIES[key] && M.FAMILIES[key].name) || key;
};

/* Escape a plain-text value before interpolating it into innerHTML templates.
   Locale strings are trusted constants and may contain intentional <b> markup;
   player names are not markup and always go through this. */
M.escapeHtml = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
};
