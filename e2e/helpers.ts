import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

export function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('Failed to load resource')) {
      problems.push(message.text());
    }
  });
  return problems;
}

/** 等畫面真的畫了幾格：測試機很慢，等秒數不準 */
export async function frames(page: Page, count: number): Promise<void> {
  await page.evaluate(async (left) => {
    for (let i = 0; i < left; i++) await new Promise(requestAnimationFrame);
  }, count);
}

export async function open(page: Page): Promise<void> {
  await page.goto('/');
  await page.locator('#play:not([disabled])').click({ timeout: 60_000 });
  await expect(page.locator('.pick')).toHaveCount(14);
}
