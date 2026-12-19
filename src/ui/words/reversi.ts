// Reversi's words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface ReversiWords extends GameWords {
  /** Shown beside Undo when the discs are level at the end. */
  draw: string;
  /** The score line's two names, e.g. "You 12 · Computer 9". */
  you: string;
  computer: string;
  /** The status line under or beside the score. */
  yourTurn: string;
  thinking: string;
  /** She has no move, so the computer plays again. */
  youPass: string;
  /** The computer has no move, so she plays again. */
  computerPass: string;
  youWon: string;
  computerWon: string;
  drawn: string;
  /** The board's name for screen readers, with the score read out. */
  board: (you: number, computer: number) => string;
}

export const REVERSI_WORDS: Record<Language, ReversiWords> = {
  en: {
    name: 'Reversi',
    about: 'Trap the computer’s discs between yours to turn them over.',
    rules: [
      'You play the dark discs and go first. The computer plays the light ones.',
      'Tap a square with a small dot to put a disc there.',
      'Any of the computer’s discs trapped in a straight line between your new disc and another of yours turn over to your colour.',
      'If one side has no move, the other side plays again.',
      'When neither side can move, the side with the most discs wins.',
      'Tap Undo to take back your move and the computer’s reply.',
    ],
    levels: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
    deadEnd: 'The computer won this time.',
    draw: 'It’s a draw: the same number of discs.',
    you: 'You',
    computer: 'Computer',
    yourTurn: 'Your turn',
    thinking: 'The computer is thinking…',
    youPass: 'You have no move, so the computer goes again.',
    computerPass: 'The computer has no move. Your turn again.',
    youWon: 'You won!',
    computerWon: 'The computer won',
    drawn: 'A draw',
    board: (you, computer) => `Reversi board. You have ${you} discs, the computer has ${computer}.`,
  },
  'pt-BR': {
    name: 'Reversi',
    about: 'Prenda os discos do computador entre os seus para virá-los.',
    rules: [
      'Você joga com os discos escuros e começa. O computador joga com os claros.',
      'Toque em um quadrado com um pontinho para colocar um disco ali.',
      'Os discos do computador presos em linha reta entre o seu disco novo e outro seu viram para a sua cor.',
      'Se um lado não tem jogada, o outro joga de novo.',
      'Quando ninguém mais pode jogar, ganha quem tiver mais discos.',
      'Toque em Desfazer para voltar a sua jogada e a resposta do computador.',
    ],
    levels: { easy: 'Fácil', medium: 'Médio', hard: 'Difícil' },
    deadEnd: 'O computador ganhou desta vez.',
    draw: 'Empate: o mesmo número de discos.',
    you: 'Você',
    computer: 'Computador',
    yourTurn: 'Sua vez',
    thinking: 'O computador está pensando…',
    youPass: 'Você não tem jogada, então o computador joga de novo.',
    computerPass: 'O computador não tem jogada. É a sua vez de novo.',
    youWon: 'Você ganhou!',
    computerWon: 'O computador ganhou',
    drawn: 'Empate',
    board: (you, computer) => `Tabuleiro de Reversi. Você tem ${you} discos, o computador tem ${computer}.`,
  },
  it: {
    name: 'Reversi',
    about: 'Intrappola i dischi del computer fra i tuoi per girarli.',
    rules: [
      'Giochi con i dischi scuri e cominci tu. Il computer gioca con quelli chiari.',
      'Tocca una casella con un puntino per mettere lì un disco.',
      'I dischi del computer chiusi in linea retta fra il tuo disco nuovo e un altro tuo si girano e diventano del tuo colore.',
      'Se uno dei due non ha mosse, l’altro gioca di nuovo.',
      'Quando nessuno può muovere, vince chi ha più dischi.',
      'Tocca Annulla per riprendere la tua mossa e la risposta del computer.',
    ],
    levels: { easy: 'Facile', medium: 'Medio', hard: 'Difficile' },
    deadEnd: 'Questa volta ha vinto il computer.',
    draw: 'Pareggio: lo stesso numero di dischi.',
    you: 'Tu',
    computer: 'Computer',
    yourTurn: 'Tocca a te',
    thinking: 'Il computer sta pensando…',
    youPass: 'Non hai mosse, quindi il computer gioca di nuovo.',
    computerPass: 'Il computer non ha mosse. Tocca ancora a te.',
    youWon: 'Hai vinto!',
    computerWon: 'Ha vinto il computer',
    drawn: 'Pareggio',
    board: (you, computer) => `Scacchiera di Reversi. Tu hai ${you} dischi, il computer ne ha ${computer}.`,
  },
  ro: {
    name: 'Reversi',
    about: 'Prinde discurile calculatorului între ale tale ca să le întorci.',
    rules: [
      'Joci cu discurile închise la culoare și începi tu. Calculatorul joacă cu cele deschise.',
      'Atinge un pătrat cu un punctuleț ca să pui acolo un disc.',
      'Discurile calculatorului prinse în linie dreaptă între discul tău nou și un alt disc al tău se întorc și devin ale tale.',
      'Dacă una dintre părți nu are nicio mutare, cealaltă joacă din nou.',
      'Când nimeni nu mai poate muta, câștigă cine are mai multe discuri.',
      'Atinge Anulează ca să iei înapoi mutarea ta și răspunsul calculatorului.',
    ],
    levels: { easy: 'Ușor', medium: 'Mediu', hard: 'Greu' },
    deadEnd: 'De data asta a câștigat calculatorul.',
    draw: 'Egalitate: același număr de discuri.',
    you: 'Tu',
    computer: 'Calculator',
    yourTurn: 'Rândul tău',
    thinking: 'Calculatorul se gândește…',
    youPass: 'Nu ai nicio mutare, așa că joacă din nou calculatorul.',
    computerPass: 'Calculatorul nu are nicio mutare. Este din nou rândul tău.',
    youWon: 'Ai câștigat!',
    computerWon: 'A câștigat calculatorul',
    drawn: 'Egalitate',
    board: (you, computer) => `Tabla de Reversi. Tu ai ${you} discuri, calculatorul are ${computer}.`,
  },
  fr: {
    name: 'Reversi',
    about: 'Piégez les pions de l’ordinateur entre les vôtres pour les retourner.',
    rules: [
      'Vous jouez les pions foncés et vous commencez. L’ordinateur joue les clairs.',
      'Touchez une case avec un petit point pour y poser un pion.',
      'Les pions de l’ordinateur pris en ligne droite entre votre nouveau pion et un autre des vôtres se retournent et prennent votre couleur.',
      'Si un camp ne peut pas jouer, l’autre rejoue.',
      'Quand plus personne ne peut jouer, celui qui a le plus de pions gagne.',
      'Touchez Annuler pour reprendre votre coup et la réponse de l’ordinateur.',
    ],
    levels: { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' },
    deadEnd: 'L’ordinateur a gagné cette fois.',
    draw: 'Égalité : le même nombre de pions.',
    you: 'Vous',
    computer: 'Ordinateur',
    yourTurn: 'À vous de jouer',
    thinking: 'L’ordinateur réfléchit…',
    youPass: 'Vous n’avez aucun coup, alors l’ordinateur rejoue.',
    computerPass: 'L’ordinateur n’a aucun coup. C’est encore à vous.',
    youWon: 'Vous avez gagné !',
    computerWon: 'L’ordinateur a gagné',
    drawn: 'Égalité',
    board: (you, computer) => `Plateau de Reversi. Vous avez ${you} pions, l’ordinateur en a ${computer}.`,
  },
};
