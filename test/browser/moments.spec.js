// Idle moments in the preview: a butterfly, a ball, and looking around.
import { test, expect } from '@playwright/test';
import { watchForErrors, openStage, snapshot } from './helpers.js';

async function ready(page) {
  await openStage(page, '?time=12:00');
  await expect.poll(async () => (await snapshot(page)).mood, { timeout: 6000 }).toBe('wander');
}

for (const [kind, prop] of [['butterfly', '.prop-butterfly'], ['ball', '.prop-ball'], ['looking-around', null]]) {
  test(`${kind}: the button starts it, with its look, and no bubble`, async ({ page }) => {
    const errors = watchForErrors(page);
    await ready(page);
    await page.locator(`button[data-action="moment-${kind}"]`).click();
    await expect(page.locator('.pet-view')).toHaveAttribute('data-state', kind);
    if (prop) await expect(page.locator(`.pet-view ${prop}`)).toBeVisible();
    await expect(page.locator('.pet-bubble')).toBeHidden();
    expect(errors).toEqual([]);
  });
}

// How far the pet walks in `ms`, counting every frame's step. Where it ends up isn't
// enough: near the end of the stage it turns around, and can end up close to where it began.
const travelled = (page, ms) => page.evaluate((ms) => new Promise((resolve) => {
  const { controller } = window.__stage;
  let last = controller.snapshot().x;
  let total = 0;
  const end = performance.now() + ms;
  const step = () => {
    const { x } = controller.snapshot();
    total += Math.abs(x - last);
    last = x;
    if (performance.now() < end) requestAnimationFrame(step);
    else resolve(total);
  };
  requestAnimationFrame(step);
}), ms);

test('the pet moves while chasing the butterfly or the ball, and sits still to look around', async ({ page }) => {
  await ready(page);
  const moved = async (kind) => {
    await page.locator(`button[data-action="moment-${kind}"]`).click();
    await expect(page.locator('.pet-view')).toHaveAttribute('data-state', kind);
    return travelled(page, 1200);
  };
  expect(await moved('ball')).toBeGreaterThan(10);
  await expect.poll(async () => (await snapshot(page)).mood, { timeout: 10_000 }).toBe('wander');
  expect(await moved('looking-around')).toBe(0);
});

test('anything else comes first: a moment button while the pet works does nothing', async ({ page }) => {
  await ready(page);
  await page.evaluate(() => window.__stage.controller.dispatch({ type: 'claude', hook: 'PreToolUse', sessionId: 'a' }));
  await page.locator('button[data-action="moment-ball"]').click();
  await expect(page.locator('.pet-view')).toHaveAttribute('data-state', 'working');
  expect((await snapshot(page)).history).not.toContain('ball');
});

// With the stage's clock at 600x, 3 to 5 minutes of wandering pass in under a second.
async function fast(page, query = '') {
  await openStage(page, `?time=12:00&speed=600${query}`);
}
const IDLE = ['butterfly', 'ball', 'looking-around'];
const hadMoment = async (page) => (await snapshot(page)).history.some((m) => IDLE.includes(m));

test('the pet has idle moments on its own after a few minutes of wandering', async ({ page }) => {
  await fast(page);
  await expect.poll(async () => {
    const s = await snapshot(page);
    return s.nextIdleMomentIn;
  }, { timeout: 6000 }).not.toBeNull();
  const due = (await snapshot(page)).nextIdleMomentIn;
  expect(due).toBeGreaterThan(0);
  expect(due).toBeLessThanOrEqual(5 * 60_000);
  await expect.poll(() => hadMoment(page), { timeout: 15_000 }).toBe(true);
});

test('with idle moments off, or in a meeting, none happen', async ({ page }) => {
  await fast(page);
  await page.evaluate(() => window.__stage.controller.setConfig({ idleMoments: false }));
  const start = (await snapshot(page)).history.length;
  await page.waitForTimeout(3000);
  const s = await snapshot(page);
  expect(s.nextIdleMomentIn).toBeNull();
  expect(s.history.slice(start).some((m) => IDLE.includes(m))).toBe(false);

  await page.evaluate(() => window.__stage.controller.setConfig({ idleMoments: true }));
  await page.evaluate(() => window.__stage.controller.dispatch({ type: 'app', process: 'Zoom', title: 'Zoom Meeting' }));
  await page.waitForTimeout(2000);
  expect((await snapshot(page)).nextIdleMomentIn, 'not counting in a meeting').toBeNull();
});
