// Nine Men's Morris's words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface MorrisWords extends GameWords {
  /** Shown beside Undo when the game ends in a draw. */
  draw: string;
  /** The board's name for screen readers. */
  board: string;
  /** The status line. */
  statusPlace: string;
  statusMove: string;
  statusFly: string;
  statusTake: string;
  statusThinking: string;
  statusComputerMill: string;
  statusWon: string;
  statusLost: string;
  statusDraw: string;
  /** The captions over the two piles of pieces still to place, and when they are all down. */
  youToPlace: (n: number) => string;
  computerToPlace: (n: number) => string;
  youOnBoard: (n: number) => string;
  computerOnBoard: (n: number) => string;
  /** What a point on the board is called for screen readers. */
  pointEmpty: (n: number) => string;
  pointYours: (n: number) => string;
  pointComputers: (n: number) => string;
}

export const MORRIS_WORDS: Record<Language, MorrisWords> = {
  en: {
    name: 'Nine Men’s Morris',
    about: 'Make lines of three to take the computer’s pieces.',
    rules: [
      'Take turns with the computer to put your nine pieces on the board. You go first.',
      'When all are down, move a piece along a line to the next empty spot.',
      'Three in a line is a mill. A mill lets you take one of the computer’s pieces.',
      'Pieces in a mill are safe, unless all the computer’s pieces are in mills.',
      'With only three pieces left, you can jump a piece to any empty spot.',
      'You lose with fewer than three pieces, or when you can’t move. 50 moves with no piece taken is a draw.',
      'Tap Undo to take back your move and the computer’s reply.',
    ],
    levels: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
    deadEnd: 'The computer won this time.',
    draw: 'It’s a draw: 50 moves with no piece taken.',
    board: 'Nine Men’s Morris board',
    statusPlace: 'Your turn: place a piece',
    statusMove: 'Your turn: move a piece',
    statusFly: 'Your turn: jump a piece anywhere',
    statusTake: 'A mill! Take one of the computer’s pieces',
    statusThinking: 'The computer is thinking…',
    statusComputerMill: 'The computer made a mill!',
    statusWon: 'You won!',
    statusLost: 'The computer won',
    statusDraw: 'A draw',
    youToPlace: (n) => `You: ${n} to place`,
    computerToPlace: (n) => `Computer: ${n} to place`,
    youOnBoard: (n) => `You: ${n} on the board`,
    computerOnBoard: (n) => `Computer: ${n} on the board`,
    pointEmpty: (n) => `Spot ${n}, empty`,
    pointYours: (n) => `Spot ${n}, your piece`,
    pointComputers: (n) => `Spot ${n}, computer’s piece`,
  },
  'pt-BR': {
    name: 'Trilha',
    about: 'Faça linhas de três para tirar as peças do computador.',
    rules: [
      'Você e o computador colocam as nove peças no tabuleiro, uma de cada vez. Você começa.',
      'Quando todas estiverem no tabuleiro, mova uma peça pela linha até o próximo lugar vazio.',
      'Três em linha formam um moinho. Um moinho deixa você tirar uma peça do computador.',
      'As peças de um moinho ficam protegidas, a não ser que todas as do computador estejam em moinhos.',
      'Com apenas três peças, você pode pular uma peça para qualquer lugar vazio.',
      'Você perde com menos de três peças ou quando não pode se mover. 50 jogadas sem tirar peça dão empate.',
      'Toque em Desfazer para voltar a sua jogada e a resposta do computador.',
    ],
    levels: { easy: 'Fácil', medium: 'Médio', hard: 'Difícil' },
    deadEnd: 'Desta vez o computador ganhou.',
    draw: 'Empate: 50 jogadas sem tirar nenhuma peça.',
    board: 'Tabuleiro da Trilha',
    statusPlace: 'Sua vez: coloque uma peça',
    statusMove: 'Sua vez: mova uma peça',
    statusFly: 'Sua vez: pule uma peça para onde quiser',
    statusTake: 'Um moinho! Tire uma peça do computador',
    statusThinking: 'O computador está pensando…',
    statusComputerMill: 'O computador fez um moinho!',
    statusWon: 'Você ganhou!',
    statusLost: 'O computador ganhou',
    statusDraw: 'Empate',
    youToPlace: (n) => `Você: ${n} para colocar`,
    computerToPlace: (n) => `Computador: ${n} para colocar`,
    youOnBoard: (n) => `Você: ${n} no tabuleiro`,
    computerOnBoard: (n) => `Computador: ${n} no tabuleiro`,
    pointEmpty: (n) => `Lugar ${n}, vazio`,
    pointYours: (n) => `Lugar ${n}, sua peça`,
    pointComputers: (n) => `Lugar ${n}, peça do computador`,
  },
  it: {
    name: 'Filetto',
    about: 'Fai file di tre per prendere i pezzi del computer.',
    rules: [
      'Tu e il computer mettete a turno i vostri nove pezzi sulla tavola. Inizi tu.',
      'Quando sono tutti giù, sposta un pezzo lungo una linea fino al prossimo posto libero.',
      'Tre in fila fanno un mulino. Un mulino ti fa prendere un pezzo del computer.',
      'I pezzi in un mulino sono al sicuro, a meno che tutti quelli del computer siano in mulini.',
      'Con soli tre pezzi puoi saltare con un pezzo in qualsiasi posto libero.',
      'Perdi con meno di tre pezzi o se non puoi muovere. 50 mosse senza prendere pezzi sono un pareggio.',
      'Tocca Annulla per riprendere la tua mossa e la risposta del computer.',
    ],
    levels: { easy: 'Facile', medium: 'Medio', hard: 'Difficile' },
    deadEnd: 'Questa volta ha vinto il computer.',
    draw: 'Pareggio: 50 mosse senza prendere pezzi.',
    board: 'Tavola del Filetto',
    statusPlace: 'Tocca a te: metti un pezzo',
    statusMove: 'Tocca a te: muovi un pezzo',
    statusFly: 'Tocca a te: salta con un pezzo dove vuoi',
    statusTake: 'Un mulino! Prendi un pezzo del computer',
    statusThinking: 'Il computer sta pensando…',
    statusComputerMill: 'Il computer ha fatto un mulino!',
    statusWon: 'Hai vinto!',
    statusLost: 'Ha vinto il computer',
    statusDraw: 'Pareggio',
    youToPlace: (n) => `Tu: ${n} da mettere`,
    computerToPlace: (n) => `Computer: ${n} da mettere`,
    youOnBoard: (n) => `Tu: ${n} sulla tavola`,
    computerOnBoard: (n) => `Computer: ${n} sulla tavola`,
    pointEmpty: (n) => `Posto ${n}, libero`,
    pointYours: (n) => `Posto ${n}, un tuo pezzo`,
    pointComputers: (n) => `Posto ${n}, un pezzo del computer`,
  },
  ro: {
    name: 'Moara',
    about: 'Fă linii de trei ca să iei piesele calculatorului.',
    rules: [
      'Tu și calculatorul puneți pe rând cele nouă piese pe tablă. Tu începi.',
      'Când sunt toate puse, mută o piesă pe o linie până la următorul loc liber.',
      'Trei piese în linie fac o moară. O moară îți dă voie să iei o piesă a calculatorului.',
      'Piesele dintr-o moară sunt în siguranță, afară de cazul când toate piesele calculatorului sunt în mori.',
      'Când ai doar trei piese, poți sări cu o piesă în orice loc liber.',
      'Pierzi dacă ai mai puțin de trei piese sau nu mai poți muta. 50 de mutări fără nicio piesă luată înseamnă remiză.',
      'Atinge Anulează ca să iei înapoi mutarea ta și răspunsul calculatorului.',
    ],
    levels: { easy: 'Ușor', medium: 'Mediu', hard: 'Greu' },
    deadEnd: 'De data asta a câștigat calculatorul.',
    draw: 'Remiză: 50 de mutări fără nicio piesă luată.',
    board: 'Tabla Morii',
    statusPlace: 'Rândul tău: pune o piesă',
    statusMove: 'Rândul tău: mută o piesă',
    statusFly: 'Rândul tău: sari cu o piesă oriunde',
    statusTake: 'O moară! Ia o piesă a calculatorului',
    statusThinking: 'Calculatorul se gândește…',
    statusComputerMill: 'Calculatorul a făcut o moară!',
    statusWon: 'Ai câștigat!',
    statusLost: 'A câștigat calculatorul',
    statusDraw: 'Remiză',
    youToPlace: (n) => `Tu: ${n} de pus`,
    computerToPlace: (n) => `Calculator: ${n} de pus`,
    youOnBoard: (n) => `Tu: ${n} pe tablă`,
    computerOnBoard: (n) => `Calculator: ${n} pe tablă`,
    pointEmpty: (n) => `Locul ${n}, liber`,
    pointYours: (n) => `Locul ${n}, piesa ta`,
    pointComputers: (n) => `Locul ${n}, piesa calculatorului`,
  },
  fr: {
    name: 'Jeu du Moulin',
    about: 'Alignez trois pions pour prendre ceux de l’ordinateur.',
    rules: [
      'Vous et l’ordinateur posez à tour de rôle vos neuf pions sur le plateau. Vous commencez.',
      'Quand tous sont posés, déplacez un pion le long d’une ligne vers la case libre voisine.',
      'Trois pions alignés forment un moulin. Un moulin vous permet de prendre un pion de l’ordinateur.',
      'Les pions d’un moulin sont protégés, sauf si tous ceux de l’ordinateur sont dans des moulins.',
      'Avec seulement trois pions, vous pouvez sauter vers n’importe quelle case libre.',
      'Vous perdez avec moins de trois pions, ou si vous ne pouvez plus bouger. 50 coups sans prise, c’est match nul.',
      'Touchez Annuler pour reprendre votre coup et la réponse de l’ordinateur.',
    ],
    levels: { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' },
    deadEnd: 'L’ordinateur a gagné cette fois.',
    draw: 'Match nul : 50 coups sans prendre aucun pion.',
    board: 'Plateau du jeu du Moulin',
    statusPlace: 'À vous : posez un pion',
    statusMove: 'À vous : déplacez un pion',
    statusFly: 'À vous : sautez avec un pion où vous voulez',
    statusTake: 'Un moulin ! Prenez un pion de l’ordinateur',
    statusThinking: 'L’ordinateur réfléchit…',
    statusComputerMill: 'L’ordinateur a fait un moulin !',
    statusWon: 'Vous avez gagné !',
    statusLost: 'L’ordinateur a gagné',
    statusDraw: 'Match nul',
    youToPlace: (n) => `Vous : ${n} à poser`,
    computerToPlace: (n) => `Ordinateur : ${n} à poser`,
    youOnBoard: (n) => `Vous : ${n} sur le plateau`,
    computerOnBoard: (n) => `Ordinateur : ${n} sur le plateau`,
    pointEmpty: (n) => `Case ${n}, libre`,
    pointYours: (n) => `Case ${n}, votre pion`,
    pointComputers: (n) => `Case ${n}, pion de l’ordinateur`,
  },
};
