// Noughts and Crosses' words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface NoughtsWords extends GameWords {
  /** The status line above or beside the board. */
  yourTurn: string;
  thinking: string;
  youWon: string;
  computerWon: string;
  /** The status line when the grid is full. */
  drawn: string;
  /** The board's name for screen readers. */
  board: string;
  /** What a screen reader says for a square: its number (1 to 9, row by row) and what is on it. */
  empty: (n: number) => string;
  cross: (n: number) => string;
  nought: (n: number) => string;
}

export const NOUGHTS_WORDS: Record<Language, NoughtsWords> = {
  en: {
    name: 'Noughts and Crosses',
    about: 'Get three crosses in a row before the computer gets three noughts.',
    rules: [
      'You play the red crosses and you go first. The computer plays the cream noughts.',
      'Tap an empty square to put a cross on it.',
      'Three in a row, across, up and down, or slanting, wins.',
      'If every square is full and nobody has three in a row, it is a draw.',
      'Tap Undo to take back your move and the computer’s reply.',
      'The level sets how well the computer plays. On Hard it never loses, so a draw is a good result.',
    ],
    levels: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
    deadEnd: 'The computer won this time.',
    draw: 'It’s a draw: every square is full.',
    yourTurn: 'Your turn',
    thinking: 'The computer is thinking…',
    youWon: 'You won!',
    computerWon: 'The computer won',
    drawn: 'A draw',
    board: 'Noughts and Crosses board',
    empty: (n) => `Square ${n}, empty`,
    cross: (n) => `Square ${n}, your cross`,
    nought: (n) => `Square ${n}, the computer’s nought`,
  },
  'pt-BR': {
    name: 'Jogo da Velha',
    about: 'Forme três xis em linha antes que o computador forme três bolinhas.',
    rules: [
      'Você joga com os xis vermelhos e começa. O computador joga com as bolinhas cor de creme.',
      'Toque em um quadrado vazio para colocar um xis nele.',
      'Três em linha, na horizontal, na vertical ou na diagonal, ganham o jogo.',
      'Se todos os quadrados ficarem cheios e ninguém tiver três em linha, é empate.',
      'Toque em Desfazer para voltar atrás na sua jogada e na resposta do computador.',
      'O nível muda o quanto o computador joga bem. No Difícil ele nunca perde, então um empate é um bom resultado.',
    ],
    levels: { easy: 'Fácil', medium: 'Médio', hard: 'Difícil' },
    deadEnd: 'O computador ganhou desta vez.',
    draw: 'Deu empate: todos os quadrados estão cheios.',
    yourTurn: 'Sua vez',
    thinking: 'O computador está pensando…',
    youWon: 'Você ganhou!',
    computerWon: 'O computador ganhou',
    drawn: 'Empate',
    board: 'Tabuleiro do Jogo da Velha',
    empty: (n) => `Quadrado ${n}, vazio`,
    cross: (n) => `Quadrado ${n}, seu xis`,
    nought: (n) => `Quadrado ${n}, bolinha do computador`,
  },
  it: {
    name: 'Tris',
    about: 'Fai tre croci in fila prima che il computer faccia tre cerchi.',
    rules: [
      'Giochi con le croci rosse e inizi tu. Il computer gioca con i cerchi color crema.',
      'Tocca una casella vuota per metterci una croce.',
      'Tre in fila, in orizzontale, in verticale o in diagonale, vincono la partita.',
      'Se tutte le caselle sono piene e nessuno ha tre in fila, è un pareggio.',
      'Tocca Annulla per riprendere la tua mossa e la risposta del computer.',
      'Il livello cambia quanto bene gioca il computer. Al livello Difficile non perde mai, quindi un pareggio è un buon risultato.',
    ],
    levels: { easy: 'Facile', medium: 'Medio', hard: 'Difficile' },
    deadEnd: 'Questa volta ha vinto il computer.',
    draw: 'È un pareggio: tutte le caselle sono piene.',
    yourTurn: 'Tocca a te',
    thinking: 'Il computer sta pensando…',
    youWon: 'Hai vinto!',
    computerWon: 'Ha vinto il computer',
    drawn: 'Pareggio',
    board: 'Griglia del Tris',
    empty: (n) => `Casella ${n}, vuota`,
    cross: (n) => `Casella ${n}, la tua croce`,
    nought: (n) => `Casella ${n}, il cerchio del computer`,
  },
  ro: {
    name: 'X și 0',
    about: 'Fă trei X în linie înainte ca calculatorul să facă trei de 0.',
    rules: [
      'Tu joci cu X-urile roșii și începi primul. Calculatorul joacă cu 0-urile crem.',
      'Atinge un pătrățel gol ca să pui un X în el.',
      'Trei în linie, pe orizontală, pe verticală sau pe diagonală, câștigă.',
      'Dacă toate pătrățelele sunt pline și nimeni nu are trei în linie, este remiză.',
      'Atinge Anulează ca să iei înapoi mutarea ta și răspunsul calculatorului.',
      'Nivelul schimbă cât de bine joacă calculatorul. La Greu nu pierde niciodată, deci o remiză este un rezultat bun.',
    ],
    levels: { easy: 'Ușor', medium: 'Mediu', hard: 'Greu' },
    deadEnd: 'Calculatorul a câștigat de data aceasta.',
    draw: 'Este remiză: toate pătrățelele sunt pline.',
    yourTurn: 'Rândul tău',
    thinking: 'Calculatorul se gândește…',
    youWon: 'Ai câștigat!',
    computerWon: 'Calculatorul a câștigat',
    drawn: 'Remiză',
    board: 'Tabla de X și 0',
    empty: (n) => `Pătrățelul ${n}, gol`,
    cross: (n) => `Pătrățelul ${n}, X-ul tău`,
    nought: (n) => `Pătrățelul ${n}, 0-ul calculatorului`,
  },
  fr: {
    name: 'Morpion',
    about: 'Alignez trois croix avant que l’ordinateur n’aligne trois ronds.',
    rules: [
      'Vous jouez les croix rouges et vous commencez. L’ordinateur joue les ronds crème.',
      'Touchez une case vide pour y mettre une croix.',
      'Trois en ligne, à l’horizontale, à la verticale ou en diagonale, font gagner.',
      'Si toutes les cases sont pleines et que personne n’a trois en ligne, c’est match nul.',
      'Touchez Annuler pour reprendre votre coup et la réponse de l’ordinateur.',
      'Le niveau change la force de l’ordinateur. En Difficile il ne perd jamais, donc un match nul est un bon résultat.',
    ],
    levels: { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' },
    deadEnd: 'L’ordinateur a gagné cette fois.',
    draw: 'Match nul : toutes les cases sont pleines.',
    yourTurn: 'À vous de jouer',
    thinking: 'L’ordinateur réfléchit…',
    youWon: 'Vous avez gagné !',
    computerWon: 'L’ordinateur a gagné',
    drawn: 'Match nul',
    board: 'Grille du Morpion',
    empty: (n) => `Case ${n}, vide`,
    cross: (n) => `Case ${n}, votre croix`,
    nought: (n) => `Case ${n}, le rond de l’ordinateur`,
  },
};
