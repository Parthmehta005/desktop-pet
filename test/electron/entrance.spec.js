// The entrance in the app: a pet you haven't met runs in and introduces itself, once; the
// very first one also gives the hints. The pets you've met are kept in config.json.
import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { launchApp, tempUserData, writeConfig, readConfig, freePort } from './helpers.js';
import { defaultConfig } from '../../src/core/config.js';
import { FIRST_HINTS } from '../../src/renderer/controller.js';

async function open(userData) {
  const { app } = await launchApp({ userData });
  const page = await app.firstWindow();
  await page.locator('body[data-ready="true"]').waitFor({ state: 'attached' });
  return { app, page };
}
const snapshot = (page) => page.evaluate(() => window.__pet.controller.snapshot());
const bubble = (page) => page.locator('.pet-bubble');

test('after installing (or updating from 1.0.0) the pet runs in, says hi, gives the hints, and remembers', async () => {
  const userData = await tempUserData();
  // A settings file from 1.0.0 has no list of pets met.
  const old = { ...defaultConfig(), hookPort: await freePort() };
  delete old.metPets;
  await writeFile(path.join(userData, 'config.json'), JSON.stringify(old));
  const { app, page } = await open(userData);
  try {
    const start = await snapshot(page);
    expect(start.introducing).toBe(true);
    await expect(bubble(page)).toHaveText("Hi, I'm Mochi!", { timeout: 8000 });
    for (const hint of FIRST_HINTS) await expect(bubble(page)).toHaveText(hint, { timeout: 6000 });
    await expect.poll(async () => (await readConfig(userData)).metPets).toEqual(['cat']);
  } finally {
    await app.close();
  }

  // Next time it just says hi.
  const again = await open(userData);
  try {
    const s = await snapshot(again.page);
    expect(s.introducing).toBe(false);
    expect(s.entering).toBe(false);
    await expect(bubble(again.page)).toHaveText('Hi!');
  } finally {
    await again.app.close();
  }
});

test('a pet you have not met introduces itself, without the hints; one you have met does not', async () => {
  const userData = await tempUserData();
  await writeConfig(userData, { hookPort: await freePort(), metPets: ['cat'] });
  const { app, page } = await open(userData);
  try {
    expect((await snapshot(page)).introducing).toBe(false);
    await app.evaluate(() => globalThis.__desktopPet.setConfig({ pet: 'bee' }));
    await expect.poll(async () => (await snapshot(page)).entering).toBe(true);
    await expect(bubble(page)).toHaveText("Hi, I'm Hum!", { timeout: 8000 });
    await expect.poll(async () => (await snapshot(page)).introducing, { timeout: 6000 }).toBe(false);
    await expect.poll(async () => (await readConfig(userData)).metPets).toEqual(['cat', 'bee']);

    // Back to Mochi, already met: it just swaps in place.
    await app.evaluate(() => globalThis.__desktopPet.setConfig({ pet: 'cat' }));
    await expect.poll(async () => (await snapshot(page)).pet).toBe('cat');
    const s = await snapshot(page);
    expect(s.entering).toBe(false);
    expect(s.introducing).toBe(false);
  } finally {
    await app.close();
  }
});

test('only real pet ids from the pet window are remembered', async () => {
  const userData = await tempUserData();
  await writeConfig(userData, { hookPort: await freePort(), metPets: ['cat'] });
  const { app, page } = await open(userData);
  try {
    await page.evaluate(() => { window.desktopPet.metPet('dragon'); window.desktopPet.metPet(42); });
    await app.evaluate(({ ipcMain, BrowserWindow }) => {
      const other = new BrowserWindow({ show: false });
      ipcMain.emit('pet:met', { sender: other.webContents }, 'bat');
      other.destroy();
    });
    await page.waitForTimeout(300);
    expect((await readConfig(userData)).metPets).toEqual(['cat']);
    await page.evaluate(() => window.desktopPet.metPet('bat'));
    await expect.poll(async () => (await readConfig(userData)).metPets).toEqual(['cat', 'bat']);
  } finally {
    await app.close();
  }
});
