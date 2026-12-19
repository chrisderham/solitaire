// Sheepdog's words in every language. The buttons' names in `rules` match the labels on the buttons.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface SheepdogWords extends GameWords {
  /** "Sheep: 7" in the score line. */
  sheep: string;
  best: string;
  up: string;
  down: string;
  left: string;
  right: string;
  pause: string;
  /** The button that starts or carries on the game. */
  play: string;
  /** Over the field before the game starts. */
  start: string;
  paused: string;
  /** Over the field when the dog has run into its own line. */
  over: string;
  /** Over the field when the dog has run into the fence (Medium and Hard). */
  fence: string;
  newBest: string;
  playAgain: string;
  /** The field's name for screen readers. */
  field: string;
}

export const SHEEPDOG_WORDS: Record<Language, SheepdogWords> = {
  en: {
    name: 'Sheepdog',
    about: 'Steer the sheepdog to gather the sheep into a long line.',
    rules: [
      'The sheepdog keeps running. Gather the loose sheep to make a long line behind it.',
      'Tap Up, Down, Left or Right to steer, or swipe on the field. On a computer, use the arrow keys.',
      'Each sheep the dog reaches joins the line, and a new one appears in the field.',
      "Don't run into the line of sheep, or into the fence. That ends the game.",
      'On Easy there is no fence: go off one side and you come back on the other.',
      'Tap Play to start and Pause for a rest. The game also stops when you leave it.',
      'Your best number of sheep is kept for each level. Try to beat it.',
    ],
    levels: { easy: 'Easy: slow, no fence', medium: 'Medium', hard: 'Hard: fast' },
    sheep: 'Sheep',
    best: 'Best',
    up: 'Up',
    down: 'Down',
    left: 'Left',
    right: 'Right',
    pause: 'Pause',
    play: 'Play',
    start: 'Ready when you are',
    paused: 'Paused',
    over: 'The line got tangled!',
    fence: 'The dog ran into the fence!',
    newBest: 'A new best!',
    playAgain: 'Play again',
    field: 'Sheep field',
  },
  'pt-BR': {
    name: 'Cão Pastor',
    about: 'Guie o cão pastor para juntar as ovelhas numa fila comprida.',
    rules: [
      'O cão pastor não para de correr. Junte as ovelhas soltas para formar uma fila comprida atrás dele.',
      'Toque em Cima, Baixo, Esquerda ou Direita para guiar, ou deslize o dedo no campo. No computador, use as setas.',
      'Cada ovelha que o cão alcança entra na fila, e uma nova aparece no campo.',
      'Não bata na fila de ovelhas nem na cerca. Isso termina o jogo.',
      'No Fácil não há cerca: saindo por um lado, você volta pelo outro.',
      'Toque em Jogar para começar e em Pausa para descansar. O jogo também para quando você sai dele.',
      'Seu recorde de ovelhas fica guardado para cada nível. Tente superá-lo.',
    ],
    levels: { easy: 'Fácil: devagar, sem cerca', medium: 'Médio', hard: 'Difícil: rápido' },
    sheep: 'Ovelhas',
    best: 'Recorde',
    up: 'Cima',
    down: 'Baixo',
    left: 'Esquerda',
    right: 'Direita',
    pause: 'Pausa',
    play: 'Jogar',
    start: 'Pronto quando você quiser',
    paused: 'Em pausa',
    over: 'A fila se embaraçou!',
    fence: 'O cão bateu na cerca!',
    newBest: 'Um novo recorde!',
    playAgain: 'Jogar de novo',
    field: 'Campo das ovelhas',
  },
  it: {
    name: 'Cane Pastore',
    about: 'Guida il cane pastore a radunare le pecore in una lunga fila.',
    rules: [
      'Il cane pastore continua a correre. Raduna le pecore sciolte per fare una lunga fila dietro di lui.',
      'Tocca Su, Giù, Sinistra o Destra per guidarlo, oppure scorri il dito sul prato. Sul computer usa le frecce.',
      'Ogni pecora che il cane raggiunge si unisce alla fila, e ne compare una nuova nel prato.',
      'Non andare contro la fila di pecore né contro lo steccato. Il gioco finisce.',
      'In Facile non c’è lo steccato: se esci da un lato, rientri dall’altro.',
      'Tocca Gioca per iniziare e Pausa per riposarti. Il gioco si ferma anche quando lo lasci.',
      'Il tuo record di pecore viene conservato per ogni livello. Prova a battere il tuo record.',
    ],
    levels: { easy: 'Facile: lento, senza steccato', medium: 'Medio', hard: 'Difficile: veloce' },
    sheep: 'Pecore',
    best: 'Record',
    up: 'Su',
    down: 'Giù',
    left: 'Sinistra',
    right: 'Destra',
    pause: 'Pausa',
    play: 'Gioca',
    start: 'Pronti quando vuoi',
    paused: 'In pausa',
    over: 'La fila si è ingarbugliata!',
    fence: 'Il cane è andato contro lo steccato!',
    newBest: 'Un nuovo record!',
    playAgain: 'Gioca ancora',
    field: 'Prato delle pecore',
  },
  ro: {
    name: 'Câinele Ciobănesc',
    about: 'Condu câinele ciobănesc să adune oile într-un șir lung.',
    rules: [
      'Câinele ciobănesc aleargă mereu. Adună oile rătăcite ca să faci un șir lung în urma lui.',
      'Atinge Sus, Jos, Stânga sau Dreapta ca să-l conduci, sau trage cu degetul pe câmp. Pe calculator, folosește săgețile.',
      'Fiecare oaie la care ajunge câinele se alătură șirului, și apare una nouă în câmp.',
      'Nu intra în șirul de oi și nici în gard. Jocul se termină.',
      'La Ușor nu există gard: dacă ieși pe o parte, intri înapoi pe cealaltă.',
      'Atinge Joacă ca să începi și Pauză ca să te odihnești. Jocul se oprește și când îl părăsești.',
      'Cel mai bun număr de oi se păstrează pentru fiecare nivel. Încearcă să-l întreci.',
    ],
    levels: { easy: 'Ușor: încet, fără gard', medium: 'Mediu', hard: 'Greu: repede' },
    sheep: 'Oi',
    best: 'Record',
    up: 'Sus',
    down: 'Jos',
    left: 'Stânga',
    right: 'Dreapta',
    pause: 'Pauză',
    play: 'Joacă',
    start: 'Gata când vrei tu',
    paused: 'Pauză',
    over: 'Șirul s-a încurcat!',
    fence: 'Câinele a intrat în gard!',
    newBest: 'Un record nou!',
    playAgain: 'Joacă din nou',
    field: 'Câmpul cu oi',
  },
  fr: {
    name: 'Chien de Berger',
    about: 'Guidez le chien de berger pour rassembler les moutons en une longue file.',
    rules: [
      'Le chien de berger court sans s’arrêter. Rassemblez les moutons égarés pour former une longue file derrière lui.',
      'Touchez Haut, Bas, Gauche ou Droite pour le guider, ou faites glisser le doigt sur le pré. Sur ordinateur, utilisez les flèches.',
      'Chaque mouton que le chien atteint rejoint la file, et un nouveau apparaît dans le pré.',
      'Ne heurtez ni la file de moutons ni la clôture. La partie est alors finie.',
      'En Facile, il n’y a pas de clôture : si vous sortez d’un côté, vous revenez par l’autre.',
      'Touchez Jouer pour commencer et Pause pour faire une pause. Le jeu s’arrête aussi quand vous le quittez.',
      'Votre meilleur nombre de moutons est gardé pour chaque niveau. Essayez de le battre.',
    ],
    levels: { easy: 'Facile : lent, sans clôture', medium: 'Moyen', hard: 'Difficile : rapide' },
    sheep: 'Moutons',
    best: 'Record',
    up: 'Haut',
    down: 'Bas',
    left: 'Gauche',
    right: 'Droite',
    pause: 'Pause',
    play: 'Jouer',
    start: 'Prêt quand vous voulez',
    paused: 'En pause',
    over: 'La file s’est emmêlée !',
    fence: 'Le chien s’est heurté à la clôture !',
    newBest: 'Un nouveau record !',
    playAgain: 'Rejouer',
    field: 'Pré des moutons',
  },
};
