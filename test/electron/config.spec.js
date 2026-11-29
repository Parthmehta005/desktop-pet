import { test, expect } from '@playwright/test';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { launchApp, tempUserData } from './helpers.js';
import { defaultConfig } from '../../src/core/config.js';

async function openPet(userData) {
  const { app } = await launchApp({ userData });
  const page = await app.firstWindow();
  await page.locator('body[data-ready="true"]').waitFor({ state: 'attached' });
  return { app, page };
}

/**
 * The defaults, plus what the first run adds: a new hook token, and Mochi as a pet met
 * (it has just introduced itself).
 */
function expectDefaultsWithToken(saved) {
  expect(saved.hookToken).toMatch(/^[0-9a-f]{48}$/);
  expect(saved.metPets).toEqual(['cat']);
  expect({ ...saved, hookToken: '', metPets: [] }).toEqual(defaultConfig());
}

/** The first run is saved: the hook token is made and Mochi is remembered as met. */
const firstRunSaved = (app) => expect.poll(() => app.evaluate(() => {
  const { config } = globalThis.__desktopPet.state.store;
  return config.hookToken !== '' && config.metPets.includes('cat');
})).toBe(true);

test('first run writes config.json with the defaults (and a new hook token)', async () => {
  const userData = await tempUserData();
  const { app } = await openPet(userData);
  await firstRunSaved(app);
  await app.close();
  expectDefaultsWithToken(JSON.parse(await readFile(path.join(userData, 'config.json'), 'utf8')));
});

test('a corrupt config.json is moved aside and the pet still starts', async () => {
  const userData = await tempUserData();
  await writeFile(path.join(userData, 'config.json'), '{ definitely not json', 'utf8');
  const { app, page } = await openPet(userData);
  await expect(page.locator('.pet-view')).toHaveAttribute('data-pet', 'cat');
  await firstRunSaved(app);
  await app.close();
  const files = await readdir(userData);
  expect(files.some((f) => /^config\.corrupt-\d+\.json$/.test(f))).toBe(true);
  expectDefaultsWithToken(JSON.parse(await readFile(path.join(userData, 'config.json'), 'utf8')));
});

test('a pet change is applied live and survives a restart', async () => {
  const userData = await tempUserData();
  let { app, page } = await openPet(userData);
  const result = await app.evaluate(() => globalThis.__desktopPet.setConfig({ pet: 'penguin' }));
  expect(result.ok).toBe(true);
  await expect(page.locator('.pet-view')).toHaveAttribute('data-pet', 'penguin');
  await app.close();

  ({ app, page } = await openPet(userData));
  await expect(page.locator('.pet-view')).toHaveAttribute('data-pet', 'penguin');
  await app.close();
});

test('invalid changes are rejected and nothing changes', async () => {
  const { app, page } = await openPet(await tempUserData());
  const result = await app.evaluate(() => globalThis.__desktopPet.setConfig({ pet: 'dragon' }));
  expect(result.ok).toBe(false);
  expect(result.errors[0].key).toBe('pet');
  await expect(page.locator('.pet-view')).toHaveAttribute('data-pet', 'cat');
  await app.close();
});
