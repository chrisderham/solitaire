// Corn Maze's words in every language. The buttons' names in `rules` match the labels on the buttons.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface CornWords extends GameWords {
  /** "Score: 340" in the score line. */
  score: string;
  best: string;
  up: string;
  down: string;
  left: string;
  right: string;
  pause: string;
  /** The button that starts the game or carries on after a pause. */
  play: string;
  /** The button that carries on after a fox has caught the hen. */
  carryOn: string;
  /** Over the maze before the game starts. */
  start: string;
  paused: string;
  /** Over the maze when a fox has caught the hen and there are hens left. */
  caught: string;
  /** Under it: how many hens are left, e.g. "2 hens left". */
  hensLeft: (n: number) => string;
  /** Over the maze when the foxes have caught the last hen. */
  over: string;
  newBest: string;
  playAgain: string;
  /** A note on the maze when the hen pecks a chilli and turns red-hot. */
  hot: string;
  /** The hens left, for screen readers, e.g. "Hens left: 2". */
  hens: (n: number) => string;
  /** The maze's name for screen readers. */
  field: string;
}

export const CORN_WORDS: Record<Language, CornWords> = {
  en: {
    name: 'Corn Maze',
    about: 'Help the hen peck up all the corn without being caught by the foxes.',
    rules: [
      'Peck up all the corn in the maze to win.',
      'The hen keeps walking. Tap Up, Down, Left or Right to turn, or swipe on the maze. On a computer, use the arrow keys.',
      'You can turn early: the hen turns at the next gap in the hedge.',
      'Keep away from the foxes. If one catches the hen you lose a hen, and you have three. Tap Carry on to go on.',
      'Peck a chilli and the hen goes red-hot. For a while the foxes run away, and any fox she meets is chased back to its den.',
      'Corn is 10 points, a chilli 50 and a fox chased home 100. Your best score is kept for each level.',
      'Tap Play to start and Pause for a rest. The game also stops when you leave it.',
    ],
    levels: { easy: 'Easy: 2 slow foxes', medium: 'Medium: 3 foxes', hard: 'Hard: 4 quick foxes' },
    score: 'Score',
    best: 'Best',
    up: 'Up',
    down: 'Down',
    left: 'Left',
    right: 'Right',
    pause: 'Pause',
    play: 'Play',
    carryOn: 'Carry on',
    start: 'Ready when you are',
    paused: 'Paused',
    caught: 'A fox caught the hen!',
    hensLeft: (n) => {
      if (n === 1) {
        return '1 hen left';
      }
      return `${n} hens left`;
    },
    over: 'The foxes caught every hen',
    newBest: 'A new best!',
    playAgain: 'Play again',
    hot: 'Red-hot! The foxes run for it',
    hens: (n) => `Hens left: ${n}`,
    field: 'Corn maze',
  },
  'pt-BR': {
    name: 'Labirinto de Milho',
    about: 'Ajude a galinha a bicar todo o milho sem ser pega pelas raposas.',
    rules: [
      'Bique todo o milho do labirinto para vencer.',
      'A galinha não para de andar. Toque em Cima, Baixo, Esquerda ou Direita para virar, ou deslize o dedo no labirinto. No computador, use as setas.',
      'Você pode virar antes: a galinha vira na próxima abertura da cerca viva.',
      'Fique longe das raposas. Se uma pegar a galinha, você perde uma galinha, e você tem três. Toque em Continuar para seguir.',
      'Bique uma pimenta e a galinha fica vermelha e brava. Por um tempo as raposas fogem, e a raposa que ela encontrar é mandada de volta para a toca.',
      'O milho vale 10 pontos, uma pimenta 50 e uma raposa mandada para a toca 100. Seu recorde fica guardado para cada nível.',
      'Toque em Jogar para começar e em Pausa para descansar. O jogo também para quando você sai dele.',
    ],
    levels: { easy: 'Fácil: 2 raposas lentas', medium: 'Médio: 3 raposas', hard: 'Difícil: 4 raposas rápidas' },
    score: 'Pontos',
    best: 'Recorde',
    up: 'Cima',
    down: 'Baixo',
    left: 'Esquerda',
    right: 'Direita',
    pause: 'Pausa',
    play: 'Jogar',
    carryOn: 'Continuar',
    start: 'Pronto quando você quiser',
    paused: 'Em pausa',
    caught: 'Uma raposa pegou a galinha!',
    hensLeft: (n) => {
      if (n === 1) {
        return 'Resta 1 galinha';
      }
      return `Restam ${n} galinhas`;
    },
    over: 'As raposas pegaram todas as galinhas',
    newBest: 'Um novo recorde!',
    playAgain: 'Jogar de novo',
    hot: 'Pegando fogo! As raposas fogem',
    hens: (n) => `Galinhas restantes: ${n}`,
    field: 'Labirinto de milho',
  },
  it: {
    name: 'Labirinto di Mais',
    about: 'Aiuta la gallina a beccare tutto il mais senza farsi prendere dalle volpi.',
    rules: [
      'Becca tutto il mais del labirinto per vincere.',
      'La gallina cammina sempre. Tocca Su, Giù, Sinistra o Destra per girare, oppure scorri il dito sul labirinto. Sul computer, usa le frecce.',
      'Puoi girare in anticipo: la gallina gira al prossimo varco nella siepe.',
      'Stai lontano dalle volpi. Se una prende la gallina perdi una gallina, e ne hai tre. Tocca Continua per andare avanti.',
      "Becca un peperoncino e la gallina diventa rossa e feroce. Per un po' le volpi scappano, e ogni volpe che incontra viene cacciata nella tana.",
      'Il mais vale 10 punti, un peperoncino 50 e una volpe cacciata nella tana 100. Il tuo record resta salvato per ogni livello.',
      'Tocca Gioca per iniziare e Pausa per riposare. Il gioco si ferma anche quando lo lasci.',
    ],
    levels: { easy: 'Facile: 2 volpi lente', medium: 'Medio: 3 volpi', hard: 'Difficile: 4 volpi veloci' },
    score: 'Punti',
    best: 'Record',
    up: 'Su',
    down: 'Giù',
    left: 'Sinistra',
    right: 'Destra',
    pause: 'Pausa',
    play: 'Gioca',
    carryOn: 'Continua',
    start: 'Pronti quando vuoi',
    paused: 'In pausa',
    caught: 'Una volpe ha preso la gallina!',
    hensLeft: (n) => {
      if (n === 1) {
        return 'Resta 1 gallina';
      }
      return `Restano ${n} galline`;
    },
    over: 'Le volpi hanno preso tutte le galline',
    newBest: 'Un nuovo record!',
    playAgain: 'Gioca ancora',
    hot: 'Che piccante! Le volpi scappano',
    hens: (n) => `Galline rimaste: ${n}`,
    field: 'Labirinto di mais',
  },
  ro: {
    name: 'Labirintul de Porumb',
    about: 'Ajută găina să ciugulească tot porumbul fără să fie prinsă de vulpi.',
    rules: [
      'Ciugulește tot porumbul din labirint ca să câștigi.',
      'Găina merge mereu. Atinge Sus, Jos, Stânga sau Dreapta ca să întorci, sau glisează pe labirint. Pe calculator, folosește săgețile.',
      'Poți întoarce din timp: găina cotește la următoarea deschidere din gardul viu.',
      'Ferește-te de vulpi. Dacă una prinde găina pierzi o găină, iar tu ai trei. Atinge Continuă ca să mergi mai departe.',
      'Ciugulește un ardei iute și găina se înroșește de furie. O vreme vulpile fug, iar orice vulpe pe care o întâlnește e alungată în vizuină.',
      'Porumbul face 10 puncte, un ardei iute 50, iar o vulpe alungată în vizuină 100. Recordul tău se păstrează pentru fiecare nivel.',
      'Atinge Joacă ca să începi și Pauză ca să te odihnești. Jocul se oprește și când îl părăsești.',
    ],
    levels: { easy: 'Ușor: 2 vulpi încete', medium: 'Mediu: 3 vulpi', hard: 'Greu: 4 vulpi iuți' },
    score: 'Puncte',
    best: 'Record',
    up: 'Sus',
    down: 'Jos',
    left: 'Stânga',
    right: 'Dreapta',
    pause: 'Pauză',
    play: 'Joacă',
    carryOn: 'Continuă',
    start: 'Gata când vrei tu',
    paused: 'Pauză',
    caught: 'O vulpe a prins găina!',
    hensLeft: (n) => {
      if (n === 1) {
        return 'A mai rămas 1 găină';
      }
      return `Au mai rămas ${n} găini`;
    },
    over: 'Vulpile au prins toate găinile',
    newBest: 'Un record nou!',
    playAgain: 'Joacă din nou',
    hot: 'Ce iute! Vulpile fug',
    hens: (n) => `Găini rămase: ${n}`,
    field: 'Labirint de porumb',
  },
  fr: {
    name: 'Labyrinthe de Maïs',
    about: 'Aidez la poule à picorer tout le maïs sans se faire attraper par les renards.',
    rules: [
      'Picorez tout le maïs du labyrinthe pour gagner.',
      'La poule avance toujours. Touchez Haut, Bas, Gauche ou Droite pour tourner, ou glissez le doigt sur le labyrinthe. Sur un ordinateur, utilisez les flèches.',
      "Vous pouvez tourner à l'avance : la poule tourne au prochain passage dans la haie.",
      "Évitez les renards. Si l'un d'eux attrape la poule, vous perdez une poule, et vous en avez trois. Touchez Continuer pour reprendre.",
      "Picorez un piment et la poule devient rouge de colère. Pendant un moment, les renards s'enfuient, et chaque renard qu'elle croise est chassé jusqu'à son terrier.",
      "Le maïs vaut 10 points, un piment 50 et un renard chassé jusqu'au terrier 100. Votre record est gardé pour chaque niveau.",
      "Touchez Jouer pour commencer et Pause pour souffler. Le jeu s'arrête aussi quand vous le quittez.",
    ],
    levels: { easy: 'Facile : 2 renards lents', medium: 'Moyen : 3 renards', hard: 'Difficile : 4 renards rapides' },
    score: 'Points',
    best: 'Record',
    up: 'Haut',
    down: 'Bas',
    left: 'Gauche',
    right: 'Droite',
    pause: 'Pause',
    play: 'Jouer',
    carryOn: 'Continuer',
    start: 'Prêt quand vous voulez',
    paused: 'En pause',
    caught: 'Un renard a attrapé la poule !',
    hensLeft: (n) => {
      if (n === 1) {
        return 'Il reste 1 poule';
      }
      return `Il reste ${n} poules`;
    },
    over: 'Les renards ont attrapé toutes les poules',
    newBest: 'Un nouveau record !',
    playAgain: 'Rejouer',
    hot: "Ça pique ! Les renards s'enfuient",
    hens: (n) => `Poules restantes : ${n}`,
    field: 'Labyrinthe de maïs',
  },
};
