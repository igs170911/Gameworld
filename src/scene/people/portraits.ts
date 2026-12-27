import type { Kin } from '../cast';
import cousinBody from './assets/photo/cousin_body.webp';
import cousinFaces from './assets/photo/cousin_faces.webp';
import cousinLight from './assets/photo/cousin_light.webp';
import grandmaBody from './assets/photo/grandma_body.webp';
import grandmaFaces from './assets/photo/grandma_faces.webp';
import grandmaLight from './assets/photo/grandma_light.webp';
import places from './assets/photo/portraits.json';
import uncleBody from './assets/photo/uncle_body.webp';
import uncleFaces from './assets/photo/uncle_faces.webp';
import uncleLight from './assets/photo/uncle_light.webp';
import type { Portrait } from './photo';

type Files = Pick<Portrait, 'body' | 'light' | 'faces'>;

function portrait(name: Kin, files: Files): Portrait {
  const { aspect, head, face, neck, hands } = places[name];
  const [left = 0, top = 0, wide = 1, high = 1] = face;
  const pair = ([x = 0, y = 0]: readonly number[]): readonly [number, number] => [x, y];
  return {
    ...{ ...files, aspect, head },
    ...{ face: [left, top, wide, high], neck: pair(neck), hands: pair(hands) },
  };
}

/** 坐著打牌時看到的家人。圖和位置都是照片去背以後算出來的 */
export const PORTRAITS: Readonly<Record<Kin, Portrait>> = {
  uncle: portrait('uncle', { body: uncleBody, light: uncleLight, faces: uncleFaces }),
  grandma: portrait('grandma', { body: grandmaBody, light: grandmaLight, faces: grandmaFaces }),
  cousin: portrait('cousin', { body: cousinBody, light: cousinLight, faces: cousinFaces }),
};
