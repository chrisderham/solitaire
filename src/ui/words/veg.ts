// Veg Patch's words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface VegWords extends GameWords {
  /** The label over the score. */
  score: string;
  /** The score against the target, e.g. "1,240 of 3,000" (both already formatted). */
  of: (score: string, target: string) => string;
  /** The moves still to make, e.g. "Moves left: 12". */
  moves: (n: number) => string;
  /** Shown for a moment when no swap was left and the patch shuffled itself. */
  shuffled: string;
  /** The patch's name for screen readers. */
  bed: string;
  /** The vegetables, in the order of their kinds, for screen readers. */
  kinds: readonly string[];
}

export const VEG_WORDS: Record<Language, VegWords> = {
  en: {
    name: 'Veg Patch',
    about: 'Swap vegetables to line up three or more. Longer lines go bang!',
    rules: [
      'Reach the target score before you run out of moves.',
      'Swap two vegetables that are side by side or one above the other: tap one and then the other, or slide one onto its neighbour.',
      'A swap must make a line of three or more of the same vegetable, across or down. The line is picked, and the vegetables above drop down.',
      'A line of four bursts the squares all round it. Five or more make an even bigger bang.',
      'New lines made by the falling vegetables count double, then triple, and so on.',
      'Not sure? Wait a moment and a swap that works gives a wiggle. If no swap is left, the patch shuffles itself.',
      'Undo takes back your last swap.',
    ],
    levels: { easy: 'Easy: 5 vegetables', medium: 'Medium: 6 vegetables', hard: 'Hard: 7 vegetables' },
    deadEnd: 'Out of moves!',
    score: 'Score',
    of: (score, target) => `${score} of ${target}`,
    moves: (n) => `Moves left: ${n}`,
    shuffled: 'No swaps left, so the patch was shuffled',
    bed: 'Vegetable patch',
    kinds: ['Tomato', 'Carrot', 'Sweetcorn', 'Cabbage', 'Aubergine', 'Cauliflower', 'Potato'],
  },
  'pt-BR': {
    name: 'Horta',
    about: 'Troque os legumes de lugar para alinhar três ou mais. Fileiras maiores explodem!',
    rules: [
      'Alcance a pontuação-alvo antes de acabarem os movimentos.',
      'Troque dois legumes vizinhos, lado a lado ou um em cima do outro: toque em um e depois no outro, ou arraste um até o vizinho.',
      'A troca precisa formar uma fileira de três ou mais legumes iguais, na horizontal ou na vertical. A fileira é colhida e os legumes de cima descem.',
      'Uma fileira de quatro faz explodir as casas em volta. Cinco ou mais fazem uma explosão ainda maior.',
      'As novas fileiras formadas pelos legumes que caem valem o dobro, depois o triplo, e assim por diante.',
      'Na dúvida? Espere um pouco e uma troca que funciona vai balançar. Se não sobrar nenhuma troca, a horta se embaralha sozinha.',
      'Desfazer volta a última troca.',
    ],
    levels: { easy: 'Fácil: 5 legumes', medium: 'Médio: 6 legumes', hard: 'Difícil: 7 legumes' },
    deadEnd: 'Acabaram os movimentos!',
    score: 'Pontos',
    of: (score, target) => `${score} de ${target}`,
    moves: (n) => `Movimentos restantes: ${n}`,
    shuffled: 'Não sobrou nenhuma troca, então a horta foi embaralhada',
    bed: 'Canteiro de legumes',
    kinds: ['Tomate', 'Cenoura', 'Milho', 'Repolho', 'Berinjela', 'Couve-flor', 'Batata'],
  },
  it: {
    name: 'Orto',
    about: 'Scambia le verdure per allinearne tre o più. Le file più lunghe esplodono!',
    rules: [
      'Raggiungi il punteggio obiettivo prima di finire le mosse.',
      'Scambia due verdure vicine, affiancate o una sopra l’altra: tocca una e poi l’altra, oppure trascinane una sulla vicina.',
      'Lo scambio deve formare una fila di tre o più verdure uguali, in orizzontale o in verticale. La fila viene raccolta e le verdure sopra scendono.',
      'Una fila di quattro fa scoppiare le caselle tutt’intorno. Cinque o più fanno uno scoppio ancora più grande.',
      'Le nuove file formate dalle verdure che cadono valgono il doppio, poi il triplo, e così via.',
      'Non sai cosa fare? Aspetta un momento e uno scambio possibile si muoverà un po’. Se non resta nessuno scambio, l’orto si rimescola da solo.',
      'Annulla riporta indietro l’ultimo scambio.',
    ],
    levels: { easy: 'Facile: 5 verdure', medium: 'Medio: 6 verdure', hard: 'Difficile: 7 verdure' },
    deadEnd: 'Mosse finite!',
    score: 'Punti',
    of: (score, target) => `${score} su ${target}`,
    moves: (n) => `Mosse rimaste: ${n}`,
    shuffled: 'Nessuno scambio possibile, quindi l’orto è stato rimescolato',
    bed: 'Orto',
    kinds: ['Pomodoro', 'Carota', 'Mais', 'Cavolo', 'Melanzana', 'Cavolfiore', 'Patata'],
  },
  ro: {
    name: 'Grădina de Legume',
    about: 'Schimbă legumele între ele ca să aliniezi trei sau mai multe. Rândurile mai lungi explodează!',
    rules: [
      'Atinge punctajul țintă înainte să rămâi fără mutări.',
      'Schimbă între ele două legume vecine, una lângă alta sau una deasupra celeilalte: atinge una și apoi pe cealaltă, sau trage una peste vecina ei.',
      'Schimbul trebuie să formeze un rând de trei sau mai multe legume la fel, pe orizontală sau pe verticală. Rândul e cules, iar legumele de deasupra coboară.',
      'Un rând de patru face să explodeze pătratele din jurul lui. Cinci sau mai multe fac o explozie și mai mare.',
      'Rândurile noi făcute de legumele care cad valorează dublu, apoi triplu și tot așa.',
      'Nu știi ce să faci? Așteaptă puțin și un schimb posibil se va mișca ușor. Dacă nu mai rămâne niciun schimb, grădina se amestecă singură.',
      'Anulează retrage ultimul schimb.',
    ],
    levels: { easy: 'Ușor: 5 legume', medium: 'Mediu: 6 legume', hard: 'Greu: 7 legume' },
    deadEnd: 'Nu mai ai mutări!',
    score: 'Puncte',
    of: (score, target) => `${score} din ${target}`,
    moves: (n) => `Mutări rămase: ${n}`,
    shuffled: 'Nu mai rămăsese niciun schimb, așa că grădina a fost amestecată',
    bed: 'Grădină de legume',
    kinds: ['Roșie', 'Morcov', 'Porumb', 'Varză', 'Vânătă', 'Conopidă', 'Cartof'],
  },
  fr: {
    name: 'Potager',
    about: 'Échangez les légumes pour en aligner trois ou plus. Les lignes plus longues explosent !',
    rules: [
      'Atteignez le score visé avant d’être à court de coups.',
      'Échangez deux légumes voisins, côte à côte ou l’un au-dessus de l’autre : touchez l’un puis l’autre, ou faites glisser l’un sur son voisin.',
      'L’échange doit former une ligne de trois légumes identiques ou plus, à l’horizontale ou à la verticale. La ligne est récoltée et les légumes du dessus descendent.',
      'Une ligne de quatre fait éclater les cases tout autour. Cinq ou plus font une explosion encore plus grosse.',
      'Les nouvelles lignes formées par les légumes qui tombent comptent double, puis triple, et ainsi de suite.',
      'Vous hésitez ? Attendez un instant : un échange possible se met à bouger. S’il ne reste aucun échange, le potager se mélange tout seul.',
      'Annuler reprend votre dernier échange.',
    ],
    levels: { easy: 'Facile : 5 légumes', medium: 'Moyen : 6 légumes', hard: 'Difficile : 7 légumes' },
    deadEnd: 'Plus de coups !',
    score: 'Points',
    of: (score, target) => `${score} sur ${target}`,
    moves: (n) => `Coups restants : ${n}`,
    shuffled: 'Plus aucun échange possible, alors le potager a été mélangé',
    bed: 'Potager',
    kinds: ['Tomate', 'Carotte', 'Maïs', 'Chou', 'Aubergine', 'Chou-fleur', 'Pomme de terre'],
  },
};
