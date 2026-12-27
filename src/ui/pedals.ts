import { find } from './dom';

/** 油門和煞車：按住才有用。回報 1 是油門、-1 是煞車（停了就倒車）、0 是都沒按 */
export function wirePedals(onPress: (ahead: number) => void): void {
  for (const [id, ahead] of [
    ['gas', 1],
    ['brake', -1],
  ] as const) {
    const pedal = find(id);
    pedal.addEventListener('pointerdown', (event) => {
      pedal.setPointerCapture(event.pointerId);
      onPress(ahead);
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
      pedal.addEventListener(end, () => {
        onPress(0);
      });
  }
}
