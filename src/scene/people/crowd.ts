import type { Kin } from '../cast';
import cousin from './assets/cousin.glb?inline';
import cousinHair from './assets/cousin_hair.webp';
import cousinHead from './assets/cousin_head.webp';
import cousinHeadBumps from './assets/cousin_head_n.webp';
import grandma from './assets/grandma.glb?inline';
import grandmaHair from './assets/grandma_hair.webp';
import grandmaHead from './assets/grandma_head.webp';
import grandmaHeadBumps from './assets/grandma_head_n.webp';
import uncle from './assets/uncle.glb?inline';
import uncleHair from './assets/uncle_hair.webp';
import uncleHead from './assets/uncle_head.webp';
import uncleHeadBumps from './assets/uncle_head_n.webp';
import type { Files } from './model';

/** 三個家人 */
export const CROWD: Readonly<Record<Kin, Files>> = {
  uncle: {
    model: uncle,
    look: { top: 'uncle_vest', bottom: 'uncle_jeans', shoes: 'uncle_shoes', hat: null },
    skins: {
      head: [uncleHead, uncleHeadBumps],
      opacity: [uncleHair],
    },
    manner: 'm',
    scale: 0.93,
  },
  grandma: {
    model: grandma,
    look: { top: 'grandma_cardigan', bottom: 'grandma_pants', shoes: 'grandma_shoes', hat: null },
    skins: {
      head: [grandmaHead, grandmaHeadBumps],
      opacity: [grandmaHair],
    },
    manner: 'f',
    scale: 0.88,
  },
  cousin: {
    model: cousin,
    look: { top: 'cousin_sweater', bottom: 'cousin_jeans', shoes: 'cousin_shoes', hat: null },
    skins: {
      head: [cousinHead, cousinHeadBumps],
      opacity: [cousinHair],
    },
    manner: 'f',
    scale: 0.92,
  },
};
