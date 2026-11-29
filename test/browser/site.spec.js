// The download page (site/): a live pet on a pretend taskbar, the download button, cards
// of live pets, and nothing loaded from anywhere else. Served at /site/ by the preview
// server, with the app's code under ./src/ as when it's published.
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { watchForErrors } from './helpers.js';
import { buildSite } from '../../scripts/build-site.js';

const SETUP = 'https://github.com/Parthmehta005/desktop-pet/releases/latest/download/DesktopPet-Setup.exe';
// Visitors' browsers, named explicitly: the test project's own device says Windows.
const BROWSERS = {
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
};

async function openSite(page) {
  await page.goto('/site/');
  await page.locator('body[data-ready="true"]').waitFor({ state: 'attached' });
}
const snapshot = (page) => page.evaluate(() => window.__site.controller.snapshot());

test('the page loads cleanly, from this site only, and the pet runs in and says hi', async ({ page, baseURL }) => {
  const errors = watchForErrors(page);
  const elsewhere = [];
  page.on('request', (req) => { if (!req.url().startsWith(baseURL)) elsewhere.push(req.url()); });
  await openSite(page);
  expect((await snapshot(page)).introducing).toBe(true);
  await expect(page.locator('.desk .pet-bubble')).toHaveText("Hi, I'm Mochi!", { timeout: 8000 });
  await expect(page.locator('h1')).toHaveText('A tiny friend for your taskbar');
  expect(errors).toEqual([]);
  expect(elsewhere, 'no fonts, trackers or anything else from other sites').toEqual([]);
});

test('the download button gets the latest installer, and every version is linked', async ({ page }) => {
  await openSite(page);
  await expect(page.locator('#download')).toHaveAttribute('href', SETUP);
  await expect(page.locator('#download')).toHaveText('Download for Windows');
  await expect(page.getByRole('link', { name: 'All versions' })).toHaveAttribute('href', 'https://github.com/Parthmehta005/desktop-pet/releases');
});

test('the demo pet can be petted, and the chooser swaps in each pet by name', async ({ page }) => {
  await openSite(page);
  await expect.poll(async () => (await snapshot(page)).introducing, { timeout: 10_000 }).toBe(false);
  const box = await page.locator('.desk .pet-actor .pet-view').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.6);
  await expect.poll(async () => (await snapshot(page)).history).toContain('petted');

  const buttons = page.locator('#chooser button');
  await expect(buttons).toHaveCount(5);
  await buttons.filter({ hasText: 'Hum' }).click();
  await expect(buttons.filter({ hasText: 'Hum' })).toHaveAttribute('aria-pressed', 'true');
  await expect(buttons.filter({ hasText: 'Mochi' })).toHaveAttribute('aria-pressed', 'false');
  expect((await snapshot(page)).pet).toBe('bee');
  await expect(page.locator('.desk .pet-bubble')).toHaveText("Hi, I'm Hum!", { timeout: 8000 });
});

test('each card shows a live pet in the state it describes, and nothing else does', async ({ page }) => {
  await openSite(page);
  const cards = page.locator('.card');
  await expect(cards).toHaveCount(6);
  for (const card of await cards.all()) {
    const state = await card.getAttribute('data-state');
    await expect(card.locator('.pet-view')).toHaveCount(1);
    await expect(card.locator('.pet-view')).toHaveAttribute('data-state', state);
  }
  await expect(page.locator('.claude-pet .pet-view')).toHaveAttribute('data-state', 'alert');
  // Pets only where they belong: the demo, five chooser buttons, six cards, Claude Code.
  await expect(page.locator('.pet-view')).toHaveCount(1 + 5 + 6 + 1);
});

test('on a phone it fits the screen, with the download button near the top', async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, userAgent: BROWSERS.iphone, isMobile: true, hasTouch: true, baseURL,
  });
  await openSite(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0);
  const button = await page.locator('#download').boundingBox();
  expect(button.y + button.height).toBeLessThan(844);
  await expect(page.locator('#not-windows'), 'a phone is told the app is for Windows').toBeVisible();
  await page.close();
});

test('only visitors who are not on Windows are told the app is for Windows', async ({ browser, baseURL }) => {
  for (const [name, shown] of [['windows', false], ['iphone', true], ['mac', true]]) {
    const page = await browser.newPage({ userAgent: BROWSERS[name], baseURL });
    await openSite(page);
    await expect(page.locator('#not-windows'), name)[shown ? 'toBeVisible' : 'toBeHidden']();
    await page.close();
  }
});

test('the page schedules idle moments for its demo pet', async ({ page }) => {
  await openSite(page);
  await expect.poll(async () => (await snapshot(page)).nextIdleMomentIn, { timeout: 15_000 }).not.toBeNull();
});

// What's published is the build (scripts/build-site.js), not site/ itself: serve that build
// from a folder under another origin, the way GitHub Pages will, and check it all works.
test('the built page works on its own, served from a folder like GitHub Pages', async ({ page }, testInfo) => {
  const out = testInfo.outputPath('site');
  const written = await buildSite(out);
  const origin = 'https://pages.example';
  const notBuilt = [];
  const elsewhere = [];
  page.on('request', (req) => { if (!req.url().startsWith(`${origin}/desktop-pet/`)) elsewhere.push(req.url()); });
  await page.route(`${origin}/**`, (route) => {
    const rel = new URL(route.request().url()).pathname.replace(/^\/desktop-pet\//, '') || 'index.html';
    if (!written.includes(rel)) {
      notBuilt.push(rel);
      return route.fulfill({ status: 404, body: 'Not found' });
    }
    return route.fulfill({ path: path.join(out, ...rel.split('/')) });
  });
  const errors = watchForErrors(page);
  await page.goto(`${origin}/desktop-pet/`);
  await page.locator('body[data-ready="true"]').waitFor({ state: 'attached' });
  await expect(page.locator('.desk .pet-bubble')).toHaveText("Hi, I'm Mochi!", { timeout: 8000 });
  await expect(page.locator('.pet-view')).toHaveCount(1 + 5 + 6 + 1);
  expect(await page.evaluate(() => [...document.styleSheets].every((s) => s.cssRules.length > 0)),
    'every stylesheet loaded').toBe(true);
  expect(notBuilt, 'everything the page asks for was built').toEqual([]);
  expect(elsewhere).toEqual([]);
  expect(errors).toEqual([]);
});
