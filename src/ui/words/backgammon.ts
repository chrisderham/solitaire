// Backgammon's words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface BackgammonWords extends GameWords {
  /** The big button that rolls her dice. */
  roll: string;
  /** The score lines: "Home: 4" for her borne-off checkers, and the computer's. */
  homeYou: (count: number) => string;
  homeComputer: (count: number) => string;
  /** The status line. */
  tapRoll: string;
  /** Her turn with the dice still to use, e.g. "Your turn: 6 and 3" or "Your turn: 4 × 3". */
  yourTurn: (dice: readonly number[]) => string;
  /** She rolled and cannot move at all, e.g. "No move with 6 and 5". */
  noMove: (dice: readonly number[]) => string;
  /** She has used what she could and the rest of the dice cannot be played. */
  noMoreMoves: string;
  /** A hint when she has a checker on the bar. */
  mustEnter: string;
  thinking: string;
  /** The computer could not use all its dice. */
  computerBlocked: string;
  youWon: string;
  computerWon: string;
  /** Names for screen readers. */
  board: string;
  pointLabel: (point: number, you: number, computer: number) => string;
  barLabel: (you: number, computer: number) => string;
  trayLabel: (you: number, computer: number) => string;
}

/** "6 and 3", "6", or "4 × 3" for three 4s still to play. */
function diceText(dice: readonly number[], and: string): string {
  if (dice.length > 1 && dice.every((d) => d === dice[0])) {
    return `${dice[0]} × ${dice.length}`;
  }
  return dice.join(` ${and} `);
}

