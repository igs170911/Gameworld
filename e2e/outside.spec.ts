import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { collectProblems, frames, open } from './helpers';

/** 手指往右拖這麼遠，轉頭 */
async function turn(page: Page, far: number): Promise<void> {
  await page.mouse.move(60, 200);
  await page.mouse.down();
  await page.mouse.move(60 + far, 200, { steps: 4 });
  await page.mouse.up();
  await frames(page, 25);
}

test('換衣服、走出大門，再回來坐下', async ({ page }) => {
  test.setTimeout(600_000);
  const problems = collectProblems(page);
  await open(page);
  await page.locator('#look').click();
  const talk = page.locator('#talk');
  const note = page.locator('#note');
  await expect(async () => {
    await page.locator('#act').click();
    await talk.getByRole('button', { name: '脫外套' }).click();
    const look = await page.evaluate(() => localStorage.getItem('laoshu-look'));
    expect(look).toContain('"tee"');
  }).toPass({ timeout: 60_000 });
  await frames(page, 60);
  // 大門在你背後：先轉過去，再點它，人會自己走過去
  for (let i = 0; i < 6; i++) await turn(page, 283);
  const leave = talk.getByRole('button', { name: '出門走走' });
  await expect(async () => {
    if (await talk.isVisible()) await talk.getByRole('button', { name: '算了' }).click();
    await page.mouse.click(195, 330);
    await expect(leave).toBeVisible({ timeout: 15_000 });
  }).toPass({ timeout: 90_000 });
  await leave.click();
  await expect(note).toHaveText(/到外面了/, { timeout: 120_000 });
  await expect(page.locator('body')).not.toHaveClass(/crossing/);
  await frames(page, 30);
  // 門口停著兩台機車：轉過去點它，走過去騎上去、按喇叭、催油門、下車
  await turn(page, 300);
  const ride = talk.getByRole('button', { name: '騎機車' });
  await page.mouse.click(100, 440);
  await expect(ride).toBeVisible({ timeout: 60_000 });
  await ride.click();
  await expect(page.locator('#pedals')).toBeVisible();
  await expect(page.locator('#poke')).toHaveText('下車');
  await page.locator('#honk').click();
  await page.keyboard.down('w');
  await frames(page, 30);
  await page.keyboard.up('w');
  await page.locator('#poke').click();
  await expect(page.locator('#pedals')).toBeHidden();
  // 到香腸攤跟老闆擲骰子，拿到香腸就吃掉
  await page.locator('#radar').click();
  await page.locator('#places').getByRole('button', { name: '香腸攤' }).click();
  await expect(note).toHaveText(/到香腸攤了/, { timeout: 120_000 });
  await expect(page.locator('body')).not.toHaveClass(/crossing/);
  const poke = page.locator('#poke');
  await expect(async () => {
    await expect(poke).toHaveText('香腸攤', { timeout: 10_000 });
    await poke.click();
    await talk.getByRole('button', { name: '跟老闆擲骰子' }).click();
    await expect(talk.getByRole('button', { name: '擲骰子' })).toBeVisible();
  }).toPass({ timeout: 60_000 });
  const again = talk.getByRole('button', { name: '再比一把' });
  await expect(async () => {
    if (!(await again.isVisible()))
      await talk.getByRole('button', { name: '擲骰子' }).click({ timeout: 2000 });
    await expect(again).toBeVisible({ timeout: 30_000 });
  }).toPass({ timeout: 240_000 });
  await talk.getByRole('button', { name: /吃香腸/ }).click();
  await expect(note).toHaveText(/好香/, { timeout: 60_000 });
  // 打開地圖，直接到鎮上另一個地方
  await page.locator('#radar').click();
  await page.locator('#places').getByRole('button', { name: '透天厝巷子' }).click();
  await expect(note).toHaveText(/到透天厝巷子了/, { timeout: 120_000 });
  await expect(page.locator('body')).not.toHaveClass(/crossing/);
  await frames(page, 30);
  await page.locator('#look').click();
  await expect(page.locator('.pick').first()).toBeVisible();
  expect(problems).toEqual([]);
});
