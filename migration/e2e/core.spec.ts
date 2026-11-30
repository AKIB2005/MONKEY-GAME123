import { test, expect } from '@playwright/test';

test('desktop keyboard, pause and mute preference', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  expect(await page.evaluate(() => [innerWidth, innerHeight])).toEqual([1280, 800]);
  await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('canvas')).toHaveAttribute('data-state', 'playing');
  await page.keyboard.press('p');
  await expect(page.getByRole('button', { name: 'Resume game' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume game' }).click();
  await expect(page.getByRole('button', { name: 'Pause game' })).toBeVisible();
  await page.getByRole('button', { name: 'Mute sound' }).click();
  await expect(page.getByRole('button', { name: 'Unmute sound' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('monkeyGame_muted'))).toBe('true');
  const measurement = await page.evaluate(() => new Promise<{frames: number; elapsed: number}>(resolve => {
    const start = performance.now(); let frames = 0;
    function sample(now: number) { frames++; if (now - start >= 2000) resolve({ frames, elapsed: now - start }); else requestAnimationFrame(sample); }
    requestAnimationFrame(sample);
  }));
  console.log('desktop frame sample', JSON.stringify(measurement));
  await page.screenshot({ path: 'test-results/desktop.png' });
  expect(errors).toEqual([]);
});

test('mobile canvas and controls fit and touch can start', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const page = await context.newPage(); await page.goto('http://127.0.0.1:5174/');
  expect(await page.evaluate(() => [innerWidth, innerHeight])).toEqual([375, 812]);
  await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  await page.locator('canvas').tap();
  await page.getByRole('button', { name: 'Pause game' }).click();
  await expect(page.getByRole('button', { name: 'Resume game' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.screenshot({ path: 'test-results/mobile.png' }); await context.close();
});

test('repeated pause, resume and restart remain responsive during a sustained run', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/'); await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('canvas')).toHaveAttribute('data-state', 'playing');
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('p'); await expect(page.getByRole('button', { name: 'Resume game' })).toBeVisible();
    await page.keyboard.press('p'); await expect(page.getByRole('button', { name: 'Pause game' })).toBeVisible();
    await page.keyboard.press('r');
  }
  const profile = await page.evaluate(() => new Promise<{ frames: number; elapsed: number }>(resolve => {
    const start = performance.now(); let frames = 0;
    function tick(now: number) { frames++; if (now - start >= 12000) resolve({ frames, elapsed: now - start }); else requestAnimationFrame(tick); }
    requestAnimationFrame(tick);
  }));
  console.log('sustained frame sample after 20 restarts', JSON.stringify(profile));
  expect(errors).toEqual([]); await expect(page.locator('canvas')).toHaveCount(1);
});

test('title and game-over panels render and restart', async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1280, height: 800 }); await page.goto('/');
  const canvas = page.locator('canvas[data-ready="true"]'); await expect(canvas).toBeVisible();
  expect(await page.evaluate(() => [innerWidth, innerHeight])).toEqual([1280, 800]);
  await page.screenshot({ path: 'test-results/title.png' });
  await page.keyboard.press('Space');
  await expect(canvas).toHaveAttribute('data-state', 'gameover', { timeout: 50000 });
  await page.screenshot({ path: 'test-results/gameover.png' });
  await page.keyboard.press('r'); await expect(canvas).toHaveAttribute('data-state', 'playing');
});
