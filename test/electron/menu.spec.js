// Right-clicking the pet opens the tray icon's menu. In test mode the menu isn't popped
// up; the main process records what it would have shown, and how it would have opened.
import { test, expect } from '@playwright/test';
import { launchApp } from './helpers.js';

let app;
let page;

test.beforeEach(async () => {
  ({ app } = await launchApp());
  page = await app.firstWindow();
  await page.locator('body[data-ready="true"]').waitFor({ state: 'attached' });
  // A meeting keeps the pet still, so the pointer can find it.
  await page.evaluate(() => window.__pet.controller.dispatch({ type: 'app', process: 'Zoom', title: 'Zoom Meeting' }));
});
test.afterEach(async () => { await app?.close(); });

const menuCalls = () => app.evaluate(() => globalThis.__desktopPet.state.petMenuCalls);
const trayLabels = () => app.evaluate(() => globalThis.__desktopPet.trayMenu().map((m) => m.label ?? '---'));

async function petPoint() {
  const box = await page.locator('.pet-actor .pet-view').boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height * 0.6 };
}

test('right-clicking the pet opens the same menu as the tray icon', async () => {
  const at = await petPoint();
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await expect.poll(async () => (await menuCalls()).length).toBe(1);
  const [call] = await menuCalls();
  expect(call.labels).toEqual(await trayLabels());
  expect(call.labels).toEqual(expect.arrayContaining(['Pet', 'Pause reactions', 'Settings...', 'Quit Desktop Pet']));
  const platform = await app.evaluate(() => process.platform);
  expect(call.via, 'through the tray icon on Windows').toBe(platform === 'win32' ? 'tray' : 'window');
});

test('a right-click neither pets the pet nor picks it up', async () => {
  const at = await petPoint();
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await expect.poll(async () => (await menuCalls()).length).toBe(1);
  const s = await page.evaluate(() => window.__pet.controller.snapshot());
  expect(s.history).not.toContain('petted');
  expect(s.dragging).toBe(false);
  expect(s.lift).toBe(0);
  expect(await app.evaluate(() => globalThis.__desktopPet.state.petWindow.lifted)).toBe(false);
  // A left click still pets it.
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await page.evaluate(() => window.__pet.controller.snapshot())).history).toContain('petted');
  expect(await menuCalls()).toHaveLength(1);
});

test('a right-click away from the pet opens nothing', async () => {
  const at = await petPoint();
  const width = page.viewportSize()?.width ?? 800;
  await page.mouse.click(at.x > width / 2 ? 5 : width - 5, 5, { button: 'right' });
  await page.waitForTimeout(300);
  expect(await menuCalls()).toEqual([]);
});

test('only the pet window can ask for the menu', async () => {
  await app.evaluate(({ ipcMain, BrowserWindow }) => {
    const other = new BrowserWindow({ show: false });
    ipcMain.emit('pet:open-menu', { sender: other.webContents });
    other.destroy();
  });
  await page.waitForTimeout(200);
  expect(await menuCalls()).toEqual([]);
  await page.evaluate(() => window.desktopPet.openMenu());
  await expect.poll(async () => (await menuCalls()).length).toBe(1);
});
