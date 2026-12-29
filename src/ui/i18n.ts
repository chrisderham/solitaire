// Every word the player sees, in English, Brazilian Portuguese, Italian, Romanian and French.
// Card faces keep the usual A, J, Q, K letters in every language.

import type { Suit } from '../core/cards';
import type { GameId } from '../core/game';
import type { BackId } from './backs';
import { BACKGAMMON_WORDS } from './words/backgammon';
import { BALES_WORDS } from './words/bales';
import { DOMINOES_WORDS } from './words/dominoes';
import { DOTS_WORDS } from './words/dots';
import { FOUR_ROW_WORDS } from './words/fourrow';
import { MAZE_WORDS } from './words/maze';
import { MORRIS_WORDS } from './words/morris';
import { NONOGRAM_WORDS } from './words/nonogram';
import { NOUGHTS_WORDS } from './words/noughts';
import { PAIRS_WORDS } from './words/pairs';
import { PATHS_WORDS } from './words/paths';
import { PEG_WORDS } from './words/peg';
import { REVERSI_WORDS } from './words/reversi';
import { SHEEPDOG_WORDS } from './words/sheepdog';
import { SUDOKU_WORDS } from './words/sudoku';
import { TRACTOR_WORDS } from './words/tractor';
import { VEG_WORDS } from './words/veg';
import { CORN_WORDS } from './words/corn';
import { JIGSAW_WORDS } from './words/jigsaw';
import { SPOT_WORDS } from './words/spot';
import type { GameWords } from './words/types';
import { WORD_SEARCH_WORDS } from './words/wordsearch';

export const LANGUAGES = ['en', 'pt-BR', 'it', 'ro', 'fr'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Each language's name in that language, for the picker. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  'pt-BR': 'Português (Brasil)',
  it: 'Italiano',
  ro: 'Română',
  fr: 'Français',
};

/** The games that keep their own word lists in src/ui/words, by id. */
export const WORD_BOOKS = {
  maze: MAZE_WORDS,
  paths: PATHS_WORDS,
  pairs: PAIRS_WORDS,
  sudoku: SUDOKU_WORDS,
  nonogram: NONOGRAM_WORDS,
  peg: PEG_WORDS,
  wordsearch: WORD_SEARCH_WORDS,
  bales: BALES_WORDS,
  tractor: TRACTOR_WORDS,
  veg: VEG_WORDS,
  sheepdog: SHEEPDOG_WORDS,
  corn: CORN_WORDS,
  jigsaw: JIGSAW_WORDS,
  spot: SPOT_WORDS,
  fourrow: FOUR_ROW_WORDS,
  reversi: REVERSI_WORDS,
  dots: DOTS_WORDS,
  morris: MORRIS_WORDS,
  backgammon: BACKGAMMON_WORDS,
  noughts: NOUGHTS_WORDS,
  dominoes: DOMINOES_WORDS,
} as const satisfies Partial<Record<GameId, Readonly<Record<Language, GameWords>>>>;
export type BookGame = keyof typeof WORD_BOOKS;

/** Those games' names and picker lines in one language, for `Strings.games`. */
function bookGames(language: Language): Record<BookGame, { name: string; about: string }> {
  const out = {} as Record<BookGame, { name: string; about: string }>;
  for (const id of Object.keys(WORD_BOOKS) as BookGame[]) {
    const words: GameWords = WORD_BOOKS[id][language];
    out[id] = { name: words.name, about: words.about };
  }
  return out;
}

