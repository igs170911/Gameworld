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
  test.setTimeout(420_000);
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
  // 大門在你背後：轉過去，再點它，人會自己走過去
  const leave = talk.getByRole('button', { name: '出門走走' });
  await expect(async () => {
    if (await talk.isVisible()) await talk.getByRole('button', { name: '算了' }).click();
    await page.mouse.move(60, 200);
    await page.mouse.down();
    await page.mouse.move(180, 200, { steps: 4 });
    await page.mouse.up();
    await frames(page, 25);
    await page.mouse.click(195, 330);
    await expect(leave).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 200_000 });
  await leave.click();
  await expect(note).toHaveText(/到外面了/, { timeout: 120_000 });
  await expect(page.locator('body')).not.toHaveClass(/crossing/);
  await frames(page, 30);
  // 門口停著兩台機車：轉過去點它，走過去騎上去、按喇叭、催油門、下車
  for (let i = 0; i < 4; i++) await turn(page, 260);
  const ride = talk.getByRole('button', { name: '騎機車' });
  await expect(async () => {
    if (await talk.isVisible()) await talk.getByRole('button', { name: '算了' }).click();
    await turn(page, 60);
    await page.mouse.click(195, 456);
    await expect(ride).toBeVisible({ timeout: 12_000 });
  }).toPass({ timeout: 120_000 });
  await ride.click();
  await expect(page.locator('#pedals')).toBeVisible();
  await expect(page.locator('#poke')).toHaveText('下車');
  await page.locator('#honk').click();
  await page.keyboard.down('w');
  await frames(page, 30);
  await page.keyboard.up('w');
  await page.locator('#poke').click();
  await expect(page.locator('#pedals')).toBeHidden();
  await page.locator('#look').click();
  await expect(page.locator('.pick').first()).toBeVisible();
  expect(problems).toEqual([]);
});
