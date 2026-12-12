// Every word the player sees, in English, Brazilian Portuguese, Italian and Romanian.
// Card faces keep the usual A, J, Q, K letters in every language.

import type { Suit } from '../core/cards';
import type { GameId } from '../core/game';
import type { BackId } from './backs';

export const LANGUAGES = ['en', 'pt-BR', 'it', 'ro'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Each language's name in that language, for the picker. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  'pt-BR': 'Português (Brasil)',
  it: 'Italiano',
  ro: 'Română',
};

export interface Strings {
  appTitle: string;
  undo: string;
  newGame: string;
  settings: string;
  chooseGame: string;
  cardTable: string;
  newTitle: string;
  newBody: string;
  startNew: string;
  keepPlaying: string;
  backTitle: string;
  backs: Record<BackId, string>;
  choosePhoto: string;
  chooseOtherPhoto: string;
  photoError: string;
  turn1: string;
  turn3: string;
  suits1: string;
  suits2: string;
  suits4: string;
  columns8: string;
  columns10: string;
  emptyColumns: string;
  kingsOnly: string;
  anyCard: string;
  nextGameNote: string;
  language: string;
  /** Small print at the foot of Settings, before the version number. */
  version: string;
  done: string;
  wellDone: string;
  tapForNew: string;
  faceDown: string;
  /** The toolbar button that opens a game's rules, and the rules sheet's heading. */
  rules: string;
  howToPlay(game: string): string;
  /** Mahjong: shown when no two free tiles match, with a button that shuffles the rest. */
  noPairs: string;
  shuffle: string;
  /** Mole Hunt: the Dig and Flag buttons under the field. */
  dig: string;
  flag: string;
  /** Mole Hunt: how many moles are not flagged yet. */
  molesLeft(count: number): string;
  /** Mole Hunt: shown after digging up a mole, with an Undo button. */
  moleFound: string;
  /** Mole Hunt levels, in Settings. */
  minesEasy: string;
  minesMedium: string;
  minesHard: string;
  /** Mole Hunt: the field's name for screen readers. */
  field: string;
  /** Mahjong tile pictures, in kind order (see tiles.ts). */
  tiles: readonly string[];
  games: Record<GameId, { name: string; about: string }>;
  ranks: readonly string[];
  suitNames: Record<Suit, string>;
  cardName(rank: string, suit: string): string;
}

