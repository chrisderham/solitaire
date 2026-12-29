// Hay Bales's words in every language. The buttons' names in `rules` match the labels on the buttons.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface BalesWords extends GameWords {
  score: string;
  rows: string;
  best: string;
  /** Above the shape that comes next. */
  next: string;
  left: string;
  turn: string;
  right: string;
  down: string;
  pause: string;
  /** The button that starts or carries on the game. */
  play: string;
  /** Over the loft before the game starts or carries on. */
  start: string;
  paused: string;
  /** Over the loft when it has filled up. */
  over: string;
  newBest: string;
  playAgain: string;
  /** The loft's name for screen readers. */
  loft: string;
}

export const BALES_WORDS: Record<Language, BalesWords> = {
  en: {
    name: 'Hay Bales',
    about: 'Stack the falling hay bales in the loft. A full row is carted away.',
    rules: [
      'Shapes made of two, three or five hay bales drop into the loft one at a time.',
      'Tap Left or Right to move the falling shape, and Turn to turn it. Hold Down to make it fall faster.',
      'When a row is full from wall to wall, it is carted away and everything above it drops down.',
      'Clearing more rows at once scores more. Every 10 rows, the bales fall a little faster.',
      'If the loft fills up to the top, the game is over. Try to beat your best score.',
      'Tap Pause for a rest. The game also stops when you leave it.',
      'Choose Easy, Medium or Hard in Settings for slower or faster bales.',
    ],
    levels: { easy: 'Easy: slow', medium: 'Medium', hard: 'Hard: fast' },
    score: 'Score',
    rows: 'Rows',
    best: 'Best',
    next: 'Next',
    left: 'Left',
    turn: 'Turn',
    right: 'Right',
    down: 'Down',
    pause: 'Pause',
    play: 'Play',
    start: 'Ready when you are',
    paused: 'Paused',
    over: 'The loft is full!',
    newBest: 'A new best score!',
    playAgain: 'Play again',
    loft: 'Hay loft',
  },
  'pt-BR': {
    name: 'Fardos de Feno',
    about: 'Empilhe no palheiro os fardos de feno que caem. Uma fileira cheia é levada embora.',
    rules: [
      'Formas feitas de dois, três ou cinco fardos de feno caem no palheiro, uma de cada vez.',
      'Toque em Esquerda ou Direita para mover a forma que cai, e em Girar para virá-la. Segure Descer para ela cair mais depressa.',
      'Quando uma fileira fica cheia de parede a parede, ela é levada embora e tudo o que está acima desce.',
      'Limpar mais fileiras de uma vez vale mais pontos. A cada 10 fileiras, os fardos caem um pouco mais rápido.',
      'Se o palheiro encher até o topo, o jogo acaba. Tente bater o seu recorde.',
      'Toque em Pausa para descansar. O jogo também para quando você sai dele.',
      'Escolha Fácil, Médio ou Difícil em Configurações para fardos mais lentos ou mais rápidos.',
    ],
    levels: { easy: 'Fácil: devagar', medium: 'Médio', hard: 'Difícil: rápido' },
    score: 'Pontos',
    rows: 'Fileiras',
    best: 'Recorde',
    next: 'Próxima',
    left: 'Esquerda',
    turn: 'Girar',
    right: 'Direita',
    down: 'Descer',
    pause: 'Pausa',
    play: 'Jogar',
    start: 'Pronto quando você quiser',
    paused: 'Em pausa',
    over: 'O palheiro encheu!',
    newBest: 'Um novo recorde!',
    playAgain: 'Jogar de novo',
    loft: 'Palheiro',
  },
  it: {
    name: 'Balle di Fieno',
    about: 'Impila nel fienile le balle di fieno che cadono. Una fila piena viene portata via.',
    rules: [
      'Forme fatte di due, tre o cinque balle di fieno cadono nel fienile, una alla volta.',
      'Tocca Sinistra o Destra per spostare la forma che cade, e Gira per girarla. Tieni premuto Giù per farla cadere più in fretta.',
      'Quando una fila è piena da una parete all’altra, viene portata via e tutto quello che sta sopra scende.',
      'Liberare più file insieme vale più punti. Ogni 10 file, le balle cadono un po’ più in fretta.',
      'Se il fienile si riempie fino in cima, la partita finisce. Prova a battere il tuo record.',
      'Tocca Pausa per riposarti. Il gioco si ferma anche quando lo lasci.',
      'Scegli Facile, Medio o Difficile in Impostazioni per balle più lente o più veloci.',
    ],
    levels: { easy: 'Facile: lento', medium: 'Medio', hard: 'Difficile: veloce' },
    score: 'Punti',
    rows: 'File',
    best: 'Record',
    next: 'Prossima',
    left: 'Sinistra',
    turn: 'Gira',
    right: 'Destra',
    down: 'Giù',
    pause: 'Pausa',
    play: 'Gioca',
    start: 'Pronti quando vuoi',
    paused: 'In pausa',
    over: 'Il fienile è pieno!',
    newBest: 'Un nuovo record!',
    playAgain: 'Gioca ancora',
    loft: 'Fienile',
  },
  ro: {
    name: 'Baloți de Fân',
    about: 'Așază în pod baloții de fân care cad. Un rând plin este dus cu căruța.',
    rules: [
      'Forme din câte doi, trei sau cinci baloți de fân cad în pod, una câte una.',
      'Atinge Stânga sau Dreapta ca să muți forma care cade, și Întoarce ca s-o rotești. Ține apăsat Jos ca să cadă mai repede.',
      'Când un rând e plin de la un perete la altul, este dus cu căruța și tot ce e deasupra coboară.',
      'Mai multe rânduri odată aduc mai multe puncte. La fiecare 10 rânduri, baloții cad puțin mai repede.',
      'Dacă podul se umple până sus, jocul se termină. Încearcă să-ți bați recordul.',
      'Atinge Pauză ca să te odihnești. Jocul se oprește și când îl părăsești.',
      'Alege Ușor, Mediu sau Greu în Setări pentru baloți mai lenți sau mai rapizi.',
    ],
    levels: { easy: 'Ușor: încet', medium: 'Mediu', hard: 'Greu: repede' },
    score: 'Puncte',
    rows: 'Rânduri',
    best: 'Record',
    next: 'Urmează',
    left: 'Stânga',
    turn: 'Întoarce',
    right: 'Dreapta',
    down: 'Jos',
    pause: 'Pauză',
    play: 'Joacă',
    start: 'Gata când vrei tu',
    paused: 'Pauză',
    over: 'Podul e plin!',
    newBest: 'Un record nou!',
    playAgain: 'Joacă din nou',
    loft: 'Podul cu fân',
  },
  fr: {
    name: 'Bottes de Foin',
    about: 'Empilez dans le grenier les bottes de foin qui tombent. Une rangée pleine est emportée.',
    rules: [
      'Des formes de deux, trois ou cinq bottes de foin tombent dans le grenier, une à la fois.',
      'Touchez Gauche ou Droite pour déplacer la forme qui tombe, et Tourner pour la faire pivoter. Maintenez Bas pour la faire tomber plus vite.',
      'Quand une rangée est pleine d’un mur à l’autre, elle est emportée et tout ce qui est au-dessus descend.',
      'Plusieurs rangées d’un coup rapportent plus de points. Toutes les 10 rangées, les bottes tombent un peu plus vite.',
      'Si le grenier se remplit jusqu’en haut, la partie est finie. Essayez de battre votre record.',
      'Touchez Pause pour faire une pause. Le jeu s’arrête aussi quand vous le quittez.',
      'Choisissez Facile, Moyen ou Difficile dans Réglages pour des bottes plus lentes ou plus rapides.',
    ],
    levels: { easy: 'Facile : lent', medium: 'Moyen', hard: 'Difficile : rapide' },
    score: 'Points',
    rows: 'Rangées',
    best: 'Record',
    next: 'Suivante',
    left: 'Gauche',
    turn: 'Tourner',
    right: 'Droite',
    down: 'Bas',
    pause: 'Pause',
    play: 'Jouer',
    start: 'Prêt quand vous voulez',
    paused: 'En pause',
    over: 'Le grenier est plein !',
    newBest: 'Un nouveau record !',
    playAgain: 'Rejouer',
    loft: 'Grenier à foin',
  },
};