export interface Strings {
  appTitle: string;
  undo: string;
  newGame: string;
  settings: string;
  chooseGame: string;
  /** The game picker's tabs: the games played lately, then each kind. Short, so all five fit across a phone. */
  groups: { recent: string; cards: string; tiles: string; puzzles: string; board: string };
  /** Beside a game in the picker that has been started and not finished. */
  inProgress: string;
  play: string;
  continueGame: string;
  /** Back from a game's details to the list, on a phone. */
  allGames: string;
  level: string;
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
  sounds: string;
  soundOn: string;
  soundOff: string;
  /** On the About page, before the version number. */
  version: string;
  /** Over the settings that every game shares, beside the ones for a single game. */
  everyGame: string;
  /** Under Language, when the word search on the table was started in another language. */
  languageNote: string;
  /** The Share page: a QR code for another phone or tablet to scan, how to use it, and a button to send the link. */
  share: string;
  shareTitle: string;
  shareOpen: string;
  shareScan: string;
  shareKeep: string;
  shareSend: string;
  /** The QR code's name for screen readers. */
  shareCode: string;
  /** The About page: what the app is, what leaves the tablet, and the licences. */
  about: string;
  aboutMade: string;
  /** Shown while counting is off (see usage.ts), when it is true. */
  aboutPrivate: string;
  /** Shown instead while counting is on. Keep it true to what usage.ts sends. */
  aboutCounting: string;
  reportProblem: string;
  /** The switch for counting, in Settings. */
  counting: string;
  countingNote: string;
  aboutMadeFor: string;
  licences: string;
  licencesNote: string;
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
  appTitle: 'Farmhouse Games',
  undo: 'Undo',
  newGame: 'New game',
  settings: 'Settings',
  chooseGame: 'Choose a game',
  groups: { recent: 'Recent', cards: 'Cards', tiles: 'Tiles', puzzles: 'Puzzles', board: 'Board' },
  inProgress: 'In progress',
  play: 'Play',
  continueGame: 'Continue',
  allGames: 'All games',
  level: 'Level',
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
  sounds: 'Sounds',
  soundOn: 'On',
  soundOff: 'Off',
  version: 'Version',
  everyGame: 'For every game',
  languageNote: 'This word search keeps its words until you start a new game.',
  share: 'Share',
  shareTitle: 'Play on another phone or tablet',
  shareOpen: 'Open the camera on the other phone or tablet.',
  shareScan: 'Point it at this square, then tap the link that comes up.',
  shareKeep: 'To keep it like an app, open the browser’s menu and tap Add to Home screen.',
  shareSend: 'Send the link',
  shareCode: 'QR code with the app’s address',
  about: 'About',
  aboutMade: 'Farmhouse Games was made for one special player. It has no adverts and nothing to buy.',
  aboutPrivate: 'Nothing leaves this tablet: your games, scores and photo stay here, and it works without the internet.',
  aboutCounting: 'Your games, scores and photos stay on this device. To help improve the app, it counts how often it is opened, which games are started and how they end, and any errors. The counting is done by GoatCounter, which also notes the type of device and the country. No names, no cookies and no adverts. You can switch it off in Settings.',
  reportProblem: 'Report a problem',
  counting: 'Anonymous counting',
  countingNote: 'Counts games played and errors, to help improve the app. It never sends your name, scores or photos.',
  aboutMadeFor: 'The cards, pictures, sounds and words were all made for this app.',
  licences: 'Licences',
  licencesNote: 'To work without the internet it uses Workbox and vite-plugin-pwa, both under the MIT licence:',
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
    ...bookGames('en'),
  },
  ranks: ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'],
  suitNames: { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' },
  cardName: (rank, suit) => `${rank} of ${suit}`,
};

const PT_BR: Strings = {
  appTitle: 'Jogos da Fazenda',
  undo: 'Desfazer',
  newGame: 'Novo jogo',
  settings: 'Configurações',
  chooseGame: 'Escolha um jogo',
  groups: { recent: 'Recentes', cards: 'Cartas', tiles: 'Peças', puzzles: 'Desafios', board: 'Tabuleiro' },
  inProgress: 'Em andamento',
  play: 'Jogar',
  continueGame: 'Continuar',
  allGames: 'Todos os jogos',
  level: 'Nível',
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
  sounds: 'Sons',
  soundOn: 'Ligados',
  soundOff: 'Desligados',
  version: 'Versão',
  everyGame: 'Para todos os jogos',
  languageNote: 'Este caça-palavras mantém as palavras até você começar um novo jogo.',
  share: 'Compartilhar',
  shareTitle: 'Jogue em outro celular ou tablet',
  shareOpen: 'Abra a câmera do outro celular ou tablet.',
  shareScan: 'Aponte para este quadrado e toque no link que aparecer.',
  shareKeep: 'Para guardar como aplicativo, abra o menu do navegador e toque em Adicionar à tela inicial.',
  shareSend: 'Enviar o link',
  shareCode: 'Código QR com o endereço do aplicativo',
  about: 'Sobre',
  aboutMade: 'Este aplicativo foi feito para uma jogadora muito especial. Não tem anúncios nem nada para comprar.',
  aboutPrivate: 'Nada sai deste tablet: seus jogos, pontuações e foto ficam aqui, e ele funciona sem internet.',
  aboutCounting: 'Seus jogos, pontuações e fotos ficam neste aparelho. Para ajudar a melhorar o aplicativo, ele conta quantas vezes é aberto, quais jogos são começados e como terminam, e os erros. A contagem é feita pelo GoatCounter, que também anota o tipo de aparelho e o país. Sem nomes, sem cookies e sem anúncios. Você pode desligá-la em Configurações.',
  reportProblem: 'Relatar um problema',
  counting: 'Contagem anônima',
  countingNote: 'Conta os jogos jogados e os erros, para ajudar a melhorar o aplicativo. Nunca envia seu nome, suas pontuações nem suas fotos.',
  aboutMadeFor: 'As cartas, as imagens, os sons e as palavras foram todos feitos para este aplicativo.',
  licences: 'Licenças',
  licencesNote: 'Para funcionar sem internet, ele usa o Workbox e o vite-plugin-pwa, ambos sob a licença MIT:',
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
    ...bookGames('pt-BR'),
  },
  ranks: ['Ás', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Valete', 'Dama', 'Rei'],
  suitNames: { S: 'espadas', H: 'copas', D: 'ouros', C: 'paus' },
  cardName: (rank, suit) => `${rank} de ${suit}`,
};