const EN: Strings = {
  appTitle: 'Farmhouse Solitaire',
  undo: 'Undo',
  newGame: 'New game',
  settings: 'Settings',
  chooseGame: 'Choose a game',
  cardTable: 'Card table',
  newTitle: 'Start a new game?',
  newBody: 'The cards on the table will be put away and fresh cards dealt.',
  startNew: 'Start a new game',
  keepPlaying: 'Keep playing',
  backTitle: 'Back of the cards',
  backs: { barn: 'Red barn', tractor: 'Tractor', sheep: 'Sheep', cow: 'Friesian cow', hen: 'Hen', gingham: 'Gingham', photo: 'Your photo' },
  choosePhoto: 'Choose a photo…',
  chooseOtherPhoto: 'Choose a different photo…',
  photoError: 'Sorry, that photo could not be used. Please try another one.',
  turn1: 'Turn 1 card',
  turn3: 'Turn 3 cards',
  suits1: '1 suit',
  suits2: '2 suits',
  suits4: '4 suits',
  columns8: '8 columns',
  columns10: '10 columns',
  emptyColumns: 'Empty columns',
  kingsOnly: 'Kings only',
  anyCard: 'Any card',
  nextGameNote: 'Starts with your next new game.',
  language: 'Language',
  version: 'Version',
  done: 'Done',
  wellDone: 'Well done!',
  tapForNew: 'Tap anywhere for a new game',
  faceDown: 'Face-down card',
  rules: 'Rules',
  howToPlay: (game) => `How to play ${game}`,
  noPairs: 'No pairs left to match.',
  shuffle: 'Shuffle',
  dig: 'Dig',
  flag: 'Flag',
  molesLeft: (count) => {
    if (count === 1) {
      return '1 mole left';
    }
    return `${count} moles left`;
  },
  moleFound: 'You dug up a mole!',
  minesEasy: 'Easy',
  minesMedium: 'Medium',
  minesHard: 'Hard',
  field: 'Field',
  tiles: [
    'Apple', 'Pear', 'Carrot', 'Corn', 'Pumpkin', 'Sunflower', 'Eggs', 'Chick', 'Cow',
    'Pig', 'Sheep', 'Grapes', 'Tree', 'Tractor', 'Milk churn', 'Wheat', 'Watering can', 'Barn',
  ],
  games: {
    klondike: { name: 'Klondike', about: 'The classic. Build down in red and black.' },
    spider: { name: 'Spider', about: 'Build runs from King down to Ace.' },
    freecell: { name: 'FreeCell', about: 'Every card face up, with four spare cells.' },
    pyramid: { name: 'Pyramid', about: 'Pair two cards that add up to 13. Kings go on their own.' },
    tripeaks: { name: 'TriPeaks', about: 'Clear the peaks with cards one higher or lower.' },
    golf: { name: 'Golf', about: 'Clear the columns with cards one higher or lower.' },
    yukon: { name: 'Yukon', about: 'Like Klondike, but any face-up card can move.' },
    mahjong: { name: 'Mahjong', about: 'Match two free tiles with the same picture.' },
    mines: { name: 'Mole Hunt', about: 'Dig the field. Numbers show how many moles are next door.' },
  },
  ranks: ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'],
  suitNames: { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' },
  cardName: (rank, suit) => `${rank} of ${suit}`,
};

const PT_BR: Strings = {
  appTitle: 'Paciência da Fazenda',
  undo: 'Desfazer',
  newGame: 'Novo jogo',
  settings: 'Configurações',
  chooseGame: 'Escolha um jogo',
  cardTable: 'Mesa',
  newTitle: 'Começar um novo jogo?',
  newBody: 'As cartas da mesa serão recolhidas e novas cartas serão distribuídas.',
  startNew: 'Começar um novo jogo',
  keepPlaying: 'Continuar jogando',
  backTitle: 'Verso das cartas',
  backs: { barn: 'Celeiro', tractor: 'Trator', sheep: 'Ovelha', cow: 'Vaca holandesa', hen: 'Galinha', gingham: 'Xadrez', photo: 'Sua foto' },
  choosePhoto: 'Escolher uma foto…',
  chooseOtherPhoto: 'Escolher outra foto…',
  photoError: 'Desculpe, não foi possível usar essa foto. Tente outra.',
  turn1: 'Virar 1 carta',
  turn3: 'Virar 3 cartas',
  suits1: '1 naipe',
  suits2: '2 naipes',
  suits4: '4 naipes',
  columns8: '8 colunas',
  columns10: '10 colunas',
  emptyColumns: 'Colunas vazias',
  kingsOnly: 'Só Reis',
  anyCard: 'Qualquer carta',
  nextGameNote: 'Vale a partir do próximo jogo.',
  language: 'Idioma',
  version: 'Versão',
  done: 'Pronto',
  wellDone: 'Parabéns!',
  tapForNew: 'Toque em qualquer lugar para um novo jogo',
  faceDown: 'Carta virada para baixo',
  rules: 'Regras',
  howToPlay: (game) => `Como jogar ${game}`,
  noPairs: 'Não há mais pares.',
  shuffle: 'Embaralhar',
  dig: 'Cavar',
  flag: 'Bandeira',
  molesLeft: (count) => {
    if (count === 1) {
      return 'Falta 1 toupeira';
    }
    return `Faltam ${count} toupeiras`;
  },
  moleFound: 'Você desenterrou uma toupeira!',
  minesEasy: 'Fácil',
  minesMedium: 'Médio',
  minesHard: 'Difícil',
  field: 'Campo',
  tiles: [
    'Maçã', 'Pera', 'Cenoura', 'Milho', 'Abóbora', 'Girassol', 'Ovos', 'Pintinho', 'Vaca',
    'Porco', 'Ovelha', 'Uvas', 'Árvore', 'Trator', 'Latão de leite', 'Trigo', 'Regador', 'Celeiro',
  ],
  games: {
    klondike: { name: 'Klondike', about: 'O clássico. Desça alternando vermelho e preto.' },
    spider: { name: 'Spider', about: 'Monte sequências do Rei até o Ás.' },
    freecell: { name: 'FreeCell', about: 'Todas as cartas viradas para cima, com quatro casas livres.' },
    pyramid: { name: 'Pirâmide', about: 'Junte duas cartas que somem 13. O Rei sai sozinho.' },
    tripeaks: { name: 'TriPeaks', about: 'Limpe os picos com cartas uma acima ou uma abaixo.' },
    golf: { name: 'Golfe', about: 'Limpe as colunas com cartas uma acima ou uma abaixo.' },
    yukon: { name: 'Yukon', about: 'Como o Klondike, mas qualquer carta virada pode ser movida.' },
    mahjong: { name: 'Mahjong', about: 'Junte duas peças livres com o mesmo desenho.' },
    mines: { name: 'Caça-Toupeiras', about: 'Cave o campo. Os números mostram quantas toupeiras há ao redor.' },
  },
  ranks: ['Ás', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Valete', 'Dama', 'Rei'],
  suitNames: { S: 'espadas', H: 'copas', D: 'ouros', C: 'paus' },
  cardName: (rank, suit) => `${rank} de ${suit}`,
};

const IT: Strings = {
  appTitle: 'Solitario della Fattoria',
  undo: 'Annulla',
  newGame: 'Nuova partita',
  settings: 'Impostazioni',
  chooseGame: 'Scegli un gioco',
  cardTable: 'Tavolo da gioco',
  newTitle: 'Iniziare una nuova partita?',
  newBody: 'Le carte sul tavolo verranno raccolte e ne verranno distribuite di nuove.',
  startNew: 'Inizia una nuova partita',
  keepPlaying: 'Continua a giocare',
  backTitle: 'Dorso delle carte',
  backs: { barn: 'Fienile', tractor: 'Trattore', sheep: 'Pecora', cow: 'Mucca frisona', hen: 'Gallina', gingham: 'Quadretti', photo: 'La tua foto' },
  choosePhoto: 'Scegli una foto…',
  chooseOtherPhoto: "Scegli un'altra foto…",
  photoError: "Spiacenti, non è stato possibile usare questa foto. Provane un'altra.",
  turn1: 'Gira 1 carta',
  turn3: 'Gira 3 carte',
  suits1: '1 seme',
  suits2: '2 semi',
  suits4: '4 semi',
  columns8: '8 colonne',
  columns10: '10 colonne',
  emptyColumns: 'Colonne vuote',
  kingsOnly: 'Solo i Re',
  anyCard: 'Qualsiasi carta',
  nextGameNote: 'Vale dalla prossima partita.',
  language: 'Lingua',
  version: 'Versione',
  done: 'Fatto',
  wellDone: 'Complimenti!',
  tapForNew: 'Tocca ovunque per una nuova partita',
  faceDown: 'Carta coperta',
  rules: 'Regole',
  howToPlay: (game) => `Come si gioca a ${game}`,
  noPairs: 'Non ci sono più coppie.',
  shuffle: 'Mescola',
  dig: 'Scava',
  flag: 'Bandierina',
  molesLeft: (count) => {
    if (count === 1) {
      return 'Manca 1 talpa';
    }
    return `Mancano ${count} talpe`;
  },
  moleFound: 'Hai scovato una talpa!',
  minesEasy: 'Facile',
  minesMedium: 'Medio',
  minesHard: 'Difficile',
  field: 'Campo',
  tiles: [
    'Mela', 'Pera', 'Carota', 'Mais', 'Zucca', 'Girasole', 'Uova', 'Pulcino', 'Mucca',
    'Maiale', 'Pecora', 'Uva', 'Albero', 'Trattore', 'Bidone del latte', 'Grano', 'Annaffiatoio', 'Fienile',
  ],
  games: {
    klondike: { name: 'Klondike', about: 'Il classico. Scendi alternando rosso e nero.' },
    spider: { name: 'Spider', about: "Forma scale dal Re fino all'Asso." },
    freecell: { name: 'FreeCell', about: 'Tutte le carte scoperte, con quattro celle libere.' },
    pyramid: { name: 'Piramide', about: 'Abbina due carte che sommate fanno 13. I Re escono da soli.' },
    tripeaks: { name: 'TriPeaks', about: 'Libera i picchi con carte di un valore in più o in meno.' },
    golf: { name: 'Golf', about: 'Libera le colonne con carte di un valore in più o in meno.' },
    yukon: { name: 'Yukon', about: 'Come il Klondike, ma puoi spostare qualsiasi carta scoperta.' },
    mahjong: { name: 'Mahjong', about: 'Abbina due tessere libere con la stessa figura.' },
    mines: { name: 'Caccia alle talpe', about: 'Scava il campo. I numeri dicono quante talpe ci sono intorno.' },
  },
  ranks: ['Asso', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Fante', 'Donna', 'Re'],
  suitNames: { S: 'picche', H: 'cuori', D: 'quadri', C: 'fiori' },
  cardName: (rank, suit) => `${rank} di ${suit}`,
};

const RO: Strings = {
  appTitle: 'Pasiențe de la fermă',
  undo: 'Anulează',
  newGame: 'Joc nou',
  settings: 'Setări',
  chooseGame: 'Alege un joc',
  cardTable: 'Masa de joc',
  newTitle: 'Începi un joc nou?',
  newBody: 'Cărțile de pe masă vor fi strânse și se vor împărți cărți noi.',
  startNew: 'Începe un joc nou',
  keepPlaying: 'Continuă jocul',
  backTitle: 'Spatele cărților',
  backs: { barn: 'Hambar', tractor: 'Tractor', sheep: 'Oaie', cow: 'Vacă bălțată', hen: 'Găină', gingham: 'Carouri', photo: 'Fotografia ta' },
  choosePhoto: 'Alege o fotografie…',
  chooseOtherPhoto: 'Alege altă fotografie…',
  photoError: 'Ne pare rău, fotografia nu a putut fi folosită. Încearcă alta.',
  turn1: 'Întoarce 1 carte',
  turn3: 'Întoarce 3 cărți',
  suits1: '1 culoare',
  suits2: '2 culori',
  suits4: '4 culori',
  columns8: '8 coloane',
  columns10: '10 coloane',
  emptyColumns: 'Coloane goale',
  kingsOnly: 'Doar Regi',
  anyCard: 'Orice carte',
  nextGameNote: 'Se aplică de la următorul joc.',
  language: 'Limbă',
  version: 'Versiunea',
  done: 'Gata',
  wellDone: 'Bravo!',
  tapForNew: 'Atinge oriunde pentru un joc nou',
  faceDown: 'Carte cu fața în jos',
  rules: 'Reguli',
  howToPlay: (game) => `Cum se joacă ${game}`,
  noPairs: 'Nu mai sunt perechi.',
  shuffle: 'Amestecă',
  dig: 'Sapă',
  flag: 'Steguleț',
  molesLeft: (count) => {
    if (count === 1) {
      return 'A mai rămas 1 cârtiță';
    }
    // Romanian puts "de" before nouns after 20, 21… 100, 120… but not after 1–19 or 101–119.
    const lastTwo = count % 100;
    if (count >= 20 && (lastTwo === 0 || lastTwo >= 20)) {
      return `Au mai rămas ${count} de cârtițe`;
    }
    return `Au mai rămas ${count} cârtițe`;
  },
  moleFound: 'Ai dezgropat o cârtiță!',
  minesEasy: 'Ușor',
  minesMedium: 'Mediu',
  minesHard: 'Greu',
  field: 'Câmp',
  tiles: [
    'Măr', 'Pară', 'Morcov', 'Porumb', 'Dovleac', 'Floarea-soarelui', 'Ouă', 'Puișor', 'Vacă',
    'Porc', 'Oaie', 'Struguri', 'Copac', 'Tractor', 'Bidon de lapte', 'Grâu', 'Stropitoare', 'Hambar',
  ],
  games: {
    klondike: { name: 'Klondike', about: 'Clasicul. Coboară alternând roșu și negru.' },
    spider: { name: 'Spider', about: 'Formează șiruri de la Rege până la As.' },
    freecell: { name: 'FreeCell', about: 'Toate cărțile la vedere, cu patru celule libere.' },
    pyramid: { name: 'Piramida', about: 'Împerechează două cărți care fac împreună 13. Regii pleacă singuri.' },
    tripeaks: { name: 'TriPeaks', about: 'Curăță vârfurile cu cărți cu unu mai mare sau mai mic.' },
    golf: { name: 'Golf', about: 'Curăță coloanele cu cărți cu unu mai mare sau mai mic.' },
    yukon: { name: 'Yukon', about: 'Ca Klondike, dar poți muta orice carte întoarsă.' },
    mahjong: { name: 'Mahjong', about: 'Potrivește două piese libere cu aceeași imagine.' },
    mines: { name: 'Vânătoarea de cârtițe', about: 'Sapă câmpul. Numerele arată câte cârtițe sunt în jur.' },
  },
  ranks: ['As', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Valet', 'Damă', 'Rege'],
  suitNames: { S: 'pică', H: 'cupă', D: 'caro', C: 'treflă' },
  cardName: (rank, suit) => `${rank} de ${suit}`,
};

export const STRINGS: Record<Language, Strings> = { en: EN, 'pt-BR': PT_BR, it: IT, ro: RO };

let current: Language = 'en';

/** The words for the language in use. */
export function t(): Strings {
  return STRINGS[current];
}

export function currentLanguage(): Language {
  return current;
}

export function setLanguage(language: Language): void {
  current = language;
  document.documentElement.lang = language;
  document.title = STRINGS[language].appTitle;
}

/** The tablet's own language if we have it (any Portuguese gets the Brazilian words), else English. */
export function guessLanguage(): Language {
  let preferred: readonly string[] = [];
  if (typeof navigator !== 'undefined') {
    preferred = navigator.languages ?? [navigator.language];
  }
  for (const tag of preferred) {
    const lower = tag.toLowerCase();
    if (lower.startsWith('en')) {
      return 'en';
    }
    if (lower.startsWith('pt')) {
      return 'pt-BR';
    }
    if (lower.startsWith('it')) {
      return 'it';
    }
    if (lower.startsWith('ro')) {
      return 'ro';
    }
  }
  return 'en';
}

/** Spoken name of a card, e.g. "Queen of hearts", for screen readers. */
export function cardLabel(rank: number, suit: Suit): string {
  const words = t();
  return words.cardName(words.ranks[rank - 1], words.suitNames[suit]);
}

type TextKey = {
  [K in keyof Strings]: Strings[K] extends string ? K : never;
}[keyof Strings];

/**
 * Fills in the fixed text of the page: `data-i18n="key"` sets the text, `data-i18n-label="key"`
 * sets the aria-label, and `data-i18n-game="id"` shows that game's name.
 */
export function translatePage(root: ParentNode = document): void {
  const words = t();
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = words[el.dataset.i18n as TextKey];
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-label]').forEach((el) => {
    el.setAttribute('aria-label', words[el.dataset.i18nLabel as TextKey]);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-game]').forEach((el) => {
    el.textContent = words.games[el.dataset.i18nGame as GameId].name;
  });
}
