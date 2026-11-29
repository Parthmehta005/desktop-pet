// The pet's entrance: it runs in from the left edge, says hi by name, and (on a brand-new
// install) gives two hints, one bubble each.
import { test, expect } from '@playwright/test';
import { watchForErrors, openStage, snapshot } from './helpers.js';
import { FIRST_HINTS } from '../../src/renderer/controller.js';

const bubble = (page) => page.locator('.pet-bubble');
const send = (page, event) => page.evaluate((e) => window.__stage.controller.dispatch(e), event);

test('a new install: it runs in from the left, says hi by name, then gives the hints', async ({ page }) => {
  const errors = watchForErrors(page);
  await openStage(page, '?time=12:00&intro=1');
  const start = await snapshot(page);
  expect(start.entering).toBe(true);
  expect(start.x, 'starts off-screen').toBeLessThan(0);
  expect(start.facing).toBe(1);
  await expect(page.locator('.pet-view')).toHaveAttribute('data-moving', 'true');
  await expect(bubble(page), 'no bubble while running in').toBeHidden();

  await expect(bubble(page)).toHaveText("Hi, I'm Mochi!", { timeout: 8000 });
  const arrived = await snapshot(page);
  expect(arrived.entering).toBe(false);
  expect(arrived.x).toBeGreaterThanOrEqual(0.2 * arrived.width - 1);
  expect(arrived.x).toBeLessThanOrEqual(0.4 * arrived.width + 1);
  expect(arrived.mood, 'the greeting starts as it arrives').toBe('greeting');
  for (const hint of FIRST_HINTS) await expect(bubble(page)).toHaveText(hint, { timeout: 6000 });
  await expect.poll(async () => (await snapshot(page)).introducing, { timeout: 6000 }).toBe(false);
  expect(errors).toEqual([]);
});

test('"Introduce itself" works for every pet, with its own name', async ({ page }) => {
  await openStage(page, '?time=12:00&pet=bat');
  await expect.poll(async () => (await snapshot(page)).mood, { timeout: 6000 }).toBe('wander');
  await page.locator('button[data-action="intro"]').click();
  expect((await snapshot(page)).x).toBeLessThan(0);
  await expect(bubble(page)).toHaveText("Hi, I'm Mango!", { timeout: 8000 });
});

test('a mood that keeps the pet still cannot leave it stuck off-screen', async ({ page }) => {
  await openStage(page, '?time=12:00');
  await send(page, { type: 'app', process: 'Zoom', title: 'Zoom Meeting' });
  await page.evaluate(() => window.__stage.controller.introduce());
  await expect.poll(async () => (await snapshot(page)).entering, { timeout: 8000 }).toBe(false);
  expect((await snapshot(page)).x).toBeGreaterThanOrEqual(0);
});

test('something important cuts the hints short', async ({ page }) => {
  await openStage(page, '?time=12:00&intro=1');
  await expect(bubble(page)).toHaveText("Hi, I'm Mochi!", { timeout: 8000 });
  await send(page, { type: 'claude', hook: 'Notification', sessionId: 'a', notificationType: 'permission_prompt' });
  await expect(bubble(page)).toHaveText('Need you!');
  expect((await snapshot(page)).introducing).toBe(false);
  await page.waitForTimeout(4000);
  await expect(bubble(page)).not.toHaveText(FIRST_HINTS[0]);
});

test('picking the pet up as it runs in ends the run, and it still says hi', async ({ page }) => {
  await openStage(page, '?time=12:00&intro=1');
  await expect.poll(async () => (await snapshot(page)).x, { timeout: 4000 }).toBeGreaterThan(20);
  const box = await page.locator('.pet-actor .pet-view').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 30, box.y + box.height * 0.6 - 30, { steps: 5 });
  expect((await snapshot(page)).entering).toBe(false);
  await page.mouse.up();
  await expect(bubble(page)).toHaveText("Hi, I'm Mochi!", { timeout: 6000 });
});

test('it stands still while it gives its hints, so the bubbles stay on screen', async ({ page }) => {
  await openStage(page, '?time=12:00&intro=1');
  await expect(bubble(page)).toHaveText(FIRST_HINTS[0], { timeout: 12000 });
  const a = (await snapshot(page)).x;
  await page.waitForTimeout(1500);
  expect((await snapshot(page)).x).toBe(a);
  const box = await bubble(page).boundingBox();
  const stage = await page.locator('#strip').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(stage.x);
  expect(box.x + box.width).toBeLessThanOrEqual(stage.x + stage.width);
});