const IT: Strings = {
  appTitle: 'Giochi della Fattoria',
  undo: 'Annulla',
  newGame: 'Nuova partita',
  settings: 'Impostazioni',
  chooseGame: 'Scegli un gioco',
  groups: { recent: 'Recenti', cards: 'Carte', tiles: 'Tessere', puzzles: 'Rompicapi', board: 'Da tavolo' },
  inProgress: 'In corso',
  play: 'Gioca',
  continueGame: 'Continua',
  allGames: 'Tutti i giochi',
  level: 'Livello',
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
  sounds: 'Suoni',
  soundOn: 'Sì',
  soundOff: 'No',
  version: 'Versione',
  everyGame: 'Per tutti i giochi',
  languageNote: 'Questo cerca parole mantiene le sue parole finché non inizi una nuova partita.',
  share: 'Condividi',
  shareTitle: 'Gioca su un altro telefono o tablet',
  shareOpen: 'Apri la fotocamera dell’altro telefono o tablet.',
  shareScan: 'Inquadra questo quadrato, poi tocca il link che appare.',
  shareKeep: 'Per tenerla come app, apri il menu del browser e tocca Aggiungi a schermata Home.',
  shareSend: 'Invia il link',
  shareCode: 'Codice QR con l’indirizzo dell’app',
  about: 'Info',
  aboutMade: 'Quest’app è stata fatta per una giocatrice speciale. Non ha pubblicità e non c’è niente da comprare.',
  aboutPrivate: 'Niente esce da questo tablet: le tue partite, i punteggi e la foto restano qui, e funziona senza internet.',
  aboutCounting: 'Le tue partite, i punteggi e le foto restano su questo dispositivo. Per aiutare a migliorare l’app, vengono contati quante volte viene aperta, quali giochi vengono iniziati e come finiscono, e gli errori. Il conteggio è fatto da GoatCounter, che registra anche il tipo di dispositivo e il paese. Niente nomi, niente cookie e niente pubblicità. Puoi disattivarlo in Impostazioni.',
  reportProblem: 'Segnala un problema',
  counting: 'Conteggio anonimo',
  countingNote: 'Conta le partite giocate e gli errori, per aiutare a migliorare l’app. Non invia mai il tuo nome, i punteggi o le foto.',
  aboutMadeFor: 'Le carte, le immagini, i suoni e le parole sono stati fatti tutti per quest’app.',
  licences: 'Licenze',
  licencesNote: 'Per funzionare senza internet usa Workbox e vite-plugin-pwa, entrambi con licenza MIT:',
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
    ...bookGames('it'),
  },
  ranks: ['Asso', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Fante', 'Donna', 'Re'],
  suitNames: { S: 'picche', H: 'cuori', D: 'quadri', C: 'fiori' },
  cardName: (rank, suit) => `${rank} di ${suit}`,
};

