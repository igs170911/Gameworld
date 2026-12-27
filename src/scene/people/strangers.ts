import type { Stranger } from '../cast';
import auntie from './assets/auntie.glb?inline';
import auntieHair from './assets/auntie_hair.webp';
import auntieHead from './assets/auntie_head.webp';
import auntieHeadBumps from './assets/auntie_head_n.webp';
import farmer from './assets/farmer.glb?inline';
import farmerHair from './assets/farmer_hair.webp';
import farmerHead from './assets/farmer_head.webp';
import farmerHeadBumps from './assets/farmer_head_n.webp';
import student from './assets/student.glb?inline';
import studentHair from './assets/student_hair.webp';
import studentHead from './assets/student_head.webp';
import studentHeadBumps from './assets/student_head_n.webp';
import type { Files } from './model';

/** 街上的三個路人 */
export const STRANGERS: Readonly<Record<Stranger, Files>> = {
  farmer: {
    model: farmer,
    look: { top: 'farmer_shirt', bottom: 'farmer_pants', shoes: 'farmer_shoes', hat: 'straw_hat' },
    skins: { head: [farmerHead, farmerHeadBumps], opacity: [farmerHair] },
    manner: 'm',
    scale: 0.92,
  },
  auntie: {
    model: auntie,
    look: { top: 'auntie_cardigan', bottom: 'auntie_pants', shoes: 'auntie_shoes', hat: null },
    skins: { head: [auntieHead, auntieHeadBumps], opacity: [auntieHair] },
    manner: 'f',
    scale: 0.9,
  },
  student: {
    model: student,
    look: { top: 'hoodie', bottom: 'jeans', shoes: 'canvas_shoes', hat: null },
    skins: { head: [studentHead, studentHeadBumps], opacity: [studentHair] },
    manner: 'm',
    scale: 0.96,
  },
};
