import { test, expect } from '@playwright/test';

test('power-up collisions and stacked combo scoring in a running Phaser scene', async ({ page }) => {
  await page.goto('/?testmode'); await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('canvas')).toHaveAttribute('data-state','playing');
  await page.evaluate(() => { const g=(window as any).__monkeyTest; g.nextFood=g.nextStone=g.nextPower=100000; });
  for (const type of ['shield','magnet','x2','heart']) {
    await page.evaluate(type => { const g=(window as any).__monkeyTest; if(type==='heart') g.lives=2; g.powerups.push({type,x:116,y:280,bob:0}); },type);
    await expect.poll(() => page.evaluate(type => { const g=(window as any).__monkeyTest; return type==='heart' ? g.lives===3 : type==='shield' ? g.shield : g[type]>0; },type)).toBe(true);
  }
  await page.evaluate(() => { const g=(window as any).__monkeyTest; g.combo=4; g.comboTimer=100; g.foods.push({x:116,y:280,w:58,h:58,bunch:true,bob:0,life:320}); });
  await expect.poll(() => page.evaluate(() => (window as any).__monkeyTest.score)).toBe(20);
  await page.evaluate(() => { const g=(window as any).__monkeyTest; g.stones.push({x:117,y:268,w:46,h:52,life:320}); });
  await expect.poll(() => page.evaluate(() => (window as any).__monkeyTest.shield)).toBe(false);
  expect(await page.evaluate(() => (window as any).__monkeyTest.lives)).toBe(3);
});

test('stored preferences, reload and focus-loss pause', async ({ page }) => {
  await page.goto('/?testmode'); await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('canvas')).toHaveAttribute('data-state','playing');
  await page.evaluate(() => { const g=(window as any).__monkeyTest; g.score=123; g.lives=1; g.nextFood=g.nextStone=g.nextPower=100000; g.stones.push({x:117,y:268,w:46,h:52,life:320}); });
  await expect(page.locator('canvas')).toHaveAttribute('data-state','gameover');
  await page.getByRole('button',{name:'Mute sound'}).click();
  await page.reload(); await expect(page.getByText('PERSONAL BEST').locator('strong')).toContainText('123');
  await expect(page.getByRole('button',{name:'Unmute sound'})).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  await page.keyboard.press('Space'); await expect(page.locator('canvas')).toHaveAttribute('data-state','playing'); await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.getByRole('button',{name:'Resume game'})).toBeVisible();
});

for (const width of [360,375,390,768,1024,1280,1440]) test(`layout fits ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: width < 600 ? 800 : 900 }); await page.goto('/');
  await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  const metrics = await page.evaluate(() => ({ width:innerWidth, overflow:document.documentElement.scrollWidth, buttons:[...document.querySelectorAll('button')].map(b=>({w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height})) }));
  expect(metrics.width).toBe(width); expect(metrics.overflow).toBeLessThanOrEqual(width);
  for (const button of metrics.buttons) { expect(button.w).toBeGreaterThanOrEqual(44); expect(button.h).toBeGreaterThanOrEqual(44); }
});

test('reduced motion, keyboard focus and mobile tap start', async ({ browser }) => {
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const page=await context.newPage(); await page.goto('http://127.0.0.1:5174/?testmode');
  await expect(page.locator('canvas[data-ready="true"]')).toBeVisible(); await page.locator('canvas').tap();
  await expect(page.locator('canvas')).toHaveAttribute('data-state','playing');
  expect(await page.evaluate(() => (window as any).__monkeyTest.player.jumps)).toBe(0);
  await page.locator('canvas').tap(); await expect.poll(() => page.evaluate(() => (window as any).__monkeyTest.player.jumps)).toBeGreaterThan(0);
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  await page.keyboard.press('Tab'); await expect(page.getByRole('button',{name:'Pause game'})).toBeFocused();
  await context.close();
});

test('mobile downward swipe ducks', async ({ browser }) => {
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage(); await page.goto('http://127.0.0.1:5174/?testmode');
  const canvas=page.locator('canvas[data-ready="true"]'); await expect(canvas).toBeVisible(); await canvas.tap(); await expect(canvas).toHaveAttribute('data-state','playing');
  const rect=await canvas.boundingBox(); if (!rect) throw new Error('missing canvas bounds');
  const cdp=await context.newCDPSession(page), x=rect.x+rect.width/2, y=rect.y+rect.height/4;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+60}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect.poll(() => page.evaluate(() => (window as any).__monkeyTest.duckTimer)).toBeGreaterThan(0);
  await cdp.detach(); await context.close();
});

test('landscape controls, focus indicator and fullscreen', async ({ page }) => {
  await page.setViewportSize({width:844,height:390}); await page.goto('/'); await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(844);
  await page.keyboard.press('Space'); await expect(page.locator('canvas')).toHaveAttribute('data-state','playing');
  await page.keyboard.press('Tab'); const pause=page.getByRole('button',{name:'Pause game'}); await expect(pause).toBeFocused();
  expect(await pause.evaluate(el=>getComputedStyle(el).outlineStyle)).not.toBe('none');
  await page.getByRole('button',{name:'Toggle fullscreen'}).click();
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await expect(page.getByRole('button',{name:'Toggle fullscreen'})).toBeVisible();
  await page.keyboard.press('f'); await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
});

test('resource sample across repeated restarts', async ({ page, context }) => {
  test.setTimeout(35000); await page.goto('/?testmode'); await expect(page.locator('canvas[data-ready="true"]')).toBeVisible();
  await page.keyboard.press('Space'); await expect(page.locator('canvas')).toHaveAttribute('data-state','playing'); const cdp=await context.newCDPSession(page); await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.collectGarbage'); const before=await cdp.send('Performance.getMetrics');
  for(let i=0;i<50;i++) await page.keyboard.press('r');
  await page.waitForTimeout(12000); await cdp.send('HeapProfiler.collectGarbage'); const after=await cdp.send('Performance.getMetrics');
  const value=(metrics: {name:string;value:number}[],name:string) => metrics.find(m=>m.name===name)?.value;
  console.log('resource sample',JSON.stringify({beforeHeap:value(before.metrics,'JSHeapUsedSize'),afterHeap:value(after.metrics,'JSHeapUsedSize'),beforeNodes:value(before.metrics,'Nodes'),afterNodes:value(after.metrics,'Nodes')}));
  await expect(page.locator('canvas')).toHaveCount(1); await cdp.detach();
});
