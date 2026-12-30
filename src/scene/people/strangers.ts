import type { Stranger } from '../cast';
import auntie from './assets/auntie.glb?inline';
import auntieHair from './assets/auntie_hair.webp';
import auntieLocks from './assets/auntie_hair.bin?inline';
import auntieHead from './assets/auntie_head.webp';
import auntieHeadBumps from './assets/auntie_head_n.webp';
import driver from './assets/driver.glb?inline';
import driverHair from './assets/driver_hair.webp';
import driverLocks from './assets/driver_hair.bin?inline';
import driverHead from './assets/driver_head.webp';
import driverHeadBumps from './assets/driver_head_n.webp';
import farmer from './assets/farmer.glb?inline';
import farmerHair from './assets/farmer_hair.webp';
import farmerLocks from './assets/farmer_hair.bin?inline';
import farmerHead from './assets/farmer_head.webp';
import farmerHeadBumps from './assets/farmer_head_n.webp';
import student from './assets/student.glb?inline';
import studentHair from './assets/student_hair.webp';
import studentLocks from './assets/student_hair.bin?inline';
import studentHead from './assets/student_head.webp';
import studentHeadBumps from './assets/student_head_n.webp';
import vendor from './assets/vendor.glb?inline';
import vendorHair from './assets/vendor_hair.webp';
import vendorLocks from './assets/vendor_hair.bin?inline';
import vendorHead from './assets/vendor_head.webp';
import vendorHeadBumps from './assets/vendor_head_n.webp';
import type { Files } from './model';

/** 街上的路人，和開車經過的人 */
export const STRANGERS: Readonly<Record<Stranger, Files>> = {
  farmer: {
    model: farmer,
    look: { top: 'farmer_shirt', bottom: 'farmer_pants', shoes: 'farmer_shoes', hat: 'straw_hat' },
    skins: { head: [farmerHead, farmerHeadBumps], opacity: [farmerHair] },
    hair: { locks: farmerLocks, color: '#cfcac2' },
    manner: 'm',
    scale: 0.92,
  },
  auntie: {
    model: auntie,
    look: { top: 'auntie_cardigan', bottom: 'auntie_pants', shoes: 'auntie_shoes', hat: null },
    skins: { head: [auntieHead, auntieHeadBumps], opacity: [auntieHair] },
    hair: { locks: auntieLocks, color: '#2b1d1a' },
    manner: 'f',
    scale: 0.9,
  },
  student: {
    model: student,
    look: { top: 'hoodie', bottom: 'jeans', shoes: 'canvas_shoes', hat: null },
    skins: { head: [studentHead, studentHeadBumps], opacity: [studentHair] },
    hair: { locks: studentLocks, color: '#1d1815' },
    manner: 'm',
    scale: 0.96,
  },
  driver: {
    model: driver,
    look: { top: 'uncle_polo', bottom: 'uncle_jeans', shoes: 'uncle_shoes', hat: null },
    skins: { head: [driverHead, driverHeadBumps], opacity: [driverHair] },
    hair: { locks: driverLocks, color: '#1f1a17' },
    manner: 'm',
    scale: 0.95,
  },
  vendor: {
    model: vendor,
    look: { top: 'vendor_tee', bottom: 'jeans', shoes: 'canvas_shoes', hat: 'cap' },
    skins: { head: [vendorHead, vendorHeadBumps], opacity: [vendorHair] },
    hair: { locks: vendorLocks, color: '#1f1a17' },
    manner: 'm',
    scale: 0.94,
  },
};
