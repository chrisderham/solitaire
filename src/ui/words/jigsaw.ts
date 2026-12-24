// The Jigsaw's words in every language.

import type { Language } from '../i18n';
import type { PictureChoice } from '../storage';
import type { GameWords } from './types';

export interface JigsawWords extends GameWords {
  /** The button that shows the finished picture faintly on the board. */
  guide: string;
  /** The button that opens the choice of pictures. */
  choose: string;
  /** Over the choice of pictures in Settings. */
  picture: string;
  /** Under the choice of pictures. */
  photoStays: string;
  pictures: Readonly<Record<PictureChoice, string>>;
}

export const JIGSAW_WORDS: Record<Language, JigsawWords> = {
  en: {
    name: 'Jigsaw',
    about: 'Put a picture together piece by piece: a farm scene, or your own photo.',
    rules: [
      'Tap a piece in the tray, then tap where it goes on the board. Or drag it there.',
      'A piece in its right place clicks in, shines for a moment and stays there.',
      'Anywhere else it just lies on the board, so you can try another place or put it back in the tray.',
      'Every piece is already the right way up.',
      'Show picture shows the finished picture faintly on the board. Switch it off for a harder puzzle.',
      'Choose picture lets you pick a farm scene or one of your own photos.',
      'Fit every piece to win.',
    ],
    levels: { easy: 'Easy: 12 pieces', medium: 'Medium: 24 pieces', hard: 'Hard: 48 pieces' },
    guide: 'Show picture',
    choose: 'Choose picture',
    picture: 'Picture',
    photoStays: 'Your photo stays on this tablet.',
    pictures: {
      any: 'Surprise me',
      yard: 'Farmyard',
      pond: 'Duck pond',
      garden: 'Washing day',
      harvest: 'Harvest',
      kitchen: 'Farm kitchen',
      snow: 'Snowy night',
      photo: 'Your photo',
    },
  },
  'pt-BR': {
    name: 'Quebra-Cabeça',
    about: 'Monte uma imagem peça por peça: uma cena da fazenda ou uma foto sua.',
    rules: [
      'Toque em uma peça da bandeja e depois no lugar dela no tabuleiro. Ou arraste a peça até lá.',
      'Uma peça no lugar certo se encaixa, brilha um instante e fica ali.',
      'Em qualquer outro lugar ela só fica sobre o tabuleiro, e você pode tentar outro lugar ou devolvê-la à bandeja.',
      'Todas as peças já estão na posição certa, sem precisar girar.',
      'Mostrar imagem mostra a imagem pronta, bem clarinha, no tabuleiro. Desligue para ficar mais difícil.',
      'Escolher imagem deixa você escolher uma cena da fazenda ou uma foto sua.',
      'Encaixe todas as peças para ganhar.',
    ],
    levels: { easy: 'Fácil: 12 peças', medium: 'Médio: 24 peças', hard: 'Difícil: 48 peças' },
    guide: 'Mostrar imagem',
    choose: 'Escolher imagem',
    picture: 'Imagem',
    photoStays: 'Sua foto fica neste tablet.',
    pictures: {
      any: 'Surpresa',
      yard: 'Terreiro',
      pond: 'Lago dos patos',
      garden: 'Dia de lavar roupa',
      harvest: 'Colheita',
      kitchen: 'Cozinha da fazenda',
      snow: 'Noite de neve',
      photo: 'Sua foto',
    },
  },
  it: {
    name: 'Puzzle',
    about: 'Componi un’immagine pezzo per pezzo: una scena di fattoria o una tua foto.',
    rules: [
      'Tocca un pezzo nel vassoio, poi tocca il suo posto sul tavolo. Oppure trascinalo fin lì.',
      'Un pezzo al posto giusto si incastra, brilla per un momento e resta lì.',
      'Altrove rimane solo appoggiato, così puoi provare un altro posto o riportarlo nel vassoio.',
      'Tutti i pezzi sono già nel verso giusto.',
      'Mostra immagine fa vedere in trasparenza l’immagine finita. Spegnila per un puzzle più difficile.',
      'Scegli immagine ti fa scegliere una scena di fattoria o una delle tue foto.',
      'Incastra tutti i pezzi per vincere.',
    ],
    levels: { easy: 'Facile: 12 pezzi', medium: 'Medio: 24 pezzi', hard: 'Difficile: 48 pezzi' },
    guide: 'Mostra immagine',
    choose: 'Scegli immagine',
    picture: 'Immagine',
    photoStays: 'La tua foto resta su questo tablet.',
    pictures: {
      any: 'Sorpresa',
      yard: 'Aia',
      pond: 'Stagno',
      garden: 'Giorno di bucato',
      harvest: 'Raccolto',
      kitchen: 'Cucina di campagna',
      snow: 'Notte di neve',
      photo: 'La tua foto',
    },
  },
  ro: {
    name: 'Puzzle',
    about: 'Alcătuiește o imagine bucată cu bucată: o scenă de la fermă sau o fotografie de-a ta.',
    rules: [
      'Atinge o piesă din tavă, apoi atinge locul ei pe tablă. Sau trage-o până acolo.',
      'O piesă pusă la locul ei se fixează, strălucește o clipă și rămâne acolo.',
      'În alt loc stă doar așezată pe tablă, așa că poți încerca altundeva sau o poți pune înapoi în tavă.',
      'Toate piesele sunt deja întoarse cum trebuie.',
      'Arată imaginea lasă să se vadă slab imaginea întreagă pe tablă. Oprește-o pentru un puzzle mai greu.',
      'Alege imaginea te lasă să alegi o scenă de la fermă sau una dintre fotografiile tale.',
      'Potrivește toate piesele ca să câștigi.',
    ],
    levels: { easy: 'Ușor: 12 piese', medium: 'Mediu: 24 de piese', hard: 'Greu: 48 de piese' },
    guide: 'Arată imaginea',
    choose: 'Alege imaginea',
    picture: 'Imaginea',
    photoStays: 'Fotografia ta rămâne pe această tabletă.',
    pictures: {
      any: 'Surpriză',
      yard: 'Curtea fermei',
      pond: 'Iazul cu rațe',
      garden: 'Zi de spălat rufe',
      harvest: 'Recolta',
      kitchen: 'Bucătăria',
      snow: 'Noapte cu zăpadă',
      photo: 'Fotografia ta',
    },
  },
  fr: {
    name: 'Puzzle',
    about: 'Assemblez une image pièce par pièce : une scène de la ferme ou votre propre photo.',
    rules: [
      'Touchez une pièce du plateau, puis touchez sa place sur le tableau. Ou faites-la glisser jusque-là.',
      'Une pièce à sa place s’emboîte, brille un instant et y reste.',
      'Ailleurs, elle est simplement posée : essayez une autre place ou remettez-la sur le plateau.',
      'Toutes les pièces sont déjà dans le bon sens.',
      'Voir l’image montre l’image finie en transparence sur le tableau. Coupez-la pour un puzzle plus difficile.',
      'Choisir l’image vous permet de prendre une scène de la ferme ou une de vos photos.',
      'Placez toutes les pièces pour gagner.',
    ],
    levels: { easy: 'Facile : 12 pièces', medium: 'Moyen : 24 pièces', hard: 'Difficile : 48 pièces' },
    guide: 'Voir l’image',
    choose: 'Choisir l’image',
    picture: 'Image',
    photoStays: 'Votre photo reste sur cette tablette.',
    pictures: {
      any: 'Surprise',
      yard: 'Cour de ferme',
      pond: 'Mare aux canards',
      garden: 'Jour de lessive',
      harvest: 'Moisson',
      kitchen: 'Cuisine',
      snow: 'Nuit de neige',
      photo: 'Votre photo',
    },
  },
};
