import '../ui/style.css';
import { CARD_FONT, drawAtlas, smallSprite } from '../art/cardAtlas';
import { ZODIAC } from '../rules/config';
import { loadPictures } from '../scene/panorama';
import { Stage } from '../scene/stage';
import { find } from '../ui/dom';
import { closeSheet, openSheet, wireSettings, wireSheets } from '../ui/sheets';
import { Sound } from '../ui/sound';
import { Controller } from './controller';
import { wireCanvas } from './pointer';
import { load, save } from './storage';
import { Table } from './table';

const FONT_WAIT = 4000;

/** 等字型，但網路慢也不要卡住 */
async function waitForFont(): Promise<void> {
  const text = `${ZODIAC.join('')}春`;
  const timeout = new Promise((resolve) => setTimeout(resolve, FONT_WAIT));
  await Promise.race([document.fonts.load(CARD_FONT, text).catch(() => []), timeout]);
}

function wireTop(controller: Controller, stage: Stage): void {
  const look = find('look');
  look.addEventListener('click', () => {
    const roaming = document.body.classList.toggle('roaming');
    look.textContent = roaming ? '回座位' : '看客廳';
    stage.setMode(roaming ? 'room' : 'seat');
    stage.setHandVisible(!roaming);
  });
  for (const id of ['open-rules', 'title-rules']) {
    find(id).addEventListener('click', () => {
      openSheet('rules');
    });
  }
  find('open-settings').addEventListener('click', () => {
    openSheet('settings');
  });
  window.addEventListener('resize', () => {
    controller.resize();
  });
}

function wireSettingsTo(table: Table, sound: Sound): void {
  sound.enabled = table.settings.sound === 'on';
  wireSettings({ ...table.settings }, (key, value) => {
    // 表單選項跟 Settings 一致，見 index.html
    table.settings = { ...table.settings, [key]: value };
    sound.enabled = table.settings.sound === 'on';
    save(table.snapshot());
  });
}

function runLoop(stage: Stage, controller: Controller): void {
  const frame = (time: number): void => {
    if (!document.hidden) {
      stage.render(time);
      if (controller.playing) controller.placeTags();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

async function boot(): Promise<void> {
  const [pictures] = await Promise.all([loadPictures(), waitForFont()]);
  const atlas = await drawAtlas(ZODIAC);
  document.documentElement.style.setProperty('--cards', `url(${smallSprite(atlas)})`);
  const canvas = find('scene') as HTMLCanvasElement;
  const stage = new Stage(canvas, atlas, pictures);
  const saved = load();
  const table = new Table(saved, Math.random);
  const sound = new Sound();
  const controller = new Controller(table, stage, sound);
  wireSheets();
  wireSettingsTo(table, sound);
  wireTop(controller, stage);
  wireCanvas(canvas, stage, sound);
  controller.resize();
  runLoop(stage, controller);
  const play = find('play') as HTMLButtonElement;
  play.disabled = false;
  play.textContent = saved ? '繼續玩' : '開始玩';
  play.addEventListener('click', () => {
    sound.unlock();
    closeSheet('title');
    document.body.classList.add('playing');
    controller.start();
  });
}

boot().catch((error: unknown) => {
  const reason = error instanceof Error ? error.message : String(error);
  find('play').textContent = '打不開';
  find('title-note').textContent =
    `這台裝置開不了 3D 畫面（${reason}）。請更新瀏覽器，或換一台手機試試。`;
});
