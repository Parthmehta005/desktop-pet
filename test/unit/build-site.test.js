// The download page's build: it copies exactly what the page loads, from site/ and the
// renderer's and core's folders only, and refuses to build a page that would break.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite, collectSite, referencesIn, sourceFor } from '../../scripts/build-site.js';
import { PET_IDS } from '../../src/core/pets.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

async function tempDir(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'pet-site-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

async function listFiles(dir, prefix = '') {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const rel = prefix + entry.name;
    if (entry.isDirectory()) out.push(...await listFiles(path.join(dir, entry.name), `${rel}/`));
    else out.push(rel);
  }
  return out.sort();
}

/** A small repository: { 'site/index.html': '...', ... } written under a temp folder. */
async function fixture(t, files) {
  const root = await tempDir(t);
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(root, ...name.split('/'));
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, text);
  }
  return root;
}

test('the real page builds with its pets, its code and nothing from the main process', async (t) => {
  const out = await tempDir(t);
  const written = await buildSite(out);
  const files = await listFiles(out);
  assert.deepEqual(files, written, 'exactly the files it reports');
  for (const f of ['index.html', 'site.js', 'site.css', 'favicon.svg', 'src/core/engine.js',
    'src/renderer/controller.js', 'src/renderer/pet.css', 'src/renderer/animations.css',
    'src/renderer/pets/pets.css', ...PET_IDS.map((id) => `src/renderer/pets/${id}.js`)]) {
    assert.ok(files.includes(f), `the page has ${f}`);
  }
  for (const f of files) {
    assert.ok(!f.startsWith('src/') || f.startsWith('src/core/') || f.startsWith('src/renderer/'), `${f} is from an allowed folder`);
    assert.ok(!/(^|\/)(main|preload)/.test(f), `${f} is not main-process code`);
  }
  for (const f of ['index.html', 'src/core/engine.js']) {
    const from = f.startsWith('src/') ? f : `site/${f}`;
    assert.equal(await readFile(path.join(out, f), 'utf8'), await readFile(path.join(ROOT, from), 'utf8'), `${f} is copied as is`);
  }
});

test('building again replaces the folder, so nothing stale is published', async (t) => {
  const out = await tempDir(t);
  await writeFile(path.join(out, 'old.html'), 'stale');
  await buildSite(out);
  assert.ok(!(await listFiles(out)).includes('old.html'));
});

test('page paths map to site/ and to the renderer and core folders, and nowhere else', () => {
  assert.equal(sourceFor('index.html'), 'site/index.html');
  assert.equal(sourceFor('src/core/engine.js'), 'src/core/engine.js');
  assert.equal(sourceFor('src/renderer/pets/cat.js'), 'src/renderer/pets/cat.js');
  for (const p of ['src/main/main.js', 'src/main/preload.cjs', 'src/x.js', '../package.json', 'a/../b.js', 'a//b.js']) {
    assert.equal(sourceFor(p), null, p);
  }
});

test('references are found in HTML, CSS and every kind of module import', () => {
  const html = '<link rel="stylesheet" href="./a.css"><script type="module" src="./b.js"></script><img src="c.svg"><a href="./not-followed.html">';
  assert.deepEqual(referencesIn('index.html', html).map((r) => r.ref), ['./a.css', './b.js', 'c.svg']);
  const css = '@import "./base.css";\n.x { background: url(./img.svg); } .y { mask: url("data:image/svg+xml;utf8,<svg/>"); }';
  assert.deepEqual(referencesIn('a.css', css).map((r) => r.ref), ['./base.css', './img.svg', 'data:image/svg+xml;utf8,<svg/>']);
  const js = "import { a,\n  b } from './one.js';\nexport { c } from \"../two.js\";\nimport './three.js';\nconst four = await import('./four.js');\nimport * as five from './five.js';";
  assert.deepEqual(referencesIn('x.js', js).map((r) => r.ref).sort(), ['../two.js', './five.js', './four.js', './one.js', './three.js']);
  assert.ok(referencesIn('x.js', js).every((r) => r.module));
});

test('a page that would break once published is never built', async (t) => {
  const cases = [
    [{ 'site/index.html': '<script type="module" src="./gone.js"></script>' }, /gone\.js is missing/],
    [{ 'site/index.html': '<script type="module" src="./a.js"></script>', 'site/a.js': "import x from 'chokidar';" }, /imports "chokidar"/],
    [{ 'site/index.html': '<script type="module" src="./src/main/main.js"></script>', 'src/main/main.js': '' }, /src\/main\/main\.js is outside/],
    [{ 'site/index.html': '<link rel="stylesheet" href="../secret.css">' }, /outside the page/],
    [{ 'site/index.html': '<script type="module" src="./src/core/a.js"></script>', 'src/core/a.js': "import '../../../package.json';" }, /outside the page/],
  ];
  for (const [files, problem] of cases) {
    const root = await fixture(t, files);
    await assert.rejects(collectSite({ root }), problem);
  }
});

test('links to other sites, in-page anchors and the page itself are left alone', async (t) => {
  const root = await fixture(t, {
    'site/index.html': '<link rel="icon" href="https://example.com/x.svg"><link rel="stylesheet" href="./a.css"><img src="./">',
    'site/a.css': '.x { filter: url(#glow); background: url(data:image/png;base64,AA==); }',
  });
  assert.deepEqual([...(await collectSite({ root })).keys()].sort(), ['a.css', 'index.html']);
});
