// Sudoku's words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface SudokuWords extends GameWords {
  /** The button that clears the chosen square. */
  erase: string;
  /** The button that switches pencil notes on and off (shown as "Notes: on"). */
  notes: string;
  on: string;
  off: string;
  /** Spoken name of the grid and of the number pad. */
  grid: string;
  pad: string;
}

export const SUDOKU_WORDS: Record<Language, SudokuWords> = {
  en: {
    name: 'Sudoku',
    about: 'Fill the grid with 1 to 9, once in every row, column and box.',
    rules: [
      'Fill the grid so that every row, every column and every 3 × 3 box holds the numbers 1 to 9 once each.',
      'Tap a square, then tap a number to put it there. Tap the same number again to take it out.',
      'Numbers in dark bold print were given to you and cannot be changed.',
      'Turn Notes on to jot small pencil marks in a square instead of a number.',
      'Erase clears the chosen square, numbers and notes.',
      'A number that clashes with another in its row, column or box turns red. Red only means a clash, not a wrong answer.',
      'Made a slip? Tap Undo. The game is won when the grid is full and right.',
    ],
    levels: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
    erase: 'Erase',
    notes: 'Notes',
    on: 'on',
    off: 'off',
    grid: 'Sudoku grid',
    pad: 'Numbers',
  },
  'pt-BR': {
    name: 'Sudoku',
    about: 'Preencha a grade com 1 a 9, uma vez em cada linha, coluna e bloco.',
    rules: [
      'Preencha a grade de modo que cada linha, cada coluna e cada bloco de 3 × 3 tenha os números de 1 a 9, uma vez cada.',
      'Toque em um quadrado e depois em um número para colocá-lo. Toque no mesmo número de novo para tirá-lo.',
      'Os números em negrito escuro já vieram prontos e não podem ser mudados.',
      'Ligue Notas para anotar pequenas marcas a lápis no quadrado, em vez de um número.',
      'Apagar limpa o quadrado escolhido, com números e notas.',
      'Um número que repete outro na mesma linha, coluna ou bloco fica vermelho. O vermelho só mostra repetição, não resposta errada.',
      'Errou? Toque em Desfazer. Você vence quando a grade estiver cheia e certa.',
    ],
    levels: { easy: 'Fácil', medium: 'Médio', hard: 'Difícil' },
    erase: 'Apagar',
    notes: 'Notas',
    on: 'ligado',
    off: 'desligado',
    grid: 'Grade de Sudoku',
    pad: 'Números',
  },
  it: {
    name: 'Sudoku',
    about: 'Riempi la griglia con i numeri da 1 a 9, una volta per riga, colonna e riquadro.',
    rules: [
      'Riempi la griglia in modo che ogni riga, ogni colonna e ogni riquadro 3 × 3 contenga i numeri da 1 a 9 una volta sola.',
      'Tocca una casella, poi tocca un numero per metterlo. Tocca di nuovo lo stesso numero per toglierlo.',
      'I numeri in grassetto scuro sono già dati e non si possono cambiare.',
      'Attiva Note per scrivere piccoli appunti a matita in una casella al posto di un numero.',
      'Cancella svuota la casella scelta, numeri e note.',
      'Un numero uguale a un altro nella stessa riga, colonna o riquadro diventa rosso. Il rosso indica solo un conflitto, non una risposta sbagliata.',
      'Hai sbagliato? Tocca Annulla. Hai vinto quando la griglia è piena e giusta.',
    ],
    levels: { easy: 'Facile', medium: 'Medio', hard: 'Difficile' },
    erase: 'Cancella',
    notes: 'Note',
    on: 'sì',
    off: 'no',
    grid: 'Griglia del Sudoku',
    pad: 'Numeri',
  },
  ro: {
    name: 'Sudoku',
    about: 'Completează grila cu cifrele de la 1 la 9, o dată pe fiecare rând, coloană și pătrat.',
    rules: [
      'Completează grila astfel încât fiecare rând, fiecare coloană și fiecare pătrat de 3 × 3 să aibă cifrele de la 1 la 9, câte o dată.',
      'Atinge un pătrățel, apoi atinge o cifră ca să o pui acolo. Atinge aceeași cifră din nou ca s-o scoți.',
      'Cifrele cu litere groase și închise erau deja date și nu pot fi schimbate.',
      'Pornește Notițe ca să scrii mici semne cu creionul în pătrățel, în loc de o cifră.',
      'Șterge golește pătrățelul ales, cu cifre și notițe.',
      'O cifră care se repetă pe același rând, coloană sau pătrat devine roșie. Roșul arată doar o repetare, nu un răspuns greșit.',
      'Ai greșit? Atinge Anulează. Ai câștigat când grila este plină și corectă.',
    ],
    levels: { easy: 'Ușor', medium: 'Mediu', hard: 'Greu' },
    erase: 'Șterge',
    notes: 'Notițe',
    on: 'pornit',
    off: 'oprit',
    grid: 'Grila de Sudoku',
    pad: 'Cifre',
  },
  fr: {
    name: 'Sudoku',
    about: 'Remplissez la grille avec les chiffres de 1 à 9, une fois par ligne, par colonne et par carré.',
    rules: [
      'Remplissez la grille pour que chaque ligne, chaque colonne et chaque carré de 3 × 3 contienne une seule fois les chiffres de 1 à 9.',
      'Touchez une case, puis touchez un chiffre pour le placer. Touchez de nouveau le même chiffre pour l’enlever.',
      'Les chiffres en gras foncé vous sont donnés et ne peuvent pas être changés.',
      'Activez Notes pour écrire de petites marques au crayon dans une case, à la place d’un chiffre.',
      'Effacer vide la case choisie, chiffres et notes.',
      'Un chiffre qui se répète dans sa ligne, sa colonne ou son carré devient rouge. Le rouge indique seulement une répétition, pas une mauvaise réponse.',
      'Une erreur ? Touchez Annuler. Vous gagnez quand la grille est pleine et juste.',
    ],
    levels: { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' },
    erase: 'Effacer',
    notes: 'Notes',
    on: 'activées',
    off: 'désactivées',
    grid: 'Grille de Sudoku',
    pad: 'Chiffres',
  },
};
