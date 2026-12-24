// Spot the Difference's words in every language.

import type { Language } from '../i18n';
import type { GameWords } from './types';

export interface SpotWords extends GameWords {
  /** The counter under the pictures, e.g. "Found 3 of 7". */
  found: (count: number, total: number) => string;
  /** The button that makes part of the pictures glow. */
  hint: string;
  /** What each picture is called, for screen readers. */
  picture: string;
}

export const SPOT_WORDS: Record<Language, SpotWords> = {
  en: {
    name: 'Spot the Difference',
    about: 'Two farm pictures that are nearly the same. Find what has changed.',
    rules: [
      'The two pictures look the same, but a few things are different.',
      'Something may be missing, moved, or swapped for something else. On Medium some things are smaller, and on Hard some are turned round too.',
      'It is never only a colour that is different.',
      'When you see a difference, tap it in either picture. A ring marks it in both.',
      'A wrong tap does no harm, so just keep looking.',
      'Stuck? Hint makes one part of both pictures glow. The difference is somewhere in the glow.',
      'Find them all to win.',
    ],
    levels: { easy: 'Easy: 5 differences', medium: 'Medium: 7 differences', hard: 'Hard: 10 differences' },
    found: (count, total) => `Found ${count} of ${total}`,
    hint: 'Hint',
    picture: 'Picture',
  },
  'pt-BR': {
    name: 'Ache as Diferenças',
    about: 'Duas imagens da fazenda quase iguais. Descubra o que mudou.',
    rules: [
      'As duas imagens parecem iguais, mas algumas coisas são diferentes.',
      'Algo pode ter sumido, mudado de lugar ou sido trocado por outra coisa. No Médio algumas coisas estão menores, e no Difícil algumas também estão viradas.',
      'A diferença nunca é só uma cor.',
      'Quando vir uma diferença, toque nela em qualquer uma das imagens. Um círculo marca nas duas.',
      'Um toque errado não faz mal, é só continuar procurando.',
      'Travou? Dica faz uma parte das duas imagens brilhar. A diferença está em algum lugar do brilho.',
      'Ache todas para ganhar.',
    ],
    levels: { easy: 'Fácil: 5 diferenças', medium: 'Médio: 7 diferenças', hard: 'Difícil: 10 diferenças' },
    found: (count, total) => `Encontradas: ${count} de ${total}`,
    hint: 'Dica',
    picture: 'Imagem',
  },
  it: {
    name: 'Trova le Differenze',
    about: 'Due immagini di fattoria quasi uguali. Scopri che cosa è cambiato.',
    rules: [
      'Le due immagini sembrano uguali, ma alcune cose sono diverse.',
      'Qualcosa può mancare, essere spostato o scambiato con altro. Con Medio alcune cose sono più piccole, e con Difficile alcune sono anche girate.',
      'La differenza non è mai soltanto un colore.',
      'Quando vedi una differenza, toccala in una delle due immagini. Un cerchio la segna in entrambe.',
      'Un tocco sbagliato non fa danni: continua a cercare.',
      'Non la trovi? Aiuto fa brillare una parte delle due immagini. La differenza è lì da qualche parte.',
      'Trovale tutte per vincere.',
    ],
    levels: { easy: 'Facile: 5 differenze', medium: 'Medio: 7 differenze', hard: 'Difficile: 10 differenze' },
    found: (count, total) => `Trovate: ${count} di ${total}`,
    hint: 'Aiuto',
    picture: 'Immagine',
  },
  ro: {
    name: 'Găsește Diferențele',
    about: 'Două imagini de la fermă aproape la fel. Găsește ce s-a schimbat.',
    rules: [
      'Cele două imagini par la fel, dar câteva lucruri sunt diferite.',
      'Ceva poate lipsi, poate fi mutat sau schimbat cu altceva. La Mediu unele lucruri sunt mai mici, iar la Greu unele sunt și întoarse.',
      'Diferența nu este niciodată doar o culoare.',
      'Când vezi o diferență, atinge-o în oricare dintre imagini. Un cerc o arată în amândouă.',
      'O atingere greșită nu strică nimic, așa că mai caută.',
      'Nu găsești? Indiciu face să strălucească o parte din ambele imagini. Diferența e undeva acolo.',
      'Găsește-le pe toate ca să câștigi.',
    ],
    levels: { easy: 'Ușor: 5 diferențe', medium: 'Mediu: 7 diferențe', hard: 'Greu: 10 diferențe' },
    found: (count, total) => `Găsite: ${count} din ${total}`,
    hint: 'Indiciu',
    picture: 'Imagine',
  },
  fr: {
    name: 'Les Différences',
    about: 'Deux images de la ferme presque pareilles. Trouvez ce qui a changé.',
    rules: [
      'Les deux images se ressemblent, mais quelques détails sont différents.',
      'Une chose peut manquer, être déplacée ou remplacée par une autre. Au niveau Moyen, certaines sont plus petites, et au niveau Difficile, certaines sont aussi retournées.',
      'La différence n’est jamais seulement une couleur.',
      'Quand vous voyez une différence, touchez-la dans l’une des images. Un cercle la marque dans les deux.',
      'Une erreur ne coûte rien : continuez à chercher.',
      'Vous ne trouvez pas ? Indice fait briller une partie des deux images. La différence s’y cache.',
      'Trouvez-les toutes pour gagner.',
    ],
    levels: { easy: 'Facile : 5 différences', medium: 'Moyen : 7 différences', hard: 'Difficile : 10 différences' },
    found: (count, total) => `Trouvées : ${count} sur ${total}`,
    hint: 'Indice',
    picture: 'Image',
  },
};
