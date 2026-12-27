import type { Who } from '../cast';
import cousin from './assets/cousin.glb?inline';
import cousinBody from './assets/cousin_body.webp';
import cousinBodyBumps from './assets/cousin_body_n.webp';
import cousinHair from './assets/cousin_hair.webp';
import cousinHead from './assets/cousin_head.webp';
import cousinHeadBumps from './assets/cousin_head_n.webp';
import grandma from './assets/grandma.glb?inline';
import grandmaBody from './assets/grandma_body.webp';
import grandmaBodyBumps from './assets/grandma_body_n.webp';
import grandmaHair from './assets/grandma_hair.webp';
import grandmaHead from './assets/grandma_head.webp';
import grandmaHeadBumps from './assets/grandma_head_n.webp';
import uncle from './assets/uncle.glb?inline';
import uncleBody from './assets/uncle_body.webp';
import uncleBodyBumps from './assets/uncle_body_n.webp';
import uncleHair from './assets/uncle_hair.webp';
import uncleHead from './assets/uncle_head.webp';
import uncleHeadBumps from './assets/uncle_head_n.webp';
import { COTTON, KNITWEAR } from './fabric';
import type { Files } from './model';

/** 三個家人 */
export const CROWD: Readonly<Record<Who, Files>> = {
  uncle: {
    model: uncle,
    skins: {
      body: [uncleBody, uncleBodyBumps],
      head: [uncleHead, uncleHeadBumps],
      opacity: [uncleHair],
      fabric: KNITWEAR,
    },
    manner: 'm',
    scale: 0.93,
  },
  grandma: {
    model: grandma,
    skins: {
      body: [grandmaBody, grandmaBodyBumps],
      head: [grandmaHead, grandmaHeadBumps],
      opacity: [grandmaHair],
      fabric: COTTON,
    },
    manner: 'f',
    scale: 0.88,
  },
  cousin: {
    model: cousin,
    skins: {
      body: [cousinBody, cousinBodyBumps],
      head: [cousinHead, cousinHeadBumps],
      opacity: [cousinHair],
      fabric: COTTON,
    },
    manner: 'f',
    scale: 0.92,
  },
};
