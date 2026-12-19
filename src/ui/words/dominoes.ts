// Dominoes's words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface DominoesWords extends GameWords {
  /** The big button that draws a tile from the boneyard. */
  drawTile: string;
  /** The status line. */
  yourTurn: string;
  mustDraw: string;
  youPassed: string;
  thinking: string;
  computerPassed: string;
  /** "The computer drew 2 tiles". */
  computerDrew: (count: number) => string;
  youWon: string;
  computerWon: string;
  /** The game is blocked: nobody can play and the boneyard is empty; the dots left in each hand. */
  blocked: (you: number, computer: number) => string;
  /** The counts under the status line. */
  boneyard: (count: number) => string;
  computerTiles: (count: number) => string;
  /** Names for screen readers. */
  board: string;
  line: string;
  yourTiles: string;
  computersTiles: string;
  /** "Tile 6 and 3". */
  tileLabel: (a: number, b: number) => string;
  /** The two places where a chosen tile can go. */
  endLeft: string;
  endRight: string;
  boneyardLabel: (count: number) => string;
}

export const DOMINOES_WORDS: Record<Language, DominoesWords> = {
  en: {
    name: 'Dominoes',
    about: 'Play all your tiles before the computer does.',
    rules: [
      'You and the computer each have seven tiles. Play all of yours first to win.',
      'Tap any tile to start the line. After that a tile must match the number at either end of the line.',
      'Tap a tile to play it. If it fits both ends, both ends glow: tap the one you want, or tap the tile again to change your mind.',
      'When nothing fits, tap Draw a tile until you get one that does. If the boneyard is empty you miss a turn.',
      'If nobody can play, the game is blocked and whoever has fewer dots left wins.',
      'Tap Undo to take back your move. After the computer’s turn, Undo takes back its whole turn too.',
    ],
    levels: { easy: 'Easy: a gentle opponent', medium: 'Medium', hard: 'Hard' },
    deadEnd: 'The computer won this time.',
    draw: 'It’s a draw.',
    drawTile: 'Draw a tile',
    yourTurn: 'Your turn',
    mustDraw: 'Nothing fits: tap Draw a tile',
    youPassed: 'You can’t go',
    thinking: 'The computer is thinking…',
    computerPassed: 'The computer can’t go',
    computerDrew: (n) => (n === 1 ? 'The computer drew 1 tile' : `The computer drew ${n} tiles`),
    youWon: 'You won!',
    computerWon: 'The computer won',
    blocked: (you, computer) => `Blocked. Dots left: you ${you}, the computer ${computer}`,
    boneyard: (n) => `Boneyard: ${n}`,
    computerTiles: (n) => (n === 1 ? 'Computer: 1 tile' : `Computer: ${n} tiles`),
    board: 'Dominoes table',
    line: 'The line of tiles',
    yourTiles: 'Your tiles',
    computersTiles: 'The computer’s tiles',
    tileLabel: (a, b) => `Tile ${a} and ${b}`,
    endLeft: 'Left end of the line',
    endRight: 'Right end of the line',
    boneyardLabel: (n) => `Boneyard, ${n} left`,
  },
  'pt-BR': {
    name: 'Dominó',
    about: 'Jogue todas as suas pedras antes do computador.',
    rules: [
      'Você e o computador têm sete pedras cada. Quem jogar todas as suas primeiro ganha.',
      'Toque em qualquer pedra para começar a fila. Depois, a pedra precisa combinar com o número de uma das pontas.',
      'Toque em uma pedra para jogá-la. Se ela servir nas duas pontas, as duas brilham: toque na que quiser, ou toque na pedra de novo para mudar de ideia.',
      'Quando nenhuma servir, toque em Comprar uma pedra até vir uma que sirva. Se o monte estiver vazio, você passa a vez.',
      'Se ninguém puder jogar, o jogo trava e ganha quem tiver menos pontos na mão.',
      'Toque em Desfazer para voltar a sua jogada. Depois da vez do computador, Desfazer volta também a vez inteira dele.',
    ],
    levels: { easy: 'Fácil: um adversário gentil', medium: 'Médio', hard: 'Difícil' },
    deadEnd: 'O computador ganhou desta vez.',
    draw: 'Deu empate.',
    drawTile: 'Comprar uma pedra',
    yourTurn: 'Sua vez',
    mustDraw: 'Nenhuma serve: toque em Comprar uma pedra',
    youPassed: 'Você não pode jogar',
    thinking: 'O computador está pensando…',
    computerPassed: 'O computador não pode jogar',
    computerDrew: (n) => (n === 1 ? 'O computador comprou 1 pedra' : `O computador comprou ${n} pedras`),
    youWon: 'Você ganhou!',
    computerWon: 'O computador ganhou',
    blocked: (you, computer) => `Travou. Pontos na mão: você ${you}, o computador ${computer}`,
    boneyard: (n) => `Monte: ${n}`,
    computerTiles: (n) => (n === 1 ? 'Computador: 1 pedra' : `Computador: ${n} pedras`),
    board: 'Mesa de Dominó',
    line: 'A fila de pedras',
    yourTiles: 'Suas pedras',
    computersTiles: 'As pedras do computador',
    tileLabel: (a, b) => `Pedra ${a} e ${b}`,
    endLeft: 'Ponta esquerda da fila',
    endRight: 'Ponta direita da fila',
    boneyardLabel: (n) => `Monte, restam ${n}`,
  },
  it: {
    name: 'Domino',
    about: 'Gioca tutte le tue tessere prima del computer.',
    rules: [
      'Tu e il computer avete sette tessere ciascuno. Vince chi gioca per primo tutte le sue.',
      'Tocca una tessera qualsiasi per iniziare la fila. Poi la tessera deve combaciare con il numero di una delle due estremità.',
      'Tocca una tessera per giocarla. Se va bene su tutte e due le estremità, si illuminano entrambe: tocca quella che vuoi, oppure tocca di nuovo la tessera per ripensarci.',
      'Quando nessuna va bene, tocca Pesca una tessera finché ne arriva una giusta. Se il mazzo è finito, salti il turno.',
      'Se nessuno può giocare, la partita è bloccata e vince chi ha meno punti in mano.',
      'Tocca Annulla per riprendere la tua mossa. Dopo il turno del computer, Annulla riprende anche tutto il suo turno.',
    ],
    levels: { easy: 'Facile: un avversario gentile', medium: 'Medio', hard: 'Difficile' },
    deadEnd: 'Questa volta ha vinto il computer.',
    draw: 'È un pareggio.',
    drawTile: 'Pesca una tessera',
    yourTurn: 'Tocca a te',
    mustDraw: 'Nessuna va bene: tocca Pesca una tessera',
    youPassed: 'Non puoi giocare',
    thinking: 'Il computer sta pensando…',
    computerPassed: 'Il computer non può giocare',
    computerDrew: (n) => (n === 1 ? 'Il computer ha pescato 1 tessera' : `Il computer ha pescato ${n} tessere`),
    youWon: 'Hai vinto!',
    computerWon: 'Ha vinto il computer',
    blocked: (you, computer) => `Bloccato. Punti in mano: tu ${you}, il computer ${computer}`,
    boneyard: (n) => `Mazzo: ${n}`,
    computerTiles: (n) => (n === 1 ? 'Computer: 1 tessera' : `Computer: ${n} tessere`),
    board: 'Tavolo del Domino',
    line: 'La fila di tessere',
    yourTiles: 'Le tue tessere',
    computersTiles: 'Le tessere del computer',
    tileLabel: (a, b) => `Tessera ${a} e ${b}`,
    endLeft: 'Estremità sinistra della fila',
    endRight: 'Estremità destra della fila',
    boneyardLabel: (n) => `Mazzo, ne restano ${n}`,
  },
  ro: {
    name: 'Domino',
    about: 'Joacă toate piesele tale înaintea calculatorului.',
    rules: [
      'Tu și calculatorul aveți câte șapte piese. Câștigă cine își joacă primul toate piesele.',
      'Atinge orice piesă ca să începi șirul. După aceea, piesa trebuie să se potrivească cu numărul de la unul dintre capete.',
      'Atinge o piesă ca să o joci. Dacă se potrivește la ambele capete, se luminează amândouă: atinge capătul dorit sau atinge piesa din nou ca să te răzgândești.',
      'Când nu se potrivește nimic, atinge Trage o piesă până vine una potrivită. Dacă nu mai sunt piese de tras, pierzi rândul.',
      'Dacă nimeni nu mai poate juca, jocul se blochează și câștigă cine are mai puține puncte în mână.',
      'Atinge Anulează ca să iei înapoi mutarea ta. După rândul calculatorului, Anulează ia înapoi și tot rândul lui.',
    ],
    levels: { easy: 'Ușor: un adversar blând', medium: 'Mediu', hard: 'Greu' },
    deadEnd: 'De data asta a câștigat calculatorul.',
    draw: 'Este egalitate.',
    drawTile: 'Trage o piesă',
    yourTurn: 'Rândul tău',
    mustDraw: 'Nu se potrivește nimic: atinge Trage o piesă',
    youPassed: 'Nu poți juca',
    thinking: 'Calculatorul se gândește…',
    computerPassed: 'Calculatorul nu poate juca',
    computerDrew: (n) => (n === 1 ? 'Calculatorul a tras o piesă' : `Calculatorul a tras ${n} piese`),
    youWon: 'Ai câștigat!',
    computerWon: 'A câștigat calculatorul',
    blocked: (you, computer) => `Blocat. Puncte rămase: tu ${you}, calculatorul ${computer}`,
    boneyard: (n) => `Piese de tras: ${n}`,
    computerTiles: (n) => (n === 1 ? 'Calculator: o piesă' : `Calculator: ${n} piese`),
    board: 'Masa de Domino',
    line: 'Șirul de piese',
    yourTiles: 'Piesele tale',
    computersTiles: 'Piesele calculatorului',
    tileLabel: (a, b) => `Piesa ${a} și ${b}`,
    endLeft: 'Capătul din stânga al șirului',
    endRight: 'Capătul din dreapta al șirului',
    boneyardLabel: (n) => `Piese de tras, au rămas ${n}`,
  },
  fr: {
    name: 'Dominos',
    about: 'Posez tous vos dominos avant l’ordinateur.',
    rules: [
      'Vous et l’ordinateur avez sept dominos chacun. Le premier à poser tous les siens gagne.',
      'Touchez un domino pour commencer la ligne. Ensuite, un domino doit correspondre au nombre d’un des deux bouts.',
      'Touchez un domino pour le jouer. S’il va aux deux bouts, les deux s’illuminent : touchez celui que vous voulez, ou touchez de nouveau le domino pour changer d’avis.',
      'Quand rien ne va, touchez Piocher un domino jusqu’à en avoir un qui va. Si la pioche est vide, vous passez votre tour.',
      'Si personne ne peut jouer, la partie est bloquée et celui qui a le moins de points en main gagne.',
      'Touchez Annuler pour reprendre votre coup. Après le tour de l’ordinateur, Annuler reprend aussi tout son tour.',
    ],
    levels: { easy: 'Facile : un adversaire doux', medium: 'Moyen', hard: 'Difficile' },
    deadEnd: 'L’ordinateur a gagné cette fois.',
    draw: 'Match nul.',
    drawTile: 'Piocher un domino',
    yourTurn: 'À vous',
    mustDraw: 'Rien ne va : touchez Piocher un domino',
    youPassed: 'Vous ne pouvez pas jouer',
    thinking: 'L’ordinateur réfléchit…',
    computerPassed: 'L’ordinateur ne peut pas jouer',
    computerDrew: (n) => (n === 1 ? 'L’ordinateur a pioché 1 domino' : `L’ordinateur a pioché ${n} dominos`),
    youWon: 'Vous avez gagné !',
    computerWon: 'L’ordinateur a gagné',
    blocked: (you, computer) => `Bloqué. Points restants : vous ${you}, l’ordinateur ${computer}`,
    boneyard: (n) => `Pioche : ${n}`,
    computerTiles: (n) => (n === 1 ? 'Ordinateur : 1 domino' : `Ordinateur : ${n} dominos`),
    board: 'Table de Dominos',
    line: 'La ligne de dominos',
    yourTiles: 'Vos dominos',
    computersTiles: 'Les dominos de l’ordinateur',
    tileLabel: (a, b) => `Domino ${a} et ${b}`,
    endLeft: 'Bout gauche de la ligne',
    endRight: 'Bout droit de la ligne',
    boneyardLabel: (n) => `Pioche, il en reste ${n}`,
  },
};
