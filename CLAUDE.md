# CLAUDE.md

Working notes for Claude on this repo. Keep this file short and current: update it in the
same commit whenever a decision, convention or command changes.

## Read first
- **[ROADMAP.md](ROADMAP.md)** is the source of truth for the plan, the milestone status
  table, and the canonical pet IDs and state IDs. Check the status table to see where
  work stands before doing anything. M0 to M13 are done and merged into `main`. After
  M13 the user asked to stop numbering work as milestones: each change is planned with
  the user, listed in ROADMAP's "Changes after M13" table, built in small commits and
  reviewed the same way, and reaches `main` through a pull request (the default flow
  below).
- **[REVIEW.md](REVIEW.md)** is the gate every milestone must pass. Results go in its §4
  review log.
- **[GUIDE.md](GUIDE.md)** is the one-page user guide. Keep it at most 80 lines and
  name UI items exactly as the app does; `test/unit/guide.test.js` checks both, and
  `test/electron/guide.spec.js` follows it in the app. Update it when the UI changes.
- **[README.md](README.md)** is for the user. Fill in its sections as the milestones that
  own them finish. Each placeholder says which milestone that is.

## How to work here
- **One change at a time.** Set its status in ROADMAP's "Changes after M13" table to
  `In progress` when starting and `Done` when it passes.
- **Incremental commits.** Each commit is one logical step and passes `npm run lint` and
  every test suite that exists at that point on its own. Messages follow Conventional
  Commits: `feat:`, `fix:`, `ci:`, `test:`, `docs:`, `refactor:` or `chore:`, then what
  changed (`ci: split the Windows job`). M0 to M13 started with the milestone instead
  (`M3: add Pip the penguin`).