const RO: Strings = {
  appTitle: 'Jocuri de la fermă',
  undo: 'Anulează',
  newGame: 'Joc nou',
  settings: 'Setări',
  chooseGame: 'Alege un joc',
  groups: { recent: 'Recente', cards: 'Cărți', tiles: 'Piese', puzzles: 'Logică', board: 'De masă' },
  inProgress: 'În desfășurare',
  play: 'Joacă',
  continueGame: 'Continuă',
  allGames: 'Toate jocurile',
  level: 'Nivel',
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
  sounds: 'Sunete',
  soundOn: 'Pornite',
  soundOff: 'Oprite',
  version: 'Versiunea',
  everyGame: 'Pentru toate jocurile',
  languageNote: 'Acest joc își păstrează cuvintele până când începi un joc nou.',
  share: 'Distribuie',
  shareTitle: 'Joacă pe alt telefon sau pe altă tabletă',
  shareOpen: 'Deschide camera pe celălalt telefon sau pe cealaltă tabletă.',
  shareScan: 'Îndreapt-o spre acest pătrat, apoi atinge linkul care apare.',
  shareKeep: 'Ca s-o păstrezi ca aplicație, deschide meniul browserului și atinge Adaugă pe ecranul de pornire.',
  shareSend: 'Trimite linkul',
  shareCode: 'Cod QR cu adresa aplicației',
  about: 'Despre',
  aboutMade: 'Această aplicație a fost făcută pentru o jucătoare specială. Nu are reclame și nimic de cumpărat.',
  aboutPrivate: 'Nimic nu pleacă de pe această tabletă: jocurile, scorurile și fotografia ta rămân aici, iar aplicația merge fără internet.',
  aboutCounting: 'Jocurile, scorurile și fotografiile tale rămân pe acest dispozitiv. Ca să putem îmbunătăți aplicația, ea numără de câte ori este deschisă, ce jocuri sunt începute și cum se termină, și erorile. Numărarea este făcută de GoatCounter, care reține și tipul de dispozitiv și țara. Fără nume, fără cookie-uri și fără reclame. O poți opri din Setări.',
  reportProblem: 'Raportează o problemă',
  counting: 'Numărare anonimă',
  countingNote: 'Numără jocurile jucate și erorile, ca să putem îmbunătăți aplicația. Nu trimite niciodată numele, scorurile sau fotografiile tale.',
  aboutMadeFor: 'Cărțile, imaginile, sunetele și cuvintele au fost făcute toate pentru această aplicație.',
  licences: 'Licențe',
  licencesNote: 'Ca să meargă fără internet, folosește Workbox și vite-plugin-pwa, amândouă sub licența MIT:',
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
    ...bookGames('ro'),
  },
  ranks: ['As', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Valet', 'Damă', 'Rege'],
  suitNames: { S: 'pică', H: 'cupă', D: 'caro', C: 'treflă' },
  cardName: (rank, suit) => `${rank} de ${suit}`,
};

