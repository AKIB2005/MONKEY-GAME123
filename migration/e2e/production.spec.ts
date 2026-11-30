import { test, expect } from '@playwright/test';
test('built output loads its assets and starts without browser errors', async ({ page }) => {
  const errors: string[]=[]; page.on('pageerror', e=>errors.push(e.message)); page.on('console', m=>{if(m.type()==='error') errors.push(m.text());});
  const failed: string[]=[]; page.on('response',r=>{if(r.status()>=400) failed.push(`${r.status()} ${r.url()}`);});
  await page.goto('/'); await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  await page.keyboard.press('Space'); await expect(page.locator('canvas')).toHaveAttribute('data-state','playing');
  expect(errors).toEqual([]); expect(failed).toEqual([]);
  expect(await page.evaluate(() => '__monkeyTest' in window)).toBe(false);
});