export const BACKGAMMON_WORDS: Record<Language, BackgammonWords> = {
  en: {
    name: 'Backgammon',
    about: 'Race your checkers home before the computer does.',
    rules: [
      'You play the red checkers, the computer the cream ones. Bring all 15 of yours round to your home, next to the tray, and off the board before the computer does.',
      'Tap Roll. The dice tell you how far to move. Doubles let you move four times.',
      'Tap one of your checkers, then tap a glowing point to move it there. Tap the checker again to put it down.',
      'A lone cream checker on a point can be hit: it goes to the bar. A point with two or more cream checkers is blocked.',
      'A checker of yours on the bar must come back in before anything else moves.',
      'When all your checkers are home, tap the glowing tray to take them off.',
      'Tap Undo to take back your move. After the computer’s turn, Undo takes back its whole turn too.',
    ],
    levels: { easy: 'Easy: a gentle opponent', medium: 'Medium', hard: 'Hard' },
    deadEnd: 'The computer won this time.',
    roll: 'Roll',
    homeYou: (n) => `Home: ${n}`,
    homeComputer: (n) => `Computer home: ${n}`,
    tapRoll: 'Tap Roll',
    yourTurn: (dice) => `Your turn: ${diceText(dice, 'and')}`,
    noMove: (dice) => `No move with ${diceText(dice, 'and')}`,
    noMoreMoves: 'No more moves this turn',
    mustEnter: 'Bring your checker back in from the bar',
    thinking: 'The computer is thinking…',
    computerBlocked: 'The computer couldn’t move',
    youWon: 'You won!',
    computerWon: 'The computer won',
    board: 'Backgammon board',
    pointLabel: (p, you, computer) => `Point ${p}: ${you} yours, ${computer} the computer’s`,
    barLabel: (you, computer) => `Bar: ${you} yours, ${computer} the computer’s`,
    trayLabel: (you, computer) => `Tray: ${you} borne off by you, ${computer} by the computer`,
  },
  'pt-BR': {
    name: 'Gamão',
    about: 'Leve suas peças para casa antes do computador.',
    rules: [
      'Você joga com as peças vermelhas, o computador com as cor de creme. Leve as suas 15 peças até a sua casa, junto da bandeja, e tire todas do tabuleiro antes do computador.',
      'Toque em Jogar. Os dados dizem quantas casas andar. Dados iguais permitem andar quatro vezes.',
      'Toque em uma peça sua e depois em uma ponta brilhante para movê-la. Toque na peça de novo para soltá-la.',
      'Uma peça creme sozinha numa ponta pode ser capturada e vai para a barra. Uma ponta com duas ou mais peças creme está bloqueada.',
      'Uma peça sua na barra precisa voltar ao jogo antes de qualquer outra jogada.',
      'Quando todas as suas peças estiverem em casa, toque na bandeja brilhante para tirá-las.',
      'Toque em Desfazer para voltar a sua jogada. Depois da vez do computador, Desfazer volta também a vez inteira dele.',
    ],
    levels: { easy: 'Fácil: um adversário gentil', medium: 'Médio', hard: 'Difícil' },
    deadEnd: 'O computador ganhou desta vez.',
    roll: 'Jogar',
    homeYou: (n) => `Fora: ${n}`,
    homeComputer: (n) => `Computador fora: ${n}`,
    tapRoll: 'Toque em Jogar',
    yourTurn: (dice) => `Sua vez: ${diceText(dice, 'e')}`,
    noMove: (dice) => `Sem jogada com ${diceText(dice, 'e')}`,
    noMoreMoves: 'Sem mais jogadas nesta vez',
    mustEnter: 'Traga sua peça de volta da barra',
    thinking: 'O computador está pensando…',
    computerBlocked: 'O computador não conseguiu jogar',
    youWon: 'Você ganhou!',
    computerWon: 'O computador ganhou',
    board: 'Tabuleiro de Gamão',
    pointLabel: (p, you, computer) => `Ponta ${p}: ${you} suas, ${computer} do computador`,
    barLabel: (you, computer) => `Barra: ${you} suas, ${computer} do computador`,
    trayLabel: (you, computer) => `Bandeja: ${you} tiradas por você, ${computer} pelo computador`,
  },
  it: {
    name: 'Backgammon',
    about: 'Porta a casa le tue pedine prima del computer.',
    rules: [
      'Tu giochi con le pedine rosse, il computer con quelle color crema. Porta tutte e 15 le tue fino a casa tua, vicino al vassoio, e toglile dalla tavola prima del computer.',
      'Tocca Tira. I dadi dicono di quanto muovere. Con un doppio muovi quattro volte.',
      'Tocca una tua pedina, poi un punto luminoso per spostarla. Tocca di nuovo la pedina per lasciarla.',
      'Una pedina crema da sola su un punto può essere mangiata e va sulla barra. Un punto con due o più pedine crema è bloccato.',
      'Una tua pedina sulla barra deve rientrare prima di ogni altra mossa.',
      'Quando tutte le tue pedine sono a casa, tocca il vassoio luminoso per toglierle.',
      'Tocca Annulla per riprendere la tua mossa. Dopo il turno del computer, Annulla riprende anche tutto il suo turno.',
    ],
    levels: { easy: 'Facile: un avversario gentile', medium: 'Medio', hard: 'Difficile' },
    deadEnd: 'Questa volta ha vinto il computer.',
    roll: 'Tira',
    homeYou: (n) => `Fuori: ${n}`,
    homeComputer: (n) => `Computer fuori: ${n}`,
    tapRoll: 'Tocca Tira',
    yourTurn: (dice) => `Tocca a te: ${diceText(dice, 'e')}`,
    noMove: (dice) => `Nessuna mossa con ${diceText(dice, 'e')}`,
    noMoreMoves: 'Nessuna altra mossa in questo turno',
    mustEnter: 'Fai rientrare la tua pedina dalla barra',
    thinking: 'Il computer sta pensando…',
    computerBlocked: 'Il computer non ha potuto muovere',
    youWon: 'Hai vinto!',
    computerWon: 'Ha vinto il computer',
    board: 'Tavola di Backgammon',
    pointLabel: (p, you, computer) => `Punto ${p}: ${you} tue, ${computer} del computer`,
    barLabel: (you, computer) => `Barra: ${you} tue, ${computer} del computer`,
    trayLabel: (you, computer) => `Vassoio: ${you} tolte da te, ${computer} dal computer`,
  },
  ro: {
    name: 'Table',
    about: 'Du-ți piesele acasă înaintea calculatorului.',
    rules: [
      'Tu joci cu piesele roșii, calculatorul cu cele crem. Adu toate cele 15 piese ale tale în casa ta, lângă tavă, și scoate-le de pe tablă înaintea calculatorului.',
      'Atinge Aruncă. Zarurile îți spun cât să muți. La zaruri duble muți de patru ori.',
      'Atinge una dintre piesele tale, apoi un loc luminat ca să o muți acolo. Atinge piesa din nou ca să o lași jos.',
      'O piesă crem singură pe un loc poate fi lovită și merge pe bară. Un loc cu două sau mai multe piese crem este blocat.',
      'O piesă a ta de pe bară trebuie să intre înapoi în joc înainte de orice altă mutare.',
      'Când toate piesele tale sunt acasă, atinge tava luminată ca să le scoți.',
      'Atinge Anulează ca să iei înapoi mutarea ta. După rândul calculatorului, Anulează ia înapoi și tot rândul lui.',
    ],
    levels: { easy: 'Ușor: un adversar blând', medium: 'Mediu', hard: 'Greu' },
    deadEnd: 'De data asta a câștigat calculatorul.',
    roll: 'Aruncă',
    homeYou: (n) => `Scoase: ${n}`,
    homeComputer: (n) => `Calculator, scoase: ${n}`,
    tapRoll: 'Atinge Aruncă',
    yourTurn: (dice) => `Rândul tău: ${diceText(dice, 'și')}`,
    noMove: (dice) => `Nicio mutare cu ${diceText(dice, 'și')}`,
    noMoreMoves: 'Nicio altă mutare în acest rând',
    mustEnter: 'Adu piesa înapoi de pe bară',
    thinking: 'Calculatorul se gândește…',
    computerBlocked: 'Calculatorul nu a putut muta',
    youWon: 'Ai câștigat!',
    computerWon: 'A câștigat calculatorul',
    board: 'Tabla de Table',
    pointLabel: (p, you, computer) => `Locul ${p}: ${you} ale tale, ${computer} ale calculatorului`,
    barLabel: (you, computer) => `Bara: ${you} ale tale, ${computer} ale calculatorului`,
    trayLabel: (you, computer) => `Tava: ${you} scoase de tine, ${computer} de calculator`,
  },
  fr: {
    name: 'Backgammon',
    about: 'Ramenez vos pions à la maison avant l’ordinateur.',
    rules: [
      'Vous jouez les pions rouges, l’ordinateur les crème. Ramenez vos 15 pions dans votre maison, près du bac, puis sortez-les du plateau avant l’ordinateur.',
      'Touchez Lancer. Les dés disent de combien avancer. Un double permet de jouer quatre fois.',
      'Touchez un de vos pions, puis une pointe lumineuse pour l’y déplacer. Touchez le pion de nouveau pour le reposer.',
      'Un pion crème seul sur une pointe peut être pris : il va sur la barre. Une pointe avec deux pions crème ou plus est bloquée.',
      'Un de vos pions sur la barre doit rentrer avant tout autre coup.',
      'Quand tous vos pions sont à la maison, touchez le bac lumineux pour les sortir.',
      'Touchez Annuler pour reprendre votre coup. Après le tour de l’ordinateur, Annuler reprend aussi tout son tour.',
    ],
    levels: { easy: 'Facile : un adversaire doux', medium: 'Moyen', hard: 'Difficile' },
    deadEnd: 'L’ordinateur a gagné cette fois.',
    roll: 'Lancer',
    homeYou: (n) => `Sortis : ${n}`,
    homeComputer: (n) => `Ordinateur, sortis : ${n}`,
    tapRoll: 'Touchez Lancer',
    yourTurn: (dice) => `À vous : ${diceText(dice, 'et')}`,
    noMove: (dice) => `Aucun coup avec ${diceText(dice, 'et')}`,
    noMoreMoves: 'Plus aucun coup ce tour-ci',
    mustEnter: 'Faites rentrer votre pion depuis la barre',
    thinking: 'L’ordinateur réfléchit…',
    computerBlocked: 'L’ordinateur n’a pas pu jouer',
    youWon: 'Vous avez gagné !',
    computerWon: 'L’ordinateur a gagné',
    board: 'Plateau de Backgammon',
    pointLabel: (p, you, computer) => `Pointe ${p} : ${you} à vous, ${computer} à l’ordinateur`,
    barLabel: (you, computer) => `Barre : ${you} à vous, ${computer} à l’ordinateur`,
    trayLabel: (you, computer) => `Bac : ${you} sortis par vous, ${computer} par l’ordinateur`,
  },
};
