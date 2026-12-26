import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

/** 照提示打：能胡能吃就按，不然按提示再丟 */
async function takeTurn(page: Page): Promise<void> {
  const action = page.locator('#actions button').first();
  if (await action.isVisible()) await action.click({ timeout: 2000 }).catch(() => undefined);
}

test('在手機尺寸打完一整局，沒有任何錯誤', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('Failed to load resource')) {
      problems.push(message.text());
    }
  });
  await page.goto('/');
  await page.locator('#play:not([disabled])').click({ timeout: 60_000 });
  await expect(page.locator('.pick')).toHaveCount(14);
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
