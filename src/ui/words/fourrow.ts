// Four in a Row's words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface FourRowWords extends GameWords {
  /** The status line above or beside the rack. */
  yourTurn: string;
  thinking: string;
  youWon: string;
  computerWon: string;
  /** The status line when the rack is full. */
  drawn: string;
  /** The rack's name for screen readers. */
  board: string;
  /** The label of the button over a column, e.g. "Column 3". */
  column: (n: number) => string;
  /** What a screen reader says for a column that cannot take another counter. */
  columnFull: (n: number) => string;
  /** A space's description for screen readers. */
  yours: string;
  theirs: string;
}

export const FOUR_ROW_WORDS: Record<Language, FourRowWords> = {
  en: {
    name: 'Four in a Row',
    about: 'Drop red counters and get four in a line before the computer does.',
    rules: [
      'You play the red counters and you go first. The computer plays the cream ones.',
      'Tap a column, or drag over it and let go, to drop a counter. It falls to the lowest empty space.',
      'Get four of your counters in a line, across, up and down, or slanting, to win.',
      'Stop the computer from getting four in a line too.',
      'A ring marks the computer’s last counter.',
      'If the rack fills up with no line of four, it is a draw.',
      'Tap Undo to take back your move and the computer’s reply. The level sets how well the computer plays.',
    ],
    levels: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
    deadEnd: 'The computer won this time.',
    draw: 'It’s a draw: the rack is full.',
    yourTurn: 'Your turn',
    thinking: 'The computer is thinking…',
    youWon: 'You won!',
    computerWon: 'The computer won',
    drawn: 'A draw',
    board: 'Four in a Row rack',
    column: (n) => `Column ${n}`,
    columnFull: (n) => `Column ${n}, full`,
    yours: 'your counter',
    theirs: 'the computer’s counter',
  },
  'pt-BR': {
    name: 'Quatro em Linha',
    about: 'Solte fichas vermelhas e forme uma linha de quatro antes do computador.',
    rules: [
      'Você joga com as fichas vermelhas e começa. O computador joga com as de cor creme.',
      'Toque em uma coluna, ou arraste sobre ela e solte, para deixar cair uma ficha. Ela cai até o menor espaço vazio.',
      'Forme uma linha de quatro fichas suas, na horizontal, na vertical ou na diagonal, para ganhar.',
      'Impeça também o computador de formar uma linha de quatro.',
      'Um anel marca a última ficha do computador.',
      'Se o quadro ficar cheio sem nenhuma linha de quatro, é empate.',
      'Toque em Desfazer para voltar atrás na sua jogada e na resposta do computador. O nível muda o quanto o computador joga bem.',
    ],
    levels: { easy: 'Fácil', medium: 'Médio', hard: 'Difícil' },
    deadEnd: 'O computador ganhou desta vez.',
    draw: 'Deu empate: o quadro está cheio.',
    yourTurn: 'Sua vez',
    thinking: 'O computador está pensando…',
    youWon: 'Você ganhou!',
    computerWon: 'O computador ganhou',
    drawn: 'Empate',
    board: 'Quadro do Quatro em Linha',
    column: (n) => `Coluna ${n}`,
    columnFull: (n) => `Coluna ${n}, cheia`,
    yours: 'sua ficha',
    theirs: 'ficha do computador',
  },
  it: {
    name: 'Quattro in fila',
    about: 'Lascia cadere gettoni rossi e fai quattro in fila prima del computer.',
    rules: [
      'Giochi con i gettoni rossi e inizi tu. Il computer gioca con quelli color crema.',
      'Tocca una colonna, o trascina sopra di essa e rilascia, per far cadere un gettone. Cade fino alla casella vuota più in basso.',
      'Metti quattro gettoni tuoi in fila, in orizzontale, in verticale o in diagonale, per vincere.',
      'Impedisci anche al computer di fare quattro in fila.',
      'Un cerchio segna l’ultimo gettone del computer.',
      'Se la griglia si riempie senza nessuna fila di quattro, è un pareggio.',
      'Tocca Annulla per riprendere la tua mossa e la risposta del computer. Il livello cambia quanto bene gioca il computer.',
    ],
    levels: { easy: 'Facile', medium: 'Medio', hard: 'Difficile' },
    deadEnd: 'Questa volta ha vinto il computer.',
    draw: 'È un pareggio: la griglia è piena.',
    yourTurn: 'Tocca a te',
    thinking: 'Il computer sta pensando…',
    youWon: 'Hai vinto!',
    computerWon: 'Ha vinto il computer',
    drawn: 'Pareggio',
    board: 'Griglia del Quattro in fila',
    column: (n) => `Colonna ${n}`,
    columnFull: (n) => `Colonna ${n}, piena`,
    yours: 'il tuo gettone',
    theirs: 'il gettone del computer',
  },
  ro: {
    name: 'Patru în linie',
    about: 'Lasă să cadă jetoane roșii și fă patru în linie înaintea calculatorului.',
    rules: [
      'Tu joci cu jetoanele roșii și începi primul. Calculatorul joacă cu cele crem.',
      'Atinge o coloană, sau trage peste ea și ridică degetul, ca să lași să cadă un jeton. Cade până la cel mai de jos loc liber.',
      'Fă patru jetoane de-ale tale în linie, pe orizontală, pe verticală sau pe diagonală, ca să câștigi.',
      'Împiedică și calculatorul să facă patru în linie.',
      'Un inel arată ultimul jeton al calculatorului.',
      'Dacă tabla se umple fără nicio linie de patru, este remiză.',
      'Atinge Anulează ca să iei înapoi mutarea ta și răspunsul calculatorului. Nivelul schimbă cât de bine joacă calculatorul.',
    ],
    levels: { easy: 'Ușor', medium: 'Mediu', hard: 'Greu' },
    deadEnd: 'Calculatorul a câștigat de data aceasta.',
    draw: 'Este remiză: tabla este plină.',
    yourTurn: 'Rândul tău',
    thinking: 'Calculatorul se gândește…',
    youWon: 'Ai câștigat!',
    computerWon: 'Calculatorul a câștigat',
    drawn: 'Remiză',
    board: 'Tabla de Patru în linie',
    column: (n) => `Coloana ${n}`,
    columnFull: (n) => `Coloana ${n}, plină`,
    yours: 'jetonul tău',
    theirs: 'jetonul calculatorului',
  },
  fr: {
    name: 'Quatre en ligne',
    about: 'Laissez tomber des jetons rouges et alignez-en quatre avant l’ordinateur.',
    rules: [
      'Vous jouez les jetons rouges et vous commencez. L’ordinateur joue les jetons crème.',
      'Touchez une colonne, ou glissez le doigt dessus puis relâchez, pour lâcher un jeton. Il tombe jusqu’à la case vide la plus basse.',
      'Alignez quatre de vos jetons, à l’horizontale, à la verticale ou en diagonale, pour gagner.',
      'Empêchez aussi l’ordinateur d’en aligner quatre.',
      'Un anneau marque le dernier jeton de l’ordinateur.',
      'Si la grille se remplit sans aucun alignement de quatre, c’est match nul.',
      'Touchez Annuler pour reprendre votre coup et la réponse de l’ordinateur. Le niveau change la force de l’ordinateur.',
    ],
    levels: { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' },
    deadEnd: 'L’ordinateur a gagné cette fois.',
    draw: 'Match nul : la grille est pleine.',
    yourTurn: 'À vous de jouer',
    thinking: 'L’ordinateur réfléchit…',
    youWon: 'Vous avez gagné !',
    computerWon: 'L’ordinateur a gagné',
    drawn: 'Match nul',
    board: 'Grille du Quatre en ligne',
    column: (n) => `Colonne ${n}`,
    columnFull: (n) => `Colonne ${n}, pleine`,
    yours: 'votre jeton',
    theirs: 'le jeton de l’ordinateur',
  },
};
