import type { Stage } from '../scene/stage';
import type { Roam } from './roam';

const TAP_LIMIT = 8;

/** 拖曳轉頭，輕點就是摸東西、跟家人說話，或走過去 */
export function wireCanvas(canvas: HTMLCanvasElement, stage: Stage, roam: Roam): void {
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
    roam.tap(event.clientX / innerWidth, event.clientY / innerHeight);
  });
  canvas.addEventListener('pointercancel', () => {
    last = null;
  });
}
