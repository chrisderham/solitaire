// Pairs's words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface PairsWords extends GameWords {
  /** The counter under the cards. */
  tries: (count: number) => string;
  /** What a face-down card is called, for screen readers. */
  card: string;
}

export const PAIRS_WORDS: Record<Language, PairsWords> = {
  en: {
    name: 'Pairs',
    about: 'Turn over two cards at a time and find the matching farm pictures.',
    rules: [
      'All the cards start face down.',
      'Touch a card to turn it over, then touch a second card.',
      'If both show the same picture, they stay face up.',
      'If not, they turn back over, so try to remember where each picture is.',
      'Find every pair to win. Fewer tries is better.',
      'Touched the wrong card? Use Undo to take back your last move.',
    ],
    levels: { easy: 'Easy: 8 pairs', medium: 'Medium: 12 pairs', hard: 'Hard: 18 pairs' },
    tries: (count) => `Tries: ${count}`,
    card: 'Card',
  },
  'pt-BR': {
    name: 'Jogo da Memória',
    about: 'Vire duas cartas por vez e encontre as figuras iguais da fazenda.',
    rules: [
      'Todas as cartas começam viradas para baixo.',
      'Toque em uma carta para virá-la e depois toque em uma segunda carta.',
      'Se as duas mostram a mesma figura, elas ficam viradas para cima.',
      'Se não, elas viram de volta, então tente lembrar onde está cada figura.',
      'Encontre todos os pares para ganhar. Quanto menos tentativas, melhor.',
      'Tocou na carta errada? Use Desfazer para voltar a última jogada.',
    ],
    levels: { easy: 'Fácil: 8 pares', medium: 'Médio: 12 pares', hard: 'Difícil: 18 pares' },
    tries: (count) => `Tentativas: ${count}`,
    card: 'Carta',
  },
  it: {
    name: 'Coppie',
    about: 'Gira due carte alla volta e trova le immagini uguali della fattoria.',
    rules: [
      'Tutte le carte iniziano coperte.',
      'Tocca una carta per girarla, poi tocca una seconda carta.',
      'Se entrambe mostrano la stessa immagine, restano scoperte.',
      'Altrimenti si rigirano, quindi cerca di ricordare dove si trova ogni immagine.',
      'Trova tutte le coppie per vincere. Meno tentativi sono meglio.',
      'Hai toccato la carta sbagliata? Usa Annulla per tornare indietro di una mossa.',
    ],
    levels: { easy: 'Facile: 8 coppie', medium: 'Medio: 12 coppie', hard: 'Difficile: 18 coppie' },
    tries: (count) => `Tentativi: ${count}`,
    card: 'Carta',
  },
  ro: {
    name: 'Perechi',
    about: 'Întoarce două cărți pe rând și găsește imaginile la fel de la fermă.',
    rules: [
      'Toate cărțile încep cu fața în jos.',
      'Atinge o carte ca să o întorci, apoi atinge a doua carte.',
      'Dacă amândouă arată aceeași imagine, rămân cu fața în sus.',
      'Dacă nu, se întorc la loc, așa că încearcă să ții minte unde e fiecare imagine.',
      'Găsește toate perechile ca să câștigi. Cu cât mai puține încercări, cu atât mai bine.',
      'Ai atins cartea greșită? Folosește Anulează ca să iei înapoi ultima mutare.',
    ],
    levels: { easy: 'Ușor: 8 perechi', medium: 'Mediu: 12 perechi', hard: 'Greu: 18 perechi' },
    tries: (count) => `Încercări: ${count}`,
    card: 'Carte',
  },
  fr: {
    name: 'Memory',
    about: 'Retournez deux cartes à la fois et trouvez les images identiques de la ferme.',
    rules: [
      'Toutes les cartes commencent face cachée.',
      'Touchez une carte pour la retourner, puis touchez une deuxième carte.',
      'Si les deux montrent la même image, elles restent face visible.',
      'Sinon, elles se retournent de nouveau, alors essayez de retenir où se trouve chaque image.',
      'Trouvez toutes les paires pour gagner. Moins il y a d’essais, mieux c’est.',
      'Vous avez touché la mauvaise carte ? Utilisez Annuler pour reprendre votre dernier coup.',
    ],
    levels: { easy: 'Facile : 8 paires', medium: 'Moyen : 12 paires', hard: 'Difficile : 18 paires' },
    tries: (count) => `Essais : ${count}`,
    card: 'Carte',
  },
};
