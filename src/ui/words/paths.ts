// Tile Paths's words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface PathsWords extends GameWords {
  /** The counter under the board. */
  left: (count: number) => string;
  /** The board's name for screen readers. */
  board: string;
}

export const PATHS_WORDS: Record<Language, PathsWords> = {
  en: {
    name: 'Tile Paths',
    about: 'Join matching tiles with a path of up to two turns.',
    rules: [
      'Take the tiles away in matching pairs until the board is clear.',
      'Tap a tile to pick it up, then tap another tile with the same picture.',
      'The two tiles must be joined by a line with at most two turns.',
      'The line may only cross empty squares, and may go round the outside of the board.',
      'Tap the picked-up tile again to put it down.',
      'No pairs left? Tap Shuffle: the tiles left are mixed up and can still all be cleared.',
      'Made a mistake? Tap Undo to take back your last move.',
    ],
    levels: { standard: 'Standard' },
    deadEnd: 'No pairs left to match.',
    left: (count) => `Tiles left: ${count}`,
    board: 'Tile Paths board',
  },
  'pt-BR': {
    name: 'Caminho das Peças',
    about: 'Ligue peças iguais com um caminho de até duas curvas.',
    rules: [
      'Retire as peças em pares iguais até o tabuleiro ficar vazio.',
      'Toque numa peça para pegá-la e depois toque em outra peça com a mesma figura.',
      'As duas peças precisam ser ligadas por uma linha com no máximo duas curvas.',
      'A linha só pode passar por casas vazias e pode contornar o tabuleiro por fora.',
      'Toque de novo na peça escolhida para soltá-la.',
      'Sem pares para combinar? Toque em Embaralhar: as peças que sobraram são misturadas e ainda dá para tirar todas.',
      'Errou? Toque em Desfazer para voltar uma jogada.',
    ],
    levels: { standard: 'Padrão' },
    deadEnd: 'Não há mais pares para combinar.',
    left: (count) => `Peças restantes: ${count}`,
    board: 'Tabuleiro do Caminho das Peças',
  },
  it: {
    name: 'Percorsi di tessere',
    about: 'Unisci tessere uguali con un percorso di al massimo due curve.',
    rules: [
      'Togli le tessere a coppie uguali finché la tavola è vuota.',
      "Tocca una tessera per sollevarla, poi tocca un'altra tessera con la stessa figura.",
      'Le due tessere devono essere unite da una linea con al massimo due curve.',
      "La linea può passare solo sulle caselle vuote e può girare attorno alla tavola, all'esterno.",
      'Tocca di nuovo la tessera sollevata per rimetterla giù.',
      'Non ci sono più coppie? Tocca Mescola: le tessere rimaste si mescolano e si possono ancora togliere tutte.',
      'Hai sbagliato? Tocca Annulla per tornare indietro di una mossa.',
    ],
    levels: { standard: 'Standard' },
    deadEnd: 'Nessuna coppia da abbinare.',
    left: (count) => `Tessere rimaste: ${count}`,
    board: 'Tavola dei Percorsi di tessere',
  },
  ro: {
    name: 'Drumuri de piese',
    about: 'Unește piese la fel printr-un drum cu cel mult două coturi.',
    rules: [
      'Scoate piesele în perechi la fel până când tabla este goală.',
      'Atinge o piesă ca s-o ridici, apoi atinge altă piesă cu aceeași imagine.',
      'Cele două piese trebuie unite printr-o linie cu cel mult două coturi.',
      'Linia poate trece doar prin pătrățele goale și poate ocoli tabla pe din afară.',
      'Atinge din nou piesa ridicată ca s-o pui jos.',
      'Nu mai sunt perechi? Atinge Amestecă: piesele rămase se amestecă și tot se pot scoate toate.',
      'Ai greșit? Atinge Anulează ca să te întorci o mutare.',
    ],
    levels: { standard: 'Standard' },
    deadEnd: 'Nu mai sunt perechi de potrivit.',
    left: (count) => `Piese rămase: ${count}`,
    board: 'Tabla Drumurilor de piese',
  },
  fr: {
    name: 'Chemins de tuiles',
    about: 'Reliez des tuiles identiques par un chemin d’au plus deux virages.',
    rules: [
      'Retirez les tuiles par paires identiques jusqu’à ce que le plateau soit vide.',
      'Touchez une tuile pour la soulever, puis touchez une autre tuile qui a la même image.',
      'Les deux tuiles doivent être reliées par une ligne d’au plus deux virages.',
      'La ligne ne peut passer que par des cases vides, et elle peut contourner le plateau par l’extérieur.',
      'Touchez de nouveau la tuile soulevée pour la reposer.',
      'Plus de paires ? Touchez Mélanger : les tuiles qui restent sont mélangées et on peut encore toutes les retirer.',
      'Une erreur ? Touchez Annuler pour reprendre votre dernier coup.',
    ],
    levels: { standard: 'Standard' },
    deadEnd: 'Il n’y a plus de paires.',
    left: (count) => `Tuiles restantes : ${count}`,
    board: 'Plateau des Chemins de tuiles',
  },
};
