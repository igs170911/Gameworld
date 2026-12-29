import { find } from './dom';

const KEYS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowUp: [1, 0],
  ArrowDown: [-1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  w: [1, 0],
  s: [-1, 0],
  a: [0, -1],
  d: [0, 1],
};

/** 鍵盤平常用走的 */
const STROLL = 0.8;

/** 推超過這麼多就會跑，圓鈕換個顏色 */
const RUNNING = 0.86;

/** 手指放下去的地方就是中心；推太遠，中心跟著走，往回推馬上有反應 */
export class Pad {
  private centre = { x: 0, y: 0 };

  constructor(private readonly radius: number) {}

  start(x: number, y: number): void {
    this.centre = { x, y };
  }

  /** 手指在這裡，往旁邊和往下推了多少，-1 到 1 */
  push(x: number, y: number): { x: number; y: number } {
    const [dx, dy] = [x - this.centre.x, y - this.centre.y];
    const far = Math.hypot(dx, dy);
    if (far <= this.radius) return { x: dx / this.radius, y: dy / this.radius };
    const over = 1 - this.radius / far;
    this.centre = { x: this.centre.x + dx * over, y: this.centre.y + dy * over };
    return { x: dx / far, y: dy / far };
  }
}

/** 走路用的搖桿；電腦可以用方向鍵或 WASD。回報往前和往右多少，-1 到 1 */
export function wireStick(onSteer: (ahead: number, aside: number) => void): void {
  const stick = find('stick');
  const knob = find('knob');
  let pad = new Pad(1);
  const show = (x: number, y: number): void => {
    const reach = stick.clientWidth * 0.32;
    knob.style.transform = `translate(${x * reach}px, ${y * reach}px)`;
    stick.classList.toggle('fast', Math.hypot(x, y) > RUNNING);
    onSteer(-y, x);
  };
  const release = (): void => {
    show(0, 0);
  };
  stick.addEventListener('pointerdown', (event) => {
    stick.setPointerCapture(event.pointerId);
    pad = new Pad(stick.clientWidth * 0.42);
    pad.start(event.clientX, event.clientY);
    show(0, 0);
  });
  stick.addEventListener('pointermove', (event) => {
    if (!stick.hasPointerCapture(event.pointerId)) return;
    const { x, y } = pad.push(event.clientX, event.clientY);
    show(x, y);
  });
  stick.addEventListener('pointerup', release);
  stick.addEventListener('pointercancel', release);
  wireKeys(onSteer);
}

function wireKeys(onSteer: (ahead: number, aside: number) => void): void {
  const held = new Set<string>();
  let fast = false;
  const report = (): void => {
    const moves = [...held].map((key) => KEYS[key] ?? [0, 0]);
    const ahead = moves.reduce((sum, [n]) => sum + n, 0);
    const aside = moves.reduce((sum, [, n]) => sum + n, 0);
    // 按住 Shift 用跑的
    const push = (fast ? 1 : STROLL) / Math.max(1, Math.hypot(ahead, aside));
    onSteer(ahead * push, aside * push);
  };
  window.addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLInputElement) return;
    fast = event.shiftKey;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key in KEYS) held.add(key);
    if (held.size > 0) report();
  });
  window.addEventListener('keyup', (event) => {
    fast = event.shiftKey;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (held.delete(key) || held.size > 0) report();
  });
  // 切到別的視窗就收不到放開，不要一直走
  window.addEventListener('blur', () => {
    held.clear();
    report();
  });
}
