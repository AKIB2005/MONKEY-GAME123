import { test, expect } from '@playwright/test';

test('desktop menu, help, settings and guarded play transition', async ({ page }) => {
  const errors:string[]=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1440,height:900}); await page.goto('/?testmode');
  await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  expect(await page.evaluate(()=>[innerWidth,innerHeight])).toEqual([1440,900]);
  const menu=page.getByTestId('main-menu'); await expect(menu).toBeVisible();
  await expect(menu).toHaveClass(/is-ready/);
  await page.screenshot({path:'screenshots/phase3a-desktop.png'});
  const help=page.getByRole('button',{name:/HOW TO PLAY/}); await help.click();
  const dialog=page.getByRole('dialog'); await expect(dialog).toBeVisible(); await expect(dialog.getByText('JUNGLE GIFTS')).toBeVisible();
  await page.screenshot({path:'screenshots/phase3a-help.png', animations:'disabled'}); await page.keyboard.press('Escape'); await expect(dialog).toHaveCount(0); await expect(help).toBeFocused();
  await page.getByRole('button',{name:/SETTINGS/}).click(); await expect(dialog).toBeVisible();
  await page.screenshot({path:'screenshots/phase3a-settings.png', animations:'disabled'});
  const motion=dialog.getByRole('button',{name:'Reduced motion'}); await motion.click(); await expect(motion).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>localStorage.getItem('monkeyGame_reducedMotion'))).toBe('true');
  await motion.click(); await page.keyboard.press('Escape');
  const play=page.getByRole('button',{name:/PLAY NOW/}); await play.click(); await expect(play).toBeDisabled(); await page.screenshot({path:'screenshots/phase3a-transition.png'});
  await expect(page.locator('canvas')).toHaveAttribute('data-state','playing'); await expect(menu).toHaveCount(0);
  expect(await page.evaluate(()=>(window as any).__monkeyTest.player.jumps)).toBe(0); expect(errors).toEqual([]);
});

test('confirmation, persistent motion and mute preferences', async ({ page }) => {
  await page.goto('/'); await page.evaluate(()=>localStorage.setItem('monkeyGame_highScore','85')); await page.reload();
  await expect(page.getByText('PERSONAL BEST').locator('strong')).toContainText('85');
  await page.getByRole('button',{name:/SETTINGS/}).click(); const dialog=page.getByRole('dialog');
  await dialog.getByRole('button',{name:'RESET',exact:true}).click(); expect(await page.evaluate(()=>localStorage.getItem('monkeyGame_highScore'))).toBe('85');
  await dialog.getByRole('button',{name:'CONFIRM RESET'}).click(); expect(await page.evaluate(()=>localStorage.getItem('monkeyGame_highScore'))).toBe('0');
  await dialog.getByRole('button',{name:'Sound effects'}).click(); await dialog.getByRole('button',{name:'Reduced motion'}).click();
  await page.reload(); await page.getByRole('button',{name:/SETTINGS/}).click();
  await expect(page.getByRole('button',{name:'Sound effects'})).toHaveAttribute('aria-pressed','false');
  await expect(page.getByRole('button',{name:'Reduced motion'})).toHaveAttribute('aria-pressed','true');
});

for (const viewport of [{width:390,height:844,name:'portrait'}, {width:844,height:390,name:'landscape'}]) test(`mobile ${viewport.name} menu`, async ({ browser }) => {
  const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},hasTouch:true,isMobile:true}); const page=await context.newPage();
  await page.goto('http://127.0.0.1:5174/'); await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  expect(await page.evaluate(()=>[innerWidth,innerHeight])).toEqual([viewport.width,viewport.height]);
  await expect(page.getByRole('button',{name:/PLAY NOW/})).toBeVisible();
  await expect(page.getByTestId('main-menu')).toHaveClass(/is-ready/);
  await page.screenshot({path:`screenshots/phase3a-mobile-${viewport.name}.png`});
  await page.getByRole('button',{name:/HOW TO PLAY/}).tap(); await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button',{name:'Close'}).tap(); await page.getByRole('button',{name:/PLAY NOW/}).tap();
  await expect(page.locator('canvas')).toHaveAttribute('data-state','playing'); await context.close();
});

test('wide display fits and reduced-motion starts immediately', async ({ page }) => {
  await page.emulateMedia({reducedMotion:'reduce'}); await page.setViewportSize({width:1920,height:1080}); await page.goto('/');
  await expect(page.getByRole('button',{name:/PLAY NOW/})).toBeVisible(); expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(1920);
  await page.getByRole('button',{name:/PLAY NOW/}).click(); await expect(page.locator('canvas')).toHaveAttribute('data-state','playing');
});

test('return to menu and play again without accumulating controls', async ({ page }) => {
  await page.goto('/?testmode'); await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  for (let i=0; i<2; i++) {
    await page.getByRole('button',{name:/PLAY NOW/}).click(); await expect(page.locator('canvas')).toHaveAttribute('data-state','playing');
    await page.evaluate(() => { const g=(window as any).__monkeyTest; g.lives=1; g.stones.push({x:117,y:268,w:46,h:52,life:320}); });
    await expect(page.locator('canvas')).toHaveAttribute('data-state','gameover');
    await page.getByRole('button',{name:'Main menu'}).click(); await expect(page.getByTestId('main-menu')).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(1);
  }
});

test('dialogs contain keyboard focus and block gameplay input', async ({ page }) => {
  await page.goto('/?testmode');
  await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  for (const name of [/HOW TO PLAY/, /SETTINGS/]) {
    const opener = page.getByRole('button', { name });
    await opener.focus(); await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    const close = dialog.getByRole('button', { name: 'Close' });
    await expect(close).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.locator(':focus')).toHaveCount(1);
    await page.keyboard.press('Tab'); await expect(close).toBeFocused();
    await page.keyboard.press('Space');
    // Space activates the focused close button; reopen before testing game keys.
    await opener.click();
    await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowDown');
    await page.keyboard.press('p'); await page.keyboard.press('r');
    await expect(page.locator('canvas')).not.toHaveAttribute('data-state', 'playing');
    await page.keyboard.press('Escape'); await expect(opener).toBeFocused();
  }
});
