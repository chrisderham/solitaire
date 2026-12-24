// Which picture a jigsaw is made from: the choice in Settings, the player's own photo, and which farm scene
// comes next when the choice is "Surprise me". Photos stay on the tablet (see storage.ts).

import type { JigsawPicture, JigsawState } from '../core/jigsaw';
import { SCENE_H, SCENE_W, pickScene, type SceneId } from '../core/scenes';
import { svgUrl } from './backs';
import { sceneSvg } from './scene-art';
import { loadJigsawPhoto, saveJigsawPhoto, type JigsawPhoto, type PhotoUse, type PictureChoice } from './storage';

let choice: PictureChoice = 'any';
const photos = new Map<PhotoUse, JigsawPhoto | null>();
const lastScene: { jigsaw: SceneId | null; spot: SceneId | null } = { jigsaw: null, spot: null };

export function setPictureChoice(next: PictureChoice): void {
  choice = next;
}

export function jigsawPhoto(use: PhotoUse): JigsawPhoto | null {
  let photo = photos.get(use);
  if (photo === undefined) {
    photo = loadJigsawPhoto(use);
    photos.set(use, photo);
  }
  return photo;
}

/** Keeps a photo for new jigsaws. False when the tablet has no room for it. */
export function choosePhoto(photo: JigsawPhoto): boolean {
  if (!saveJigsawPhoto('chosen', photo)) {
    return false;
  }
  photos.set('chosen', photo);
  return true;
}

/** The choice in use: "Your photo" is "Surprise me" until there is a photo. */
function choiceNow(): PictureChoice {
  if (choice === 'photo' && !jigsawPhoto('chosen')) {
    return 'any';
  }
  return choice;
}

/** A farm scene for a new game of either kind, not the same one twice running. */
export function dealScene(game: 'jigsaw' | 'spot', seed: number): SceneId {
  const scene = pickScene(seed, lastScene[game]);
  lastScene[game] = scene;
  return scene;
}

/** The scene on the table, so that the next one is another. */
export function sceneShown(game: 'jigsaw' | 'spot', scene: SceneId): void {
  lastScene[game] = scene;
}

/** The picture for a new jigsaw. A photo is kept beside the game, so choosing another later doesn't change it. */
export function dealPicture(seed: number): { picture: JigsawPicture; tall: boolean } {
  const now = choiceNow();
  if (now === 'any') {
    return { picture: dealScene('jigsaw', seed), tall: false };
  }
  if (now !== 'photo') {
    return { picture: now, tall: false };
  }
  const photo = jigsawPhoto('chosen') as JigsawPhoto;
  if (jigsawPhoto('table')?.url !== photo.url) {
    saveJigsawPhoto('table', photo);
    photos.set('table', photo);
  }
  return { picture: 'photo', tall: photo.tall };
}

/** False when another picture has been chosen since this jigsaw was cut. */
export function asChosen(state: JigsawState): boolean {
  const now = choiceNow();
  if (now === 'any') {
    return state.picture !== 'photo';
  }
  if (now === 'photo') {
    return state.picture === 'photo' && jigsawPhoto('table')?.url === jigsawPhoto('chosen')?.url;
  }
  return state.picture === now;
}

/** The address of a jigsaw's picture. A photo that has gone missing becomes a farm scene. */
export function pictureUrl(state: JigsawState): string {
  if (state.picture === 'photo') {
    return jigsawPhoto('table')?.url ?? svgUrl(sceneSvg('yard'));
  }
  return svgUrl(sceneSvg(state.picture));
}

/** The long side of a photo as it is kept, best first: the smaller one is for a tablet short of room. */
export const PHOTO_SIZES: readonly { long: number; quality: number }[] = [
  { long: 1280, quality: 0.82 },
  { long: 900, quality: 0.7 },
];

/** Turns a chosen photo into a JPEG cropped to the shape of a jigsaw (its middle), in one of PHOTO_SIZES. */
export async function photoToJigsaw(file: File, size: { long: number; quality: number }): Promise<JigsawPhoto> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const tall = img.naturalHeight > img.naturalWidth;
    const canvas = document.createElement('canvas');
    const short = Math.round((size.long * SCENE_H) / SCENE_W);
    canvas.width = size.long;
    canvas.height = short;
    if (tall) {
      canvas.width = short;
      canvas.height = size.long;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('This device cannot draw pictures');
    }
    ctx.imageSmoothingQuality = 'high';
    cover(ctx, img, canvas.width, canvas.height);
    return { url: canvas.toDataURL('image/jpeg', size.quality), tall };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Fills a box with the middle of a picture. */
export function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, width: number, height: number): void {
  const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
}