- **Default flow for every feature or fix the user asks for** (the user's standing
  instruction since 2026-11-28; it replaces fast-forwarding `main` by hand):
  1. Branch off the latest `main`: `feat/<name>` or `fix/<name>`.
  2. Plan first (a ROADMAP "Changes after M13" row, `In progress`), then build in small
     Conventional Commits, each passing lint and every suite here.
  3. Run REVIEW.md §1 locally: every commit on its own, then three full runs.
  4. Push the branch and open a pull request into `main`
     (`mcp__github__create_pull_request`) saying what changed, why, and how it was tested.
  5. Wait for CI on the pull request (the push run and the pull request run). If CI
     catches a problem, fix it on the branch in a new commit (never skip or disable a
     test), push, and wait again until it's green.
  6. Add the review commit (review log row, ROADMAP `Done`), push, and wait for green.
  7. Merge with a merge commit (`mcp__github__merge_pull_request`, `expectedHeadSha` =
     the full head SHA), then wait for CI on `main` to finish green.
  8. Fast-forward `ccr-f206000e-0v0714` (this session's working branch) to `main`, push
     it, and tell the user (PushNotification) what was merged.
  No release unless the user asks for one.
- **End of a change:**
  1. Run REVIEW.md §1 (and the change's own checks, if it has a §2 section).
  2. Add a row to the review log, named after the change.
  3. Update the ROADMAP table and the README.
  4. Push, then report to the user: what was built, the test results, what couldn't be
     verified on Linux, and any known issues.
- **Scope creep** goes in the ROADMAP backlog, never into the current change.
- **Versions:** semver, in `package.json`. Every user-visible change adds a line under
  `## [Unreleased]` in `CHANGELOG.md`. To release: `npm version X.Y.Z
  --no-git-tag-version`, move Unreleased to `## [X.Y.Z] - date`, merge to `main`, then
  run the Release workflow on `main` (`mcp__github__actions_run_trigger`, `release.yml`,
  ref `main`); it makes the tag. This session's git proxy refuses tag pushes (403).
  `release.yml` publishes `DesktopPet-Setup.exe` and `DesktopPet-Portable.exe`; the
  download links depend on those names, and `test/unit/release.test.js` checks them.
- Never skip, disable or `.only` a test to get a pass.
- Decide whether to commit from the real exit codes of lint and every test suite. Never
  pipe a test command into `tail` or `grep` and then chain `&& git commit`: the pipe hides
  the failure.
- Tests must not depend on the time of day. The bedtime window (00:30 to 06:00 by
  default) changes the mood. Use fixed times (`T0`, `?time=12:00`) or `bedtime: null`.

## Decisions already made (don't reopen these)
- **Claude detection uses Claude Code hooks**, not transcript parsing. Each hook is a
  one-line `curl` that POSTs the hook's JSON to `127.0.0.1:<port>` with an
  `X-Pet-Token` header, has a 2s timeout, and never blocks Claude.
- **Support Claude Code both natively on Windows and inside WSL.** That means handling
  `/mnt/c/...` paths and documenting the WSL networking step.
- **Art:** an SVG rig with shared part names, animated with CSS, using only `transform`
  and `opacity`. No pixel art, no bitmaps.
- **5 pets, all 22 states each** (the three idle moments came after M13): `cat` Mochi, `penguin` Pip, `bluepanda` Maple (sky
  blue, a bubbly ringed tail), `bee` Hum (round, striped, buzzing wings) and `bat` Mango
  (light and dark green, purple wings). The user picked these after M13; Biscuit, Axo,
  Bolt and Nimbus were removed, and a saved removed pet falls back to Mochi.
- **Every pet, name and piece of art is an original design.** Never make one resemble a
  franchise character (the user's Baymax request became Nimbus, an original care-bot,
  for the same reason).
- Wings and big tails are drawn as the `tail` part. A pet whose `tail` has its own
  animation in `pets.css` must also say what it does when sleeping and in meetings: the
  shared rules there are no more specific, and come earlier.
- **Stack:** Electron 45, plain ES modules, no bundler. The only runtime dependency is
  `chokidar`. Tests use `node:test` and Playwright; lint uses an ESLint flat config;
  packaging uses `electron-builder` (NSIS installer and portable `.exe`).
- **CI:** GitHub Actions on `ubuntu-latest` and `windows-latest`, from M1 on.

## Architecture rules
- `src/core/` is pure: it imports only other `src/core` modules (no `node:*`, Electron,
  DOM or npm packages) and uses no `process`/`window` globals. It runs in the main
  process, the renderer, the browser preview and the tests. ESLint and
  `test/unit/core-purity.test.js` both enforce this.
- The engine is a reducer: `reduce(state, event, now)` and `selectMood(state, now)`.
  The event types are documented at the top of `src/core/engine.js`. The engine trusts
  its config, so validate with `src/core/config.js` first.
- The renderer code is the same in the browser preview and in Electron. Anything
  Electron-specific goes through the preload bridge only.
- Windows-only code (the foreground-app monitor) sits behind a `process.platform` check
  with a no-op fallback.
- Electron security: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`,
  a content security policy, no remote content, and IPC handlers that validate input.
- **Paths:** outside `src/core`, use `path` helpers and never hard-code separators.
  Inside `src/core`, `paths.js` does its own Windows/WSL/POSIX handling because
  `node:path` isn't available in the browser. Use its `isInside()` and
  `findContainingFolder()` for every "is this in a watched folder?" question.
- **Main process:** windows load `app://desktop-pet/<dir>/<file>`, served from
  `src/renderer` and `src/core` only (`src/main/app-paths.js`). Every event for the pet
  goes through the event bus (`src/main/event-bus.js`), with a `source` so pausing can
  drop it. Tests reach the main process through `globalThis.__desktopPet`, which only
  exists when `DESKTOP_PET_TEST=1`.
- **Packaging:** `build.files` in `package.json` lists what ships in the app's asar
  archive. Anything read at runtime (pages, icons, `foreground.ps1`) must be listed;
  `test/packaged` checks the built app finds them.
- **Hook server:** binds to `127.0.0.1` only, requires the token, limits body size, and
  replies `204` with an **empty body**. A hook's output can end up in Claude's context.
- **Hooks installer:**
  - Backs up `settings.json` and writes it atomically.
  - Keeps the user's other hooks and settings.
  - Is safe to run twice, and marks its own entries so uninstall removes only those.
  - Refuses to touch malformed JSON.
- **Tests never touch the user's real `~/.claude` or app data.** Use a temporary HOME
  and a temporary `userData`.
- **Download page:** `site/` loads the app's code from `./src/` (`src/core` and
  `src/renderer` only). `scripts/build-site.js` copies just what it loads, and the Pages
  workflow publishes it after CI passes on `main`. No requests to other sites, no
  tracking, no personal names. Pages must be set once to "GitHub Actions" in the repo's
  settings; until then the workflow builds without publishing.

## Commands
Each is added by the milestone shown.

| Command | Added in | Does |
|---|---|---|
| `npm run lint` | M1 | ESLint |
| `npm test` | M1 | Unit tests (`node:test`) |
| `npm run preview` | M2 | Serves the browser preview page, and the download page at `/site/` |
| `npm run test:browser` | M2 | Playwright tests against the preview |
| `npm start` | M5 | Runs the Electron app |
| `npm run test:electron` | M5 | Electron tests under `xvfb-run` |
| `npm run test:all` | M5 | Every suite |
| `npm run hooks:install` / `hooks:uninstall` / `hooks:status` | M6 | Manage the Claude Code hooks (`-- --settings <file> --user-data <dir> --wsl --host <h>`) |
| `npm run build:icons` | M5 | Re-renders `assets/*.png` from the SVGs |
| `npm run dist:win` | M9 | Builds the Windows installer and portable `.exe` (Windows; needs Wine elsewhere) |
| `npm run dist:dir` | M9 | Builds the unpacked app for this OS into `dist/` |
| `npm run test:packaged` | M9 | Playwright tests against the built app (after `dist:dir` or `dist:win`) |
| `node scripts/release.js check vX.Y.Z` / `notes X.Y.Z` | M13 | Checks a release tag against `package.json` and the changelog / prints its release notes |
| `node scripts/ci-plan.js` | CI plans | CI's first job: picks `full`, `docs` or `none` (README "CI") |
| `node scripts/build-site.js <dir>` | Download page | Builds `site/` into `<dir>` as GitHub Pages publishes it |

## Windows notes
- Replacing a file by renaming over it fails for a moment on Windows while anything else
  has it open; use `src/main/safe-rename.js` for every atomic settings write.
- There's no PowerShell or C# compiler in the container: `test/windows/foreground.test.js`
  runs the real monitor script on Windows CI. Its first start on a fresh machine can take
  over 10s.

## Environment notes (cloud container)
- Node 22 and npm 10.
- Chromium and Playwright 1.63.0 are preinstalled in `/opt/pw-browsers`; don't run
  `playwright install` here. `@playwright/test` is pinned to `1.63.0` to match those
  browsers. CI installs its own copy with `npx playwright install --with-deps chromium`.
- Run Playwright with `--trace off`. With npm that's `npm run test:browser -- --trace off`.
- `xvfb-run` is available for the Electron tests, and the Electron binary download from
  GitHub works.
- Check CI with the GitHub MCP tools (`mcp__github__actions_list`, `get_job_logs`).
  There's no `gh` CLI apart from search.
- CI skips checks only when it can prove they'd pass: a docs-only commit runs just lint
  and unit tests there, and a commit that already passed runs nothing. That doesn't
  change the local rule: every commit passes every suite here. Anything a skipped suite
  or the app reads must not be a doc file (`test/unit/ci-plan.test.js` enforces it).
- Screenshots only I look at use `deviceScaleFactor: 1`; ones meant for the user use 2.
  Look at every screenshot the REVIEW gate asks for; don't just generate it.

## About the user
- Wants a plan approved before any code, and the work split into small steps that Claude
  reviews and tests itself (numbered milestones until M13; no numbers since).
- Wants no risk from shortcuts: speed-ups must never skip a test that could catch
  something.
- Likes variety: several pets, lots of animations, extra scenarios such as moods for
  particular apps.
- Develops on Windows, and may run Claude Code natively or in WSL.

## Autonomous cloud sessions

The owner is often away and starts Claude Code cloud sessions (claude.ai/code) from a
phone, with nobody watching. Desktop Pet is a Windows desktop pet (Electron) that reacts
to Claude Code, the user's activity and the foreground app; 1.0.0 is released and `main`
has unreleased features and fixes since. [PROGRESS.md](PROGRESS.md) holds the current
status, percent complete, the ordered next steps and the blockers: read it first, then
ROADMAP.md. These rules **override** the "Default flow" above wherever they differ.

**Run and test** (Node 22, npm 10; cloud sessions are Linux and headless):
- Setup: `npm ci` (don't run `playwright install`; see Environment notes).
- Run: `npm run preview` serves the browser preview (every pet and animation) and the
  download page at `/site/`. `npm start` runs the Electron app, but there's no desktop to
  see it in the cloud.
- Lint: `npm run lint` (zero warnings allowed).
- Unit tests: `npm test` (585 tests, about 40s; all passed on 2026-12-23).
- Browser tests: `npm run test:browser -- --trace off`.
- Electron tests: `npm run test:electron` (uses `xvfb-run`).
- Everything: `npm run test:all`. CI (`.github/workflows/ci.yml`) runs the same on
  `ubuntu-latest` and `windows-latest`; `test/windows/` only runs on Windows CI.

**Rules when working unattended:**
- Branch off the latest `main` as `claude/<topic>` (not `feat/`/`fix/`), and open a pull
  request into `main`. Never push to `main`, never merge your own PR, and don't touch
  `ccr-f206000e-0v0714` (steps 7 and 8 of the default flow are the owner's now). The
  owner's "plan approved first" wish is met by putting the plan in the ROADMAP row and
  the PR description; the owner approves by merging.
- Pick work from PROGRESS.md "Next steps", in order, unless the session's prompt says
  otherwise. One change per session; keep PRs small and focused.
- Never commit secrets, tokens, `.env*` files, personal paths or the untracked
  `test-report-*` folders (they hold desktop screenshots).
- Before every PR: `npm run lint`, `npm test`, `npm run test:browser -- --trace off` and
  `npm run test:electron` must all pass, judged from their real exit codes. Say in the PR
  what was tested and what could not be verified on Linux.
- At the end of every session, update PROGRESS.md (Status, Percent complete, Done, Next
  steps, Blockers) in the same PR, or in its own small PR if no other change was made.
- **Stop and leave a note under "Blockers / needs owner" in PROGRESS.md** (and don't
  guess) when:
  - a decision belongs to the owner (new features, design or UX choices, anything in the
    "Decisions already made" list, new dependencies);
  - something can only be verified on the owner's Windows desktop: tray, window,
    transparency, click-through, always-on-top, fullscreen, the foreground-app monitor,
    battery, sleep/lock, installer behaviour;
  - releases or publishing are involved: no `npm version` on `main`, no Release workflow
    run, no tags, no GitHub Pages changes (a PR that only prepares a release is fine);
  - anything is destructive: force pushes, deleting branches, tags, releases or files
    outside the change, rewriting history, or touching the user's real `~/.claude`.
