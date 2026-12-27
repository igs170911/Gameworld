import cousinModel from '../assets/cousin.bin?inline';
import cousinSkin from '../assets/cousin.webp';
import grandmaModel from '../assets/grandma.bin?inline';
import grandmaSkin from '../assets/grandma.webp';
import uncleModel from '../assets/uncle.bin?inline';
import uncleSkin from '../assets/uncle.webp';
import type { Who } from '../cast';
import type { FigureFiles } from './model';

/** 三個家人站起來的樣子；坐著的是 people.bin */
export const CROWD: Readonly<Record<Who, FigureFiles>> = {
  uncle: { model: uncleModel, skin: uncleSkin },
  grandma: { model: grandmaModel, skin: grandmaSkin },
  cousin: { model: cousinModel, skin: cousinSkin },
};
