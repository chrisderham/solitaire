// Nonograms' words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface NonogramWords extends GameWords {
  /** The two buttons that choose what a touch or a drag puts on a square. */
  fill: string;
  cross: string;
  /** The grid's name for screen readers. */
  field: string;
}

export const NONOGRAM_WORDS: Record<Language, NonogramWords> = {
  en: {
    name: 'Nonograms',
    about: 'Fill in the squares to reveal a farm picture.',
    rules: [
      'Fill in the right squares to reveal a hidden farm picture.',
      'The numbers beside each row and above each column are the lengths of the runs of filled squares in that line, in order.',
      'A clue of 3 2 means three filled squares in a row, then at least one gap, then two filled squares.',
      'Fill mode paints squares in. Cross mode puts an X on squares you know are empty.',
      'Touch a square to mark it, or drag along a row or a column to mark several at once. Touch a marked square again to clear it.',
      'A row or column turns faint once it matches its numbers.',
      'Made a mistake? Tap Undo to take back your last stroke.',
    ],
    levels: { small: 'Small 5 × 5', medium: 'Medium 10 × 10', large: 'Large 15 × 15' },
    fill: 'Fill',
    cross: 'Cross',
    field: 'Picture grid',
  },
  'pt-BR': {
    name: 'Nonogramas',
    about: 'Preencha os quadrados para revelar um desenho da fazenda.',
    rules: [
      'Preencha os quadrados certos para revelar um desenho escondido da fazenda.',
      'Os números ao lado de cada linha e acima de cada coluna são os tamanhos das sequências de quadrados preenchidos naquela linha, em ordem.',
      'Uma dica 3 2 quer dizer três quadrados preenchidos seguidos, depois pelo menos um vazio, depois dois preenchidos.',
      'O modo Pintar preenche os quadrados. O modo Riscar põe um X nos quadrados que você sabe que estão vazios.',
      'Toque em um quadrado para marcá-lo, ou arraste ao longo de uma linha ou coluna para marcar vários de uma vez. Toque de novo em um quadrado marcado para limpá-lo.',
      'Uma linha ou coluna fica clarinha quando confere com os seus números.',
      'Errou? Toque em Desfazer para voltar o último traço.',
    ],
    levels: { small: 'Pequeno 5 × 5', medium: 'Médio 10 × 10', large: 'Grande 15 × 15' },
    fill: 'Pintar',
    cross: 'Riscar',
    field: 'Grade do desenho',
  },
  it: {
    name: 'Nonogrammi',
    about: 'Riempi i quadretti per rivelare un disegno della fattoria.',
    rules: [
      'Riempi i quadretti giusti per rivelare un disegno nascosto della fattoria.',
      'I numeri accanto a ogni riga e sopra ogni colonna sono le lunghezze delle serie di quadretti pieni in quella linea, in ordine.',
      'Un indizio 3 2 vuol dire tre quadretti pieni di fila, poi almeno uno vuoto, poi due pieni.',
      'Con Riempi i quadretti si colorano. Con Croce metti una X sui quadretti che sai essere vuoti.',
      'Tocca un quadretto per segnarlo, oppure trascina lungo una riga o una colonna per segnarne tanti insieme. Tocca di nuovo un quadretto segnato per cancellarlo.',
      'Una riga o colonna diventa chiara quando corrisponde ai suoi numeri.',
      'Hai sbagliato? Tocca Annulla per togliere l’ultimo tratto.',
    ],
    levels: { small: 'Piccolo 5 × 5', medium: 'Medio 10 × 10', large: 'Grande 15 × 15' },
    fill: 'Riempi',
    cross: 'Croce',
    field: 'Griglia del disegno',
  },
  ro: {
    name: 'Nonograme',
    about: 'Umple pătrățelele ca să apară un desen de la fermă.',
    rules: [
      'Umple pătrățelele potrivite ca să apară un desen ascuns de la fermă.',
      'Numerele de lângă fiecare rând și de deasupra fiecărei coloane sunt lungimile șirurilor de pătrățele pline din linia respectivă, în ordine.',
      'Un indiciu 3 2 înseamnă trei pătrățele pline la rând, apoi cel puțin unul gol, apoi două pline.',
      'Cu Umple, pătrățelele se colorează. Cu Cruce pui un X pe pătrățelele pe care le știi goale.',
      'Atinge un pătrățel ca să-l însemnezi sau trage de-a lungul unui rând ori a unei coloane ca să însemnezi mai multe odată. Atinge din nou un pătrățel însemnat ca să-l ștergi.',
      'Un rând sau o coloană se estompează când se potrivește cu numerele ei.',
      'Ai greșit? Atinge Anulează ca să iei înapoi ultima trăsătură.',
    ],
    levels: { small: 'Mic 5 × 5', medium: 'Mediu 10 × 10', large: 'Mare 15 × 15' },
    fill: 'Umple',
    cross: 'Cruce',
    field: 'Grila desenului',
  },
  fr: {
    name: 'Nonogrammes',
    about: 'Remplissez les cases pour faire apparaître un dessin de la ferme.',
    rules: [
      'Remplissez les bonnes cases pour faire apparaître un dessin caché de la ferme.',
      'Les nombres à côté de chaque ligne et au-dessus de chaque colonne donnent la longueur des séries de cases pleines de cette ligne, dans l’ordre.',
      'Un indice 3 2 veut dire trois cases pleines de suite, puis au moins une case vide, puis deux cases pleines.',
      'Avec Remplir, les cases se colorient. Avec Croix, vous mettez un X sur les cases que vous savez vides.',
      'Touchez une case pour la marquer, ou faites glisser le doigt le long d’une ligne ou d’une colonne pour en marquer plusieurs d’un coup. Touchez de nouveau une case marquée pour l’effacer.',
      'Une ligne ou une colonne s’estompe quand elle correspond à ses nombres.',
      'Une erreur ? Touchez Annuler pour reprendre votre dernier trait.',
    ],
    levels: { small: 'Petit 5 × 5', medium: 'Moyen 10 × 10', large: 'Grand 15 × 15' },
    fill: 'Remplir',
    cross: 'Croix',
    field: 'Grille du dessin',
  },
};
