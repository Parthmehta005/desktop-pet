// The Pages workflow publishes only a commit CI passed on main, builds the page the way
// the tests check it, and can write to Pages only in its publish job.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const WORKFLOW = (await readFile(new URL('../../.github/workflows/pages.yml', import.meta.url), 'utf8'))
  .replace(/\r\n/g, '\n');

/** The text of one top-level section (`on:`, `permissions:`) or one job. */
function section(text, header, indent = '') {
  const lines = text.split('\n');
  const start = lines.indexOf(`${indent}${header}`);
  assert.ok(start >= 0, `the workflow has ${header}`);
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() !== '' && !line.startsWith(`${indent}  `) && !line.trimStart().startsWith('#')) break;
    body.push(line);
  }
  return body.join('\n');
}
const job = (id) => section(section(WORKFLOW, 'jobs:'), `${id}:`, '  ');

test('it runs after CI on main, on pull requests and by hand, and nothing else', () => {
  const on = section(WORKFLOW, 'on:');
  assert.match(on, /^ {2}workflow_run:\n {4}workflows: \[CI\]\n {4}types: \[completed\]\n {4}branches: \[main\]$/m);
  assert.deepEqual([...on.matchAll(/^ {2}([\w]+):/gm)].map((m) => m[1]), ['workflow_run', 'pull_request', 'workflow_dispatch']);
});

test('after CI it builds only a run that passed on a push to main, and the commit CI tested', () => {
  const build = job('build');
  for (const condition of ["github.event_name != 'workflow_run'", "github.event.workflow_run.conclusion == 'success'",
    "github.event.workflow_run.event == 'push'", "github.event.workflow_run.head_branch == 'main'"]) {
    assert.ok(build.includes(condition), condition);
  }
  assert.match(build, /ref: \$\{\{ github\.event\.workflow_run\.head_sha \|\| github\.sha \}\}/);
});

test('it builds the page with the build script the tests use, every time', () => {
  const build = job('build');
  assert.match(build, /- name: Build the page\n {8}run: node scripts\/build-site\.js _site\n/);
  const step = build.slice(build.indexOf('- name: Build the page'));
  assert.ok(!/^ {8}if:/m.test(step.slice(0, step.indexOf('- name:', 1))), 'the build step always runs');
});

test('only main is published, and only when Pages publishes from Actions', () => {
  const build = job('build');
  const script = build.slice(build.indexOf('- name: Publish it?'));
  const mainCheck = script.indexOf('"$GITHUB_EVENT_NAME" = "pull_request" ] || [ "$GITHUB_REF" != "refs/heads/main" ]');
  const pagesCheck = script.indexOf('repos/$GITHUB_REPOSITORY/pages');
  assert.ok(mainCheck > 0 && pagesCheck > mainCheck, 'pull requests and other branches stop before asking Pages');
  assert.match(script, /if \[ "\$source" = "workflow" \]; then\n\s+echo "publish=true"/);
  assert.equal((script.match(/publish=true/g) ?? []).length, 1, 'one way to publish');
  assert.match(build, /- uses: actions\/upload-pages-artifact@v\d+\n {8}if: steps\.pages\.outputs\.publish == 'true'\n {8}with:\n {10}path: _site/);
  const deploy = job('deploy');
  assert.match(deploy, /^ {4}needs: build$/m);
  assert.match(deploy, /^ {4}if: needs\.build\.outputs\.publish == 'true'$/m);
  assert.match(deploy, /uses: actions\/deploy-pages@v\d+/);
});

test('it can only read, except the publish job, which can write to Pages and nothing else', () => {
  assert.equal(section(WORKFLOW, 'permissions:').trim(), 'contents: read');
  assert.ok(!/: write/.test(job('build')), 'the build job writes nothing');
  const writes = [...job('deploy').matchAll(/^ +([\w-]+): write$/gm)].map((m) => m[1]).sort();
  assert.deepEqual(writes, ['id-token', 'pages']);
  assert.ok(!/contents: write|actions: write/.test(WORKFLOW));
});
