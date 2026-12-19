// Tractor Jam's words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface TractorWords extends GameWords {
  /** The first half of the label, e.g. "Moves: 7". */
  moves: (n: number) => string;
  /** The second half of the label, e.g. "Fewest possible: 12". */
  fewest: (n: number) => string;
  /** The Hint button's label, and its name for screen readers. */
  hint: string;
  hintAria: string;
  /** The yard's name for screen readers. */
  board: string;
}

export const TRACTOR_WORDS: Record<Language, TractorWords> = {
  en: {
    name: 'Tractor Jam',
    about: 'Slide the farm vehicles aside to get the red tractor out of the gate.',
    rules: [
      'Get the red tractor out of the gate on the right.',
      'Every vehicle slides only the way it lies: across, or up and down.',
      'Drag a vehicle, or tap it and then tap an empty square in its line.',
      'One slide is one move, however far it goes.',
      'Try to use as few moves as you can. The label shows the fewest possible.',
      'Stuck? Tap Hint to see which vehicle to move next.',
      'Made a wrong slide? Tap Undo.',
    ],
    levels: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
    moves: (n) => `Moves: ${n}`,
    fewest: (n) => `Fewest possible: ${n}`,
    hint: 'Hint',
    hintAria: 'Show which vehicle to move next',
    board: 'Farmyard',
  },
  'pt-BR': {
    name: 'Trator Preso',
    about: 'Afaste os veículos da fazenda para o trator vermelho sair pelo portão.',
    rules: [
      'Faça o trator vermelho sair pelo portão, à direita.',
      'Cada veículo só desliza no sentido em que está deitado: de lado, ou para cima e para baixo.',
      'Arraste um veículo, ou toque nele e depois em um quadrado vazio na linha dele.',
      'Um deslize é um movimento, não importa a distância.',
      'Tente usar o menor número de movimentos. A etiqueta mostra o mínimo possível.',
      'Empacou? Toque em Dica para ver qual veículo mover.',
      'Deslizou errado? Toque em Desfazer.',
    ],
    levels: { easy: 'Fácil', medium: 'Médio', hard: 'Difícil' },
    moves: (n) => `Movimentos: ${n}`,
    fewest: (n) => `Mínimo possível: ${n}`,
    hint: 'Dica',
    hintAria: 'Mostrar qual veículo mover agora',
    board: 'Pátio da fazenda',
  },
  it: {
    name: 'Trattore Bloccato',
    about: 'Sposta i veicoli della fattoria per far uscire il trattore rosso dal cancello.',
    rules: [
      'Fai uscire il trattore rosso dal cancello a destra.',
      'Ogni veicolo scivola solo nel verso in cui è disteso: di lato, oppure su e giù.',
      'Trascina un veicolo, oppure toccalo e poi tocca una casella vuota sulla sua linea.',
      'Uno scivolamento è una mossa, per quanto lontano vada.',
      'Cerca di usare meno mosse che puoi. L’etichetta mostra il minimo possibile.',
      'Sei bloccato? Tocca Aiuto per vedere quale veicolo spostare.',
      'Scivolato male? Tocca Annulla.',
    ],
    levels: { easy: 'Facile', medium: 'Medio', hard: 'Difficile' },
    moves: (n) => `Mosse: ${n}`,
    fewest: (n) => `Minimo possibile: ${n}`,
    hint: 'Aiuto',
    hintAria: 'Mostra quale veicolo spostare adesso',
    board: 'Cortile della fattoria',
  },
  ro: {
    name: 'Tractorul Blocat',
    about: 'Mută vehiculele fermei din drum ca tractorul roșu să iasă pe poartă.',
    rules: [
      'Scoate tractorul roșu pe poarta din dreapta.',
      'Fiecare vehicul alunecă doar în direcția în care stă: într-o parte, sau în sus și în jos.',
      'Trage un vehicul, sau atinge-l și apoi atinge un pătrățel gol pe linia lui.',
      'O alunecare este o mutare, oricât de departe merge.',
      'Încearcă să folosești cât mai puține mutări. Eticheta arată numărul minim posibil.',
      'Ai rămas blocat? Atinge Indiciu ca să vezi ce vehicul să muți.',
      'Ai alunecat greșit? Atinge Anulează.',
    ],
    levels: { easy: 'Ușor', medium: 'Mediu', hard: 'Greu' },
    moves: (n) => `Mutări: ${n}`,
    fewest: (n) => `Minim posibil: ${n}`,
    hint: 'Indiciu',
    hintAria: 'Arată ce vehicul să muți acum',
    board: 'Curtea fermei',
  },
  fr: {
    name: 'Tracteur Coincé',
    about: 'Faites glisser les véhicules de la ferme pour que le tracteur rouge sorte par le portail.',
    rules: [
      'Faites sortir le tracteur rouge par le portail, à droite.',
      'Chaque véhicule ne glisse que dans le sens où il est couché : de côté, ou de haut en bas.',
      'Faites glisser un véhicule, ou touchez-le puis touchez une case vide sur sa ligne.',
      'Un glissement compte pour un coup, quelle que soit la distance.',
      'Essayez d’utiliser le moins de coups possible. L’étiquette indique le minimum possible.',
      'Bloqué ? Touchez Indice pour voir quel véhicule déplacer.',
      'Un mauvais glissement ? Touchez Annuler.',
    ],
    levels: { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' },
    moves: (n) => `Coups : ${n}`,
    fewest: (n) => `Minimum possible : ${n}`,
    hint: 'Indice',
    hintAria: 'Montrer quel véhicule déplacer maintenant',
    board: 'Cour de la ferme',
  },
};
