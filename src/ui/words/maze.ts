// Maze's words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export const MAZE_WORDS: Record<Language, GameWords> = {
  en: {
    name: 'Maze',
    about: 'Put each suit in order, Ace to Queen, by moving cards into the spaces.',
    rules: [
      'All 52 cards are laid out in six rows of nine, with the first two rows one card short. Then the Kings are taken out, leaving six empty spaces.',
      'Put each suit in order from Ace to Queen, reading along the rows like a book. The suits can come in any order, and the first Ace can be anywhere.',
      'A card can go into a space when it is one higher than the card just before the space, in the same suit, or one lower than the card just after it.',
      'Any Ace can go into a space just after a Queen.',
      'The rows join up: the end of each row leads on to the start of the next, and the bottom right leads back to the top left. So an Ace can go in the top left after a Queen in the bottom right.',
      'Find a card that fits a space, then tap it to move it there, or drag it. The spaces can end up anywhere.',
    ],
    levels: {},
  },
  'pt-BR': {
    name: 'Labirinto',
    about: 'Coloque cada naipe em ordem, do Ás à Dama, movendo as cartas para os espaços.',
    rules: [
      'As 52 cartas são dispostas em seis fileiras de nove, com uma carta a menos nas duas primeiras. Depois os Reis são retirados, deixando seis espaços vazios.',
      'Coloque cada naipe em ordem, do Ás à Dama, lendo as fileiras como um livro. Os naipes podem vir em qualquer ordem, e o primeiro Ás pode ficar em qualquer lugar.',
      'Uma carta pode ir para um espaço quando vale um a mais que a carta logo antes do espaço, do mesmo naipe, ou um a menos que a carta logo depois dele.',
      'Qualquer Ás pode ir para um espaço logo depois de uma Dama.',
      'As fileiras se encadeiam: o fim de cada fileira continua no começo da seguinte, e o canto inferior direito volta ao canto superior esquerdo. Assim, um Ás pode ir no canto superior esquerdo depois de uma Dama no canto inferior direito.',
      'Encontre uma carta que se encaixe num espaço e toque nela para levá-la até lá, ou arraste-a. Os espaços podem ficar em qualquer lugar.',
    ],
    levels: {},
  },
  it: {
    name: 'Labirinto',
    about: 'Metti ogni seme in ordine, dall’Asso alla Regina, spostando le carte negli spazi.',
    rules: [
      'Tutte le 52 carte sono disposte in sei file da nove, con una carta in meno nelle prime due file. Poi si tolgono i Re, e restano sei spazi vuoti.',
      'Metti ogni seme in ordine dall’Asso alla Regina, leggendo le file come un libro. I semi possono venire in qualsiasi ordine, e il primo Asso può stare ovunque.',
      'Una carta può andare in uno spazio quando vale uno in più della carta subito prima dello spazio, dello stesso seme, oppure uno in meno della carta subito dopo.',
      'Qualsiasi Asso può andare in uno spazio subito dopo una Regina.',
      'Le file si collegano: la fine di ogni fila continua con l’inizio della successiva, e in basso a destra si torna in alto a sinistra. Così un Asso può andare in alto a sinistra dopo una Regina in basso a destra.',
      'Trova una carta che va bene in uno spazio, poi toccala per spostarla lì, oppure trascinala. Gli spazi possono finire ovunque.',
    ],
    levels: {},
  },
  ro: {
    name: 'Labirint',
    about: 'Pune fiecare culoare în ordine, de la As la Damă, mutând cărțile în locurile goale.',
    rules: [
      'Toate cele 52 de cărți sunt așezate pe șase rânduri de câte nouă, primele două rânduri având o carte mai puțin. Apoi se scot Regii și rămân șase locuri goale.',
      'Pune fiecare culoare în ordine, de la As la Damă, citind rândurile ca pe o carte. Culorile pot veni în orice ordine, iar primul As poate fi oriunde.',
      'O carte poate merge într-un loc gol când e cu unu mai mare decât cartea de dinaintea locului, de aceeași culoare, sau cu unu mai mică decât cartea de după el.',
      'Orice As poate merge într-un loc gol chiar după o Damă.',
      'Rândurile se leagă: sfârșitul fiecărui rând continuă cu începutul celui următor, iar din dreapta jos se ajunge înapoi în stânga sus. Așa că un As poate merge în stânga sus după o Damă din dreapta jos.',
      'Găsește o carte care se potrivește într-un loc gol, apoi atinge-o ca s-o muți acolo, sau trage-o. Locurile goale pot ajunge oriunde.',
    ],
    levels: {},
  },
  fr: {
    name: 'Labyrinthe',
    about: 'Rangez chaque couleur dans l’ordre, de l’As à la Dame, en déplaçant les cartes dans les emplacements vides.',
    rules: [
      'Les 52 cartes sont disposées en six rangées de neuf, les deux premières rangées ayant une carte de moins. Puis on retire les Rois, ce qui laisse six emplacements vides.',
      'Rangez chaque couleur dans l’ordre, de l’As à la Dame, en lisant les rangées comme un livre. Les couleurs peuvent venir dans n’importe quel ordre, et le premier As peut être n’importe où.',
      'Une carte peut aller dans un emplacement vide quand elle a une valeur de plus que la carte juste avant l’emplacement, de la même couleur, ou une valeur de moins que la carte juste après.',
      'N’importe quel As peut aller dans un emplacement vide juste après une Dame.',
      'Les rangées se rejoignent : la fin de chaque rangée continue avec le début de la suivante, et le bas à droite ramène en haut à gauche. Un As peut donc aller en haut à gauche après une Dame en bas à droite.',
      'Trouvez une carte qui convient à un emplacement vide, puis touchez-la pour l’y déplacer, ou faites-la glisser. Les emplacements vides peuvent se retrouver n’importe où.',
    ],
    levels: {},
  },
};
