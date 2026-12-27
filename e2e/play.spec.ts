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

/** 等畫面真的畫了幾格：測試機很慢，等秒數不準 */
async function frames(page: Page, count: number): Promise<void> {
  await page.evaluate(async (left) => {
    for (let i = 0; i < left; i++) await new Promise(requestAnimationFrame);
  }, count);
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
  test.setTimeout(300_000);
  // 測試機一秒只畫幾格，走過去要等很久
  const problems = collectProblems(page);
  await open(page);
  await page.locator('#look').click();
  await expect(page.locator('#stick')).toBeVisible();
  await expect(page.locator('#bar')).toBeHidden();
  await page.keyboard.down('d');
  await page.waitForTimeout(1500);
  await page.keyboard.up('d');
  // 牆上掛滿東西：點一個地方，人會自己走過去摸
  const note = page.locator('#note');
  const talk = page.locator('#talk');
  await expect(async () => {
    for (const x of [130, 260]) {
      await page.mouse.click(x, 330);
      // 能拿的東西會先問要做什麼
      await expect(page.locator('#talk:not([hidden]), #note:not([hidden])').first()).toBeVisible({
        timeout: 30_000,
      });
      if (await talk.isVisible()) await talk.locator('.choices button').first().click();
      await expect(note).toBeVisible({ timeout: 10_000 });
    }
  }).toPass({ timeout: 200_000 });
  await page.locator('#open-settings').click();
  await page.locator('label:has(#voice-off)').click();
  await expect(page.locator('#voice-off')).toBeChecked();
  await page.locator('#close-settings').click();
  await page.locator('#look').click();
  await expect(page.locator('#bar')).toBeVisible();
  await expect(page.locator('.pick').first()).toBeVisible();
  expect(problems).toEqual([]);
});

test('走動時跳、蹲下、做動作，再偷一把瓜子', async ({ page }) => {
  test.setTimeout(300_000);
  const problems = collectProblems(page);
  await open(page);
  await page.locator('#look').click();
  // 蹲下再站起來，跳完才能做下一個動作
  await page.locator('#crouch').click();
  await page.locator('#crouch').click();
  await page.locator('#jump').click();
  await frames(page, 60);
  const talk = page.locator('#talk');
  await page.locator('#act').click();
  await talk.getByRole('button', { name: '揮手' }).click();
  await expect(talk).toBeHidden();
  // 點阿舅，人會自己走過去
  const note = page.locator('#note');
  const steal = talk.getByRole('button', { name: '偷拿瓜子' });
  await frames(page, 120);
  await page.mouse.click(237, 420);
  await expect(steal).toBeVisible({ timeout: 150_000 });
  await steal.click();
  await expect(note).toHaveText(/瓜子/);
  expect(problems).toEqual([]);
});

test('拿鞭炮丟出去、揮拳，惹火全家再坐回去打牌', async ({ page }) => {
  test.setTimeout(300_000);
  const problems = collectProblems(page);
  await open(page);
  await page.locator('#look').click();
  const talk = page.locator('#talk');
  const act = async (name: string): Promise<void> => {
    await page.locator('#act').click();
    await talk.getByRole('button', { name }).click();
  };
  const toss = page.locator('#throw');
  await expect(async () => {
    await act('放鞭炮');
    await expect(toss).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 60_000 });
  await frames(page, 60);
  await toss.click();
  await expect(toss).toBeHidden({ timeout: 60_000 });
  // 炸翻東西，全家都生氣了
  await expect(page.locator('#stars')).toHaveText(/★/, { timeout: 60_000 });
  await page.locator('#hit').click();
  await frames(page, 60);
  await expect(async () => {
    // 被打趴的時候要等一下才能動
    if (await page.locator('#verdict').isVisible()) await frames(page, 90);
    await page.locator('#look').click();
    await expect(page.locator('#bar')).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 120_000 });
  await expect(page.locator('.pick').first()).toBeVisible();
  await expect(page.locator('#street')).toBeHidden();
  expect(problems).toEqual([]);
});

test('換衣服、走出大門，再回來坐下', async ({ page }) => {
  test.setTimeout(300_000);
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
  await page.keyboard.down('w');
  await frames(page, 40);
  await page.keyboard.up('w');
  await page.locator('#look').click();
  await expect(page.locator('.pick').first()).toBeVisible();
  expect(problems).toEqual([]);
});
