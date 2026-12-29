import { find, make } from './dom';

/** 閃光亮多久、照片放多久 */
const FLASH = 260;
const SHOWN = 7000;
let timer = 0;

/** 把現在的畫面拍下來：閃一下，照片放在角落，長按可以存 */
export function takePhoto(canvas: HTMLCanvasElement, taken: () => void): void {
  // 畫完這一格馬上拿，再晚畫布就清掉了
  window.requestAnimationFrame(() => {
    const photo = find('photo');
    const print = make('img');
    print.alt = '剛拍的照片';
    print.src = canvas.toDataURL('image/jpeg', 0.85);
    taken();
    photo.replaceChildren(print, make('figcaption', { text: '長按可以存' }));
    photo.hidden = false;
    find('flash').hidden = false;
    window.setTimeout(() => {
      find('flash').hidden = true;
    }, FLASH);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      photo.hidden = true;
    }, SHOWN);
  });
}