const FR: Strings = {
  appTitle: 'Jeux de la ferme',
  undo: 'Annuler',
  newGame: 'Nouvelle partie',
  settings: 'Réglages',
  chooseGame: 'Choisissez un jeu',
  groups: { recent: 'Récents', cards: 'Cartes', tiles: 'Tuiles', puzzles: 'Casse-tête', board: 'Plateau' },
  inProgress: 'En cours',
  play: 'Jouer',
  continueGame: 'Continuer',
  allGames: 'Tous les jeux',
  level: 'Niveau',
  cardTable: 'Table de jeu',
  newTitle: 'Commencer une nouvelle partie ?',
  newBody: 'Les cartes de la table seront rangées et de nouvelles cartes seront distribuées.',
  startNew: 'Commencer une nouvelle partie',
  keepPlaying: 'Continuer à jouer',
  backTitle: 'Dos des cartes',
  backs: { barn: 'Grange rouge', tractor: 'Tracteur', sheep: 'Mouton', cow: 'Vache pie noire', hen: 'Poule', gingham: 'Vichy', photo: 'Votre photo' },
  choosePhoto: 'Choisir une photo…',
  chooseOtherPhoto: 'Choisir une autre photo…',
  photoError: 'Désolé, cette photo n’a pas pu être utilisée. Essayez-en une autre.',
  turn1: 'Retourner 1 carte',
  turn3: 'Retourner 3 cartes',
  suits1: '1 couleur',
  suits2: '2 couleurs',
  suits4: '4 couleurs',
  columns8: '8 colonnes',
  columns10: '10 colonnes',
  emptyColumns: 'Colonnes vides',
  kingsOnly: 'Rois seulement',
  anyCard: 'N’importe quelle carte',
  nextGameNote: 'S’applique à partir de la prochaine partie.',
  language: 'Langue',
  sounds: 'Sons',
  soundOn: 'Activés',
  soundOff: 'Désactivés',
  version: 'Version',
  everyGame: 'Pour tous les jeux',
  languageNote: 'Cette grille garde ses mots jusqu’à votre prochaine partie.',
  share: 'Partager',
  shareTitle: 'Jouer sur un autre téléphone ou une autre tablette',
  shareOpen: 'Ouvrez l’appareil photo de l’autre téléphone ou tablette.',
  shareScan: 'Visez ce carré, puis touchez le lien qui apparaît.',
  shareKeep: 'Pour la garder comme une application, ouvrez le menu du navigateur et touchez Ajouter à l’écran d’accueil.',
  shareSend: 'Envoyer le lien',
  shareCode: 'Code QR avec l’adresse de l’application',
  about: 'À propos',
  aboutMade: 'Cette application a été faite pour une joueuse bien spéciale. Pas de publicité, rien à acheter.',
  aboutPrivate: 'Rien ne quitte cette tablette : vos parties, vos scores et votre photo restent ici, et elle marche sans internet.',
  aboutCounting: 'Vos parties, vos scores et vos photos restent sur cet appareil. Pour aider à améliorer l’application, elle compte le nombre d’ouvertures, les jeux commencés et la façon dont ils se terminent, et les erreurs. Le comptage est fait par GoatCounter, qui note aussi le type d’appareil et le pays. Pas de noms, pas de cookies, pas de publicité. Vous pouvez le désactiver dans Réglages.',
  reportProblem: 'Signaler un problème',
  counting: 'Comptage anonyme',
  countingNote: 'Compte les parties jouées et les erreurs, pour aider à améliorer l’application. N’envoie jamais votre nom, vos scores ni vos photos.',
  aboutMadeFor: 'Les cartes, les images, les sons et les mots ont tous été faits pour cette application.',
  licences: 'Licences',
  licencesNote: 'Pour marcher sans internet, elle utilise Workbox et vite-plugin-pwa, tous deux sous licence MIT :',
  done: 'Terminé',
  wellDone: 'Bravo !',
  tapForNew: 'Touchez n’importe où pour une nouvelle partie',
  faceDown: 'Carte face cachée',
  rules: 'Règles',
  howToPlay: (game) => `Comment jouer à ${game}`,
  noPairs: 'Il n’y a plus de paires.',
  shuffle: 'Mélanger',
  dig: 'Creuser',
  flag: 'Drapeau',
  molesLeft: (count) => {
    if (count > 1) {
      return `Il reste ${count} taupes`;
    }
    // French uses the singular for 0 and 1.
    return `Il reste ${count} taupe`;
  },
  moleFound: 'Vous avez déterré une taupe !',
  minesEasy: 'Facile',
  minesMedium: 'Moyen',
  minesHard: 'Difficile',
  field: 'Terrain',
  tiles: [
    'Pomme', 'Poire', 'Carotte', 'Maïs', 'Citrouille', 'Tournesol', 'Œufs', 'Poussin', 'Vache',
    'Cochon', 'Mouton', 'Raisin', 'Arbre', 'Tracteur', 'Bidon de lait', 'Blé', 'Arrosoir', 'Grange',
  ],
  games: {
    klondike: { name: 'Klondike', about: 'Le grand classique. Empilez en alternant rouge et noir.' },
    spider: { name: 'Araignée', about: 'Formez des suites du Roi jusqu’à l’As.' },
    freecell: { name: 'FreeCell', about: 'Toutes les cartes sont visibles, avec quatre cases libres.' },
    pyramid: { name: 'Pyramide', about: 'Associez deux cartes dont le total fait 13. Les Rois partent seuls.' },
    tripeaks: { name: 'TriPeaks', about: 'Dégagez les sommets avec des cartes juste au-dessus ou en dessous.' },
    golf: { name: 'Golf', about: 'Dégagez les colonnes avec des cartes juste au-dessus ou en dessous.' },
    yukon: { name: 'Yukon', about: 'Comme le Klondike, mais toute carte visible peut être déplacée.' },
    mahjong: { name: 'Mahjong', about: 'Associez deux tuiles libres qui ont la même image.' },
    mines: { name: 'Chasse aux taupes', about: 'Creusez le terrain. Les chiffres indiquent combien de taupes sont voisines.' },
    ...bookGames('fr'),
  },
  ranks: ['As', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Valet', 'Dame', 'Roi'],
  suitNames: { S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' },
  cardName: (rank, suit) => `${rank} de ${suit}`,
};

export const STRINGS: Record<Language, Strings> = { en: EN, 'pt-BR': PT_BR, it: IT, ro: RO, fr: FR };

let current: Language = 'en';

/** The words for the language in use. */
export function t(): Strings {
  return STRINGS[current];
}

/** The current language's entry in a game's own word list (src/ui/words/<game>.ts). */
export function wordsOf<W>(book: Readonly<Record<Language, W>>): W {
  return book[current];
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
    if (lower.startsWith('fr')) {
      return 'fr';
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
