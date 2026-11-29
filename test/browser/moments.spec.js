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

test('the pet moves while chasing the butterfly or the ball, and sits still to look around', async ({ page }) => {
  await ready(page);
  const moved = async (kind) => {
    await page.locator(`button[data-action="moment-${kind}"]`).click();
    await expect(page.locator('.pet-view')).toHaveAttribute('data-state', kind);
    const a = (await snapshot(page)).x;
    await page.waitForTimeout(1200);
    const b = (await snapshot(page)).x;
    return Math.abs(b - a);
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
