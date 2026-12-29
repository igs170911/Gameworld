import type { Stage } from '../scene/stage';
import type { Roam } from './roam';

const TAP_LIMIT = 8;
/** 滾輪滾一格拉遠多少 */
const NOTCH = 0.0012;

interface Dot {
  readonly x: number;
  readonly y: number;
}

/** 拖曳轉頭、兩指或滾輪拉近拉遠；輕點就是摸東西、跟家人說話，或走過去 */
class Touches {
  private readonly dots = new Map<number, Dot>();
  private travelled = 0;

  constructor(private readonly stage: Stage) {}

  down(id: number, dot: Dot): void {
    this.travelled = this.dots.size === 0 ? 0 : Infinity;
    this.dots.set(id, dot);
  }

  move(id: number, dot: Dot): void {
    const last = this.dots.get(id);
    if (!last) return;
    const [dx, dy] = [dot.x - last.x, dot.y - last.y];
    this.travelled += Math.hypot(dx, dy);
    const before = this.span();
    this.dots.set(id, dot);
    if (before > 0) this.stage.zoom(before / Math.max(1, this.span()));
    else if (this.travelled > TAP_LIMIT) this.stage.drag(dx, dy);
  }

  /** 放開手指；沒什麼移動就是點一下 */
  up(id: number): boolean {
    return this.dots.delete(id) && this.travelled <= TAP_LIMIT;
  }

  /** 兩根手指離多遠；不是兩根就是 0 */
  private span(): number {
    const [a, b, more] = [...this.dots.values()];
    return a && b && !more ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
}

export function wireCanvas(canvas: HTMLCanvasElement, stage: Stage, roam: Roam): void {
  const touches = new Touches(stage);
  const dotOf = ({ clientX: x, clientY: y }: PointerEvent): Dot => ({ x, y });
  canvas.addEventListener('pointerdown', (event) => {
    touches.down(event.pointerId, dotOf(event));
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    touches.move(event.pointerId, dotOf(event));
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!touches.up(event.pointerId)) return;
    roam.tap(event.clientX / window.innerWidth, event.clientY / window.innerHeight);
  });
  canvas.addEventListener('pointercancel', (event) => {
    touches.up(event.pointerId);
  });
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      stage.zoom(Math.exp(event.deltaY * NOTCH));
    },
    { passive: false },
  );
}
