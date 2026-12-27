import { find } from './dom';

const NOTE_TIME = 2600;
let timer = 0;

/** 畫面上方寫一行字，過一下就消失 */
export function showNote(text: string): void {
  const note = find('note');
  note.textContent = text;
  note.hidden = false;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    note.hidden = true;
  }, NOTE_TIME);
}
