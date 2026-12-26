import type { Stage } from '../scene/stage';
import type { Sound } from '../ui/sound';

const TAP_LIMIT = 8;

/** 拖曳轉頭，輕點就是摸家裡的東西 */
export function wireCanvas(canvas: HTMLCanvasElement, stage: Stage, sound: Sound): void {
  let last: { x: number; y: number } | null = null;
  let travelled = 0;
  canvas.addEventListener('pointerdown', (event) => {
    last = { x: event.clientX, y: event.clientY };
    travelled = 0;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!last) return;
    const [dx, dy] = [event.clientX - last.x, event.clientY - last.y];
    travelled += Math.hypot(dx, dy);
    last = { x: event.clientX, y: event.clientY };
    if (travelled > TAP_LIMIT) stage.drag(dx, dy);
  });
  canvas.addEventListener('pointerup', (event) => {
    last = null;
    if (travelled > TAP_LIMIT) return;
    const { innerWidth, innerHeight } = window;
    if (stage.tap(event.clientX / innerWidth, event.clientY / innerHeight)) sound.slap();
  });
  canvas.addEventListener('pointercancel', () => {
    last = null;
  });
}
