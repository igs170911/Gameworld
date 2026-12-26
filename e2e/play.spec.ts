import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

/** 照提示打：能胡能吃就按，不然按提示再丟 */
async function takeTurn(page: Page): Promise<void> {
  const action = page.locator('#actions button').first();
  if (await action.isVisible()) await action.click({ timeout: 8000 }).catch(() => undefined);
}

function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('Failed to load resource')) {
      problems.push(message.text());
    }
  });
  return problems;
}

async function open(page: Page): Promise<void> {
  await page.goto('/');
  await page.locator('#play:not([disabled])').click({ timeout: 60_000 });
  await expect(page.locator('.pick')).toHaveCount(14);
}

test('在手機尺寸打完一整局，沒有任何錯誤', async ({ page }) => {
  const problems = collectProblems(page);
  await open(page);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(390);
  await page.locator('#open-settings').click();
  await page.locator('label:has(#pace-fast)').click();
  await page.locator('#close-settings').click();
  const result = page.locator('#result');
  await expect(async () => {
    await takeTurn(page);
    await expect(result).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 150_000, intervals: [100] });
  await page.locator('#next-round').click();
  await expect(page.locator('.pick').first()).toBeVisible();
  expect(problems).toEqual([]);
});

test('坐著跟家人聊天，換話題，再結束', async ({ page }) => {
  const problems = collectProblems(page);
  await open(page);
  const talk = page.locator('#talk');
  await expect(async () => {
    // 阿嬤坐在正對面
    await page.mouse.click(195, 200);
    await expect(talk).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 30_000 });
  const choices = talk.locator('.choices button');
  await expect(choices).toHaveCount(4);
  const before = await choices.allTextContents();
  await talk.getByRole('button', { name: '換話題' }).click();
  expect(await choices.allTextContents()).not.toEqual(before);
  await choices.first().click();
  await expect(page.locator('#say-2')).toBeVisible();
  await talk.getByRole('button', { name: '不聊了' }).click();
  await expect(talk).toBeHidden();
  expect(problems).toEqual([]);
});

test('站起來、走動、摸東西、關掉說話聲音，再坐回來', async ({ page }) => {
  const problems = collectProblems(page);
  await open(page);
  await page.locator('#look').click();
  await expect(page.locator('#stick')).toBeVisible();
  await expect(page.locator('#bar')).toBeHidden();
  await page.keyboard.down('d');
  await page.waitForTimeout(1500);
  await page.keyboard.up('d');
  // 往上看牆壁，再從左到右點過去，一定會點到掛在牆上的東西
  const note = page.locator('#note');
  await expect(async () => {
    for (const x of [60, 130, 200, 270, 340]) await page.mouse.click(x, 330);
    await expect(note).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 30_000 });
  await page.locator('#open-settings').click();
  await page.locator('label:has(#voice-off)').click();
  await expect(page.locator('#voice-off')).toBeChecked();
  await page.locator('#close-settings').click();
  await page.locator('#look').click();
  await expect(page.locator('#bar')).toBeVisible();
  await expect(page.locator('.pick').first()).toBeVisible();
  expect(problems).toEqual([]);
});
