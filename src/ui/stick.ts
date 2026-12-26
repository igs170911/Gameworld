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
const STROLL = 0.7;

/** 走路用的搖桿；電腦可以用方向鍵或 WASD。回報往前和往右多少，-1 到 1 */
export function wireStick(onSteer: (ahead: number, aside: number) => void): void {
  const stick = find('stick');
  const knob = find('knob');
  const point = (event: PointerEvent): void => {
    const box = stick.getBoundingClientRect();
    const radius = box.width / 2;
    const x = (event.clientX - box.left) / radius - 1;
    const y = (event.clientY - box.top) / radius - 1;
    const length = Math.max(1, Math.hypot(x, y));
    knob.style.transform = `translate(${(x / length) * radius * 0.6}px, ${(y / length) * radius * 0.6}px)`;
    onSteer(-y / length, x / length);
  };
  const release = (): void => {
    knob.style.transform = '';
    onSteer(0, 0);
  };
  stick.addEventListener('pointerdown', (event) => {
    stick.setPointerCapture(event.pointerId);
    point(event);
  });
  stick.addEventListener('pointermove', (event) => {
    if (stick.hasPointerCapture(event.pointerId)) point(event);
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
}
