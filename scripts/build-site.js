// Builds the download page (site/) into a folder that GitHub Pages can publish as is.
//
//   node scripts/build-site.js _site
//
// It starts at site/index.html and follows every relative link, script, module import,
// CSS @import and url(), copying only the files it reaches. The page loads the app's
// own code from ./src/ (as `npm run preview` serves it at /site/), so ./src/... comes
// from src/core and src/renderer; nothing else in src/ (the main process) can be
// reached. The build fails if a file is missing, if a reference leaves those folders, or
// if a script imports a package by name, so a page that would break once published is
// never published.
import { readFile, mkdir, copyFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** The folders the built page may contain, by their path in the built page. */
export const SITE_SOURCES = Object.freeze([
  { url: 'src/core/', from: 'src/core/' },
  { url: 'src/renderer/', from: 'src/renderer/' },
  { url: '', from: 'site/' },
]);

/** The repository file a page path (like "src/core/engine.js") comes from, or null. */
export function sourceFor(pagePath) {
  if (pagePath.split('/').some((s) => s === '' || s === '.' || s === '..')) return null;
  const source = SITE_SOURCES.find((s) => pagePath.startsWith(s.url));
  if (source.url === '' && pagePath.startsWith('src/')) return null;
  return source.from + pagePath.slice(source.url.length);
}

const isExternal = (ref) => /^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith('//') || ref.startsWith('#');

/**
 * The references in one file: [{ ref, module }], where `module` marks JS imports.
 * Comments are not stripped: a reference that only looks real (in a comment) can at
 * worst copy a file or fail the build, while stripping could hide a real one.
 */
export function referencesIn(file, text) {
  const ext = path.posix.extname(file);
  const found = [];
  const add = (re, module = false) => {
    for (const m of text.matchAll(re)) found.push({ ref: m[1], module });
  };
  if (ext === '.html') {
    add(/<(?:link|script|img|source)\b[^>]*?\s(?:href|src)="([^"]*)"/gi);
  } else if (ext === '.css') {
    add(/@import\s+(?:url\()?\s*['"]?([^'")\s;]+)/g);
    add(/url\(\s*['"]?([^'")]+?)['"]?\s*\)/g);
  } else if (ext === '.js') {
    add(/^\s*(?:import|export)\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/gm, true);
    add(/^\s*import\s*['"]([^'"]+)['"]/gm, true);
    add(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g, true);
  }
  return found;
}

/**
 * Works out every file the page needs.
 * @returns {Promise<Map<string, string>>} page path -> repository path
 */
export async function collectSite({ root = ROOT, entry = 'index.html' } = {}) {
  const files = new Map();
  const queue = [entry];
  const problems = [];
  while (queue.length > 0) {
    const pagePath = queue.shift();
    if (files.has(pagePath)) continue;
    const from = sourceFor(pagePath);
    if (from === null) {
      problems.push(`${pagePath} is outside the page's folders (site/, src/core/, src/renderer/)`);
      continue;
    }
    let text;
    try {
      text = await readFile(path.join(root, ...from.split('/')), 'utf8');
    } catch {
      problems.push(`${pagePath} is missing (looked for ${from})`);
      continue;
    }
    files.set(pagePath, from);
    for (const { ref, module } of referencesIn(pagePath, text)) {
      if (isExternal(ref) || ref === '' || ref === './') continue;
      if (module && !ref.startsWith('./') && !ref.startsWith('../')) {
        problems.push(`${pagePath} imports "${ref}", which a browser can't load from a page`);
        continue;
      }
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(pagePath), ref.split(/[?#]/)[0]));
      if (target.startsWith('../') || target === '..') {
        problems.push(`${pagePath} refers to ${ref}, outside the page`);
        continue;
      }
      queue.push(target);
    }
  }
  if (problems.length > 0) throw new Error(`The download page can't be built:\n  ${problems.join('\n  ')}`);
  return files;
}

/** Builds the page into `outDir` (emptied first). @returns the page paths written. */
export async function buildSite(outDir, { root = ROOT } = {}) {
  const files = await collectSite({ root });
  await rm(outDir, { recursive: true, force: true });
  for (const [pagePath, from] of files) {
    const to = path.join(outDir, ...pagePath.split('/'));
    await mkdir(path.dirname(to), { recursive: true });
    await copyFile(path.join(root, ...from.split('/')), to);
  }
  return [...files.keys()].sort();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2];
  if (!out) {
    console.error('Usage: node scripts/build-site.js <output folder>');
    process.exitCode = 2;
  } else {
    try {
      const written = await buildSite(path.resolve(out));
      console.log(`Built the download page into ${out}: ${written.length} files`);
    } catch (err) {
      console.error(err.message);
      process.exitCode = 1;
    }
  }
}
