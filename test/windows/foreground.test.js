// Windows only (CI's Windows job runs `node --test test/windows/foreground.test.js`): the real foreground
// and battery monitor script starts under the real PowerShell and prints both kinds of
// line. On failure it shows what PowerShell printed to stderr, e.g. C# compiler errors.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { SCRIPT_PATH, powerShellArgs, parseForegroundLine, parseBatteryLine } from '../../src/main/sources/app-monitor.js';

// On a fresh CI machine the first start took 13.4s; allow 30s.
test('the PowerShell monitor reports the foreground window and the battery within 30s', { timeout: 45_000 }, async () => {
  assert.equal(process.platform, 'win32', 'run this on Windows only');
  const child = spawn('powershell.exe', powerShellArgs(readFileSync(SCRIPT_PATH, 'utf8'), process.pid), {
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  let err = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { err += d; });
  const exited = new Promise((resolve) => child.on('exit', (code) => resolve(code)));
  const started = Date.now();
  const lines = () => out.split(/\r?\n/).filter(Boolean);
  while (Date.now() - started < 30_000) {
    if (lines().some(parseForegroundLine) && lines().some(parseBatteryLine)) break;
    const code = await Promise.race([exited, new Promise((r) => setTimeout(() => r(undefined), 200))]);
    if (code !== undefined) break;
  }
  child.kill();
  const app = lines().map(parseForegroundLine).find(Boolean);
  const battery = lines().map(parseBatteryLine).find(Boolean);
  console.log(`after ${Date.now() - started} ms: app ${JSON.stringify(app)}, battery ${JSON.stringify(battery)}`);
  const details = `\nstdout:\n${out.slice(0, 2000)}\nstderr:\n${err.slice(0, 4000)}`;
  assert.ok(app, `no foreground line${details}`);
  assert.ok(battery, `no battery line${details}`);
});

// The script's own C# (its Add-Type block, compiled by the real PowerShell) decides what
// counts as fullscreen from made-up window and monitor rectangles.
test('a maximized window with a title bar is not fullscreen, a borderless one covering the monitor is', { timeout: 45_000 }, async () => {
  assert.equal(process.platform, 'win32', 'run this on Windows only');
  const script = readFileSync(SCRIPT_PATH, 'utf8');
  const addType = script.match(/^Add-Type -TypeDefinition @"\r?\n[\s\S]*?\r?\n"@\r?$/m);
  assert.ok(addType, 'foreground.ps1 has no Add-Type block');
  const WS_CAPTION = 0x00C00000;
  const WS_POPUP_VISIBLE = 0x90000000;
  const monitor = [0, 0, 1536, 864];
  const cases = [
    // Maximized with the taskbar on auto-hide: the frame hangs 7px past every edge.
    { name: 'maximized with a title bar', window: [-7, -7, 1543, 871], zoomed: true, style: 0x16CF0000, expected: false },
    { name: 'maximized with just WS_CAPTION', window: [-7, -7, 1543, 871], zoomed: true, style: WS_CAPTION, expected: false },
    { name: 'borderless covering the monitor', window: [0, 0, 1536, 864], zoomed: false, style: WS_POPUP_VISIBLE, expected: true },
    { name: 'borderless and zoomed covering the monitor', window: [0, 0, 1536, 864], zoomed: true, style: WS_POPUP_VISIBLE, expected: true },
    { name: 'a normal window smaller than the monitor', window: [100, 100, 900, 700], zoomed: false, style: 0x14CF0000, expected: false },
  ];
  const rect = ([l, t, r, b]) => `(New-Rect ${l} ${t} ${r} ${b})`;
  const calls = cases.map((c) => `[Console]::Out.WriteLine([DesktopPetForeground]::CoversAsFullscreen(${rect(c.window)}, ${rect(monitor)}, $${c.zoomed}, [uint32]${c.style}))`);
  const snippet = [
    "$ErrorActionPreference = 'Stop'",
    addType[0],
    'function New-Rect($l, $t, $r, $b) { $x = New-Object DesktopPetForeground+RECT; $x.Left = $l; $x.Top = $t; $x.Right = $r; $x.Bottom = $b; return $x }',
    ...calls,
  ].join('\n');
  const child = spawn('powershell.exe', powerShellArgs(snippet, process.pid), {
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  let err = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { err += d; });
  const code = await new Promise((resolve) => child.on('exit', resolve));
  const results = out.split(/\r?\n/).filter(Boolean);
  const details = `\nexit code ${code}\nstdout:\n${out.slice(0, 2000)}\nstderr:\n${err.slice(0, 4000)}`;
  assert.equal(results.length, cases.length, `expected ${cases.length} results${details}`);
  cases.forEach((c, i) => {
    assert.equal(results[i], c.expected ? 'True' : 'False', `${c.name}${details}`);
  });
});
