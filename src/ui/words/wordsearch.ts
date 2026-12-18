// Word Search's words in every language. The hidden words themselves are in src/core/wordsearch-words.ts.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface WordSearchWords extends GameWords {
  /** The counter under the list, e.g. "Found 3 of 8". */
  found: (count: number, total: number) => string;
  /** The grid's name for screen readers. */
  grid: string;
}

export const WORD_SEARCH_WORDS: Record<Language, WordSearchWords> = {
  en: {
    name: 'Word Search',
    about: 'Find the hidden words in a square of letters.',
    rules: [
      'The words in the list are hidden in the square of letters.',
      'They run across or down. On Medium they also run diagonally, and on Hard they can run backwards too.',
      'Drag your finger along a word, from its first letter to its last, to find it.',
      'Or tap its first letter, then its last letter.',
      'A word you find is marked in colour and crossed off the list.',
      'Find every word to win.',
      'Choose Easy, Medium or Hard in Settings for a smaller or bigger square.',
    ],
    levels: { easy: 'Easy: 8 × 8, 6 words', medium: 'Medium: 10 × 10, 8 words', hard: 'Hard: 12 × 12, 10 words' },
    found: (count, total) => `Found ${count} of ${total}`,
    grid: 'Letters',
  },
  'pt-BR': {
    name: 'Caça-Palavras',
    about: 'Encontre as palavras escondidas num quadrado de letras.',
    rules: [
      'As palavras da lista estão escondidas no quadrado de letras.',
      'Elas aparecem na horizontal ou na vertical. No Médio também na diagonal, e no Difícil podem estar de trás para a frente.',
      'Arraste o dedo sobre uma palavra, da primeira à última letra, para encontrá-la.',
      'Ou toque na primeira letra e depois na última.',
      'A palavra encontrada fica marcada em cor e é riscada da lista.',
      'Encontre todas as palavras para ganhar.',
      'Escolha Fácil, Médio ou Difícil em Configurações para um quadrado menor ou maior.',
    ],
    levels: { easy: 'Fácil: 8 × 8, 6 palavras', medium: 'Médio: 10 × 10, 8 palavras', hard: 'Difícil: 12 × 12, 10 palavras' },
    found: (count, total) => `Encontradas: ${count} de ${total}`,
    grid: 'Letras',
  },
  it: {
    name: 'Cerca Parole',
    about: 'Trova le parole nascoste in un quadrato di lettere.',
    rules: [
      'Le parole dell’elenco sono nascoste nel quadrato di lettere.',
      'Sono scritte in orizzontale o in verticale. A livello Medio anche in diagonale, e a livello Difficile anche al contrario.',
      'Trascina il dito su una parola, dalla prima all’ultima lettera, per trovarla.',
      'Oppure tocca la prima lettera e poi l’ultima.',
      'Una parola trovata viene colorata e cancellata dall’elenco.',
      'Trova tutte le parole per vincere.',
      'Scegli Facile, Medio o Difficile in Impostazioni per un quadrato più piccolo o più grande.',
    ],
    levels: { easy: 'Facile: 8 × 8, 6 parole', medium: 'Medio: 10 × 10, 8 parole', hard: 'Difficile: 12 × 12, 10 parole' },
    found: (count, total) => `Trovate: ${count} di ${total}`,
    grid: 'Lettere',
  },
  ro: {
    name: 'Cuvinte Ascunse',
    about: 'Găsește cuvintele ascunse într-un pătrat de litere.',
    rules: [
      'Cuvintele din listă sunt ascunse în pătratul de litere.',
      'Sunt scrise pe orizontală sau pe verticală. La Mediu și pe diagonală, iar la Greu pot fi scrise și invers.',
      'Trage cu degetul peste un cuvânt, de la prima la ultima literă, ca să-l găsești.',
      'Sau atinge prima literă, apoi ultima.',
      'Un cuvânt găsit este colorat și tăiat de pe listă.',
      'Găsește toate cuvintele ca să câștigi.',
      'Alege Ușor, Mediu sau Greu în Setări pentru un pătrat mai mic sau mai mare.',
    ],
    levels: { easy: 'Ușor: 8 × 8, 6 cuvinte', medium: 'Mediu: 10 × 10, 8 cuvinte', hard: 'Greu: 12 × 12, 10 cuvinte' },
    found: (count, total) => `Găsite: ${count} din ${total}`,
    grid: 'Litere',
  },
  fr: {
    name: 'Mots Mêlés',
    about: 'Trouvez les mots cachés dans un carré de lettres.',
    rules: [
      'Les mots de la liste sont cachés dans le carré de lettres.',
      'Ils se lisent à l’horizontale ou à la verticale. En Moyen aussi en diagonale, et en Difficile parfois à l’envers.',
      'Faites glisser le doigt sur un mot, de sa première à sa dernière lettre, pour le trouver.',
      'Ou touchez sa première lettre, puis sa dernière.',
      'Un mot trouvé est coloré et barré dans la liste.',
      'Trouvez tous les mots pour gagner.',
      'Choisissez Facile, Moyen ou Difficile dans Réglages pour un carré plus petit ou plus grand.',
    ],
    levels: { easy: 'Facile : 8 × 8, 6 mots', medium: 'Moyen : 10 × 10, 8 mots', hard: 'Difficile : 12 × 12, 10 mots' },
    found: (count, total) => `Trouvés : ${count} sur ${total}`,
    grid: 'Lettres',
  },
};
