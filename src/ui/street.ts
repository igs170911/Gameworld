import { find } from './dom';

/** 走動時右上角：家人多生氣（星星）和你的血量。都沒事就不用佔畫面 */
export function renderStreet(stars: number, hearts: number, full: number): void {
  const status = find('street');
  const text = `${'★'.repeat(stars)}|${hearts}`;
  if (status.dataset['shown'] === text) return;
  status.dataset['shown'] = text;
  status.hidden = stars === 0 && hearts === full;
  status.setAttribute('aria-label', `家人生氣 ${stars} 顆星，血量剩 ${hearts}`);
  find('stars').textContent = '★'.repeat(stars) + '☆'.repeat(full - stars);
  find('hearts').textContent = '♥'.repeat(hearts) + '♡'.repeat(full - hearts);
}

/** 被打趴、被抓到時的大字；null 就收起來 */
export function showVerdict(title: string | null, detail = ''): void {
  const verdict = find('verdict');
  verdict.hidden = title === null;
  find('verdict-title').textContent = title;
  find('verdict-detail').textContent = detail;
}
