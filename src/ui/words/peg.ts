// Peg Solitaire's words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface PegWords extends GameWords {
  /** The label under the board, e.g. "Pegs left: 12". */
  pegsLeft: (n: number) => string;
  /** The board's name for screen readers. */
  board: string;
}

export const PEG_WORDS: Record<Language, PegWords> = {
  en: {
    name: 'Peg Solitaire',
    about: 'Jump pegs over each other until one is left.',
    rules: [
      'Every hole holds a peg except the middle one.',
      'Tap a peg to pick it up. The holes it can jump to light up.',
      'Tap a lit hole, or drag the peg there, to jump.',
      'The peg you jump over is taken away.',
      'Pegs jump up, down, left or right, never diagonally.',
      'Leave just one peg to win. Finishing in the middle is the perfect finish.',
      'Made a wrong jump? Tap Undo.',
    ],
    levels: { english: 'English board' },
    deadEnd: 'No more jumps.',
    pegsLeft: (n) => `Pegs left: ${n}`,
    board: 'Peg board',
  },
  'pt-BR': {
    name: 'Resta Um',
    about: 'Pule os pinos uns sobre os outros até sobrar um só.',
    rules: [
      'Todo buraco tem um pino, menos o do meio.',
      'Toque em um pino para pegá-lo. Os buracos aonde ele pode pular se acendem.',
      'Toque em um buraco aceso, ou arraste o pino até lá, para pular.',
      'O pino sobre o qual você pulou é retirado.',
      'Os pinos pulam para cima, para baixo, para a esquerda ou para a direita, nunca na diagonal.',
      'Deixe só um pino para ganhar. Terminar no meio é o final perfeito.',
      'Pulou errado? Toque em Desfazer.',
    ],
    levels: { english: 'Tabuleiro inglês' },
    deadEnd: 'Não há mais pulos.',
    pegsLeft: (n) => `Pinos restantes: ${n}`,
    board: 'Tabuleiro de pinos',
  },
  it: {
    name: 'Solitario',
    about: 'Salta i pioli uno sull’altro finché ne resta uno solo.',
    rules: [
      'Ogni buco ha un piolo, tranne quello al centro.',
      'Tocca un piolo per sollevarlo. I buchi dove può saltare si illuminano.',
      'Tocca un buco illuminato, o trascina il piolo fin là, per saltare.',
      'Il piolo scavalcato viene tolto.',
      'I pioli saltano in su, in giù, a sinistra o a destra, mai in diagonale.',
      'Lasciane uno solo per vincere. Finire al centro è la vittoria perfetta.',
      'Salto sbagliato? Tocca Annulla.',
    ],
    levels: { english: 'Tavola inglese' },
    deadEnd: 'Non ci sono più salti.',
    pegsLeft: (n) => `Pioli rimasti: ${n}`,
    board: 'Tavola dei pioli',
  },
  ro: {
    name: 'Solitarul cu pioni',
    about: 'Sari cu pionii unul peste altul până rămâne unul singur.',
    rules: [
      'Fiecare gaură are un pion, în afară de cea din mijloc.',
      'Atinge un pion ca să-l ridici. Găurile unde poate sări se luminează.',
      'Atinge o gaură luminată, sau trage pionul până acolo, ca să sari.',
      'Pionul peste care ai sărit este scos.',
      'Pionii sar în sus, în jos, la stânga sau la dreapta, niciodată pe diagonală.',
      'Lasă un singur pion ca să câștigi. Să termini în mijloc este finalul perfect.',
      'Ai sărit greșit? Atinge Anulează.',
    ],
    levels: { english: 'Tablă englezească' },
    deadEnd: 'Nu mai sunt sărituri.',
    pegsLeft: (n) => `Pioni rămași: ${n}`,
    board: 'Tabla cu pioni',
  },
  fr: {
    name: 'Solitaire',
    about: 'Sautez par-dessus les pions les uns après les autres jusqu’à ce qu’il n’en reste qu’un.',
    rules: [
      'Chaque trou contient un pion, sauf celui du milieu.',
      'Touchez un pion pour le soulever. Les trous où il peut sauter s’éclairent.',
      'Touchez un trou éclairé, ou faites glisser le pion jusque-là, pour sauter.',
      'Le pion que vous avez enjambé est retiré.',
      'Les pions sautent vers le haut, le bas, la gauche ou la droite, jamais en diagonale.',
      'Ne laissez qu’un seul pion pour gagner. Finir au milieu est la fin parfaite.',
      'Un saut raté ? Touchez Annuler.',
    ],
    levels: { english: 'Plateau anglais' },
    deadEnd: 'Il n’y a plus de sauts possibles.',
    pegsLeft: (n) => `Pions restants : ${n}`,
    board: 'Plateau de pions',
  },
};
