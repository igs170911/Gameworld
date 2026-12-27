import '../ui/style.css';
import { CARD_FONT, drawAtlas, smallSprite } from '../art/cardAtlas';
import { ZODIAC } from '../rules/config';
import { CardTable } from '../scene/cardTable';
import { Home } from '../scene/home';
import { fetchTeam } from '../scene/family';
import { Stage } from '../scene/stage';
import { find } from '../ui/dom';
import { closeSheet, openSheet, wireSettings, wireSheets } from '../ui/sheets';
import index from '../ui/assets/audio.json';
import sounds from '../ui/assets/sounds.mp3';
import voices from '../ui/assets/voices.mp3';
import type { Shelf } from '../ui/clips';
import { Clips } from '../ui/clips';
import { Music } from '../ui/music';
import { Sound } from '../ui/sound';
import { wirePedals } from '../ui/pedals';
import { Speaker } from '../ui/speaker';
import { wireStick } from '../ui/stick';
import { Voice } from '../ui/voice';
import { Controller } from './controller';
import { Family } from './family';
import { wireCanvas } from './pointer';
import type { Roam } from './roam';
import type { Settings } from './storage';
import { load, loadLook, save } from './storage';
import { Table } from './table';
import { goWild } from './wild';

const FONT_WAIT = 4000;

/** 等字型，但網路慢也不要卡住 */
async function waitForFont(): Promise<void> {
  const text = `${ZODIAC.join('')}春`;
  const timeout = new Promise((resolve) => setTimeout(resolve, FONT_WAIT));
  await Promise.race([document.fonts.load(CARD_FONT, text).catch(() => []), timeout]);
}

function wireTop(controller: Controller, roam: Roam): void {
  find('look').addEventListener('click', () => {
    roam.toggle();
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

/** 語音比較大，開始玩了才下載 */
async function fetchAudio(shelf: Shelf): Promise<ArrayBuffer> {
  const answer = await fetch(shelf === 'sounds' ? sounds : voices);
  if (!answer.ok) throw new Error(`聲音下載失敗 ${answer.status}`);
  return answer.arrayBuffer();
}

interface Heard {
  readonly sound: Sound;
  readonly voice: Voice;
  readonly music: Music;
  readonly stage: Stage;
  readonly home: Home;
}

function listen({ sound, voice, music, stage, home }: Heard, settings: Settings): void {
  sound.enabled = settings.sound === 'on';
  voice.enabled = settings.voice === 'on';
  music.enabled = settings.music === 'on';
  if (!voice.enabled) voice.hush();
  const rainy = (sound.rainy = settings.weather === 'rain');
  stage.outing.rain(rainy);
  home.rain(rainy);
}

function wireSettingsTo(table: Table, heard: Heard): void {
  listen(heard, table.settings);
  wireSettings({ ...table.settings }, (key, value) => {
    // 表單選項跟 Settings 一致，見 index.html
    table.settings = { ...table.settings, [key]: value };
    listen(heard, table.settings);
    save(table.snapshot());
  });
}

function runLoop(
  stage: Stage,
  controller: Controller,
  roam: Roam,
  update: (dt: number) => void,
): void {
  const frame = (time: number): void => {
    if (!document.hidden) {
      const dt = stage.render(time);
      if (controller.playing) {
        controller.placeTags();
        roam.tick();
        update(dt);
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** 都準備好了，開始鈕才能按 */
function wirePlay(resuming: boolean, start: () => void): void {
  const play = find('play') as HTMLButtonElement;
  play.disabled = false;
  play.textContent = resuming ? '繼續玩' : '開始玩';
  play.addEventListener('click', () => {
    closeSheet('title');
    document.body.classList.add('playing');
    start();
  });
}

async function boot(): Promise<void> {
  const [home] = await Promise.all([Home.load('livingRoom'), waitForFont(), fetchTeam()]);
  const atlas = await drawAtlas(ZODIAC);
  document.documentElement.style.setProperty('--cards', `url(${smallSprite(atlas)})`);
  const canvas = find('scene') as HTMLCanvasElement;
  const cards = new CardTable(atlas);
  const stage = new Stage(canvas, home, cards);
  await stage.gather();
  const saved = load();
  const table = new Table(saved, Math.random);
  const speaker = new Speaker(new Clips(index, fetchAudio));
  const sound = new Sound(speaker);
  const voice = new Voice(speaker);
  const music = new Music(speaker);
  const family = new Family(stage, voice);
  const controller = new Controller({ table, cards, stage, sound, family });
  const { roam, driving, update } = goWild({ stage, sound, family, controller });
  wireSheets();
  wireSettingsTo(table, { sound, voice, music, stage, home });
  wireTop(controller, roam);
  wireCanvas(canvas, stage, roam);
  wireStick((ahead, aside) => {
    driving.steer(ahead, aside);
  });
  wirePedals((ahead) => {
    driving.press(ahead);
  });
  controller.resize();
  runLoop(stage, controller, roam, update);
  wirePlay(saved !== null, () => {
    sound.unlock();
    music.start();
    stage.setMode('seat');
    stage.setHandVisible(true);
    controller.start();
    // 下載不到就看不到自己，其他照常
    stage.me.invite(loadLook()).catch(() => undefined);
  });
}

boot().catch((error: unknown) => {
  const reason = error instanceof Error ? error.message : String(error);
  find('play').textContent = '打不開';
  find('title-note').textContent =
    `這台裝置開不了 3D 畫面（${reason}）。請更新瀏覽器，或換一台手機試試。`;
});
