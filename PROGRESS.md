# Progress

Session-to-session status for Desktop Pet. Every Claude session (local or cloud) updates
this file at the end: Status, Percent complete, Done, Next steps and Blockers. The plan
itself lives in [ROADMAP.md](ROADMAP.md); this file is the short "where are we" view.

_Last updated: 2026-12-23 (initial version, written from the repo docs and git log)._

## Goals

- A small, original, animated pet that lives above the Windows taskbar and reacts to
  Claude Code (working, done, needs you), to the user's own activity (editing, commits,
  idle, bedtime) and to the foreground app (music, games, video, meetings, fullscreen).
- Easy for friends to install: a signed-off Windows installer and portable `.exe` on
  GitHub Releases, plus a download page at <https://parthmehta005.github.io/desktop-pet/>.
- Reliable: every change covered by lint, unit, browser and Electron tests on Linux and
  Windows CI, and reviewed against [REVIEW.md](REVIEW.md).
- TODO(Parth): the next big goal after the bug fixes below (a 1.1.0 release? new
  features from the ROADMAP backlog? stop here?).

## Status

Milestones M0 to M13 are done and **1.0.0 was released on 2026-11-27**. Since then eight
changes have been merged into `main` through pull requests (CI planning, the new five-pet
lineup, dragging higher and opacity, right-click menu, the pet's entrance, idle moments,
the download page, and PR #7 fixing three bugs found in the Windows test of 1.0.0:
auto-hide taskbar treated as fullscreen, Ctrl+C accepted as the hide shortcut, and test
app reactions vanishing at once). All of that is under `## [Unreleased]` in
CHANGELOG.md, so **the released 1.0.0 lags `main` by a lot**. Seven smaller issues from
the Windows test are still open in the ROADMAP backlog. `main` is clean: lint passes and
all 585 unit tests pass (checked 2026-12-23 on Windows). Every remote branch
(`feat/*`, `fix/windows-test-bugs`, `ccr-f206000e-0v0714`) is already merged into
`main`; there are no open pull requests.

## Percent complete

**85%** — the app, tests, CI, installer, download page and all requested features are
done and merged; what's left is the open bug list from the Windows test, a 1.1.0
release of the unreleased work, and the hands-on Windows checks that were never run.

## Done

- M0–M13: planning, core engine, SVG pet rig and animations, browser preview, Electron
  shell, Claude Code hooks (Windows and WSL), local activity sources, settings window,
  packaging and Windows CI, quick hide, GUIDE.md, low-battery panic, releases (v1.0.0).
- After M13 (all `Done` in ROADMAP "Changes after M13"):
  - CI runs only the checks a commit needs (`scripts/ci-plan.js`).
  - New lineup of five pets: Mochi, Pip, Maple, Hum, Mango.
  - Drag the pet higher; opacity slider.
  - Right-click the pet for the tray menu.
  - The pet's entrance, and new pets introducing themselves.
  - Idle moments (butterfly, ball, looking around).
  - Download page with a live pet, published by GitHub Pages (Pages is set to
    "GitHub Actions" and live).
  - PR #7: three fixes from the 2026-12-03 Windows test (auto-hide fullscreen, Ctrl+C
    shortcut, test app reactions hold for 10 seconds).

## Next steps

Ordered; each is sized for one cloud session. Each follows the "Autonomous cloud
sessions" rules in CLAUDE.md (branch `claude/<topic>`, a ROADMAP row, tests, a PR that
the owner merges). The bug descriptions are in the ROADMAP backlog and in the local test
report (not in git).

1. **Bedtime equal to Morning:** refuse it in Settings with a clear message (like the
   number fields do), and cover it in `src/core/config.js` validation and unit tests.
   Fully testable on Linux.
2. **Hooks backups pile up:** every install or uninstall leaves another
   `settings.json.desktop-pet-backup-*` in `~/.claude`. Keep only the newest one (or a
   small fixed number) that the installer itself made; unit tests with a temporary HOME.
   Fully testable on Linux.
3. **Electron tests depend on the time of day / scaling:** two Electron tests fail inside
   the bedtime window and six assume a strip exactly 250 high (254 at 125% scaling). Fix
   the tests to use fixed times and tolerate the scaled height. Testable on Linux (and
   Windows CI).
4. **"Need you!" after a killed Claude session:** the wave lasts until the 30-minute
   limit when Claude is killed without a `Stop`/`SessionEnd` hook. Propose and implement
   a shorter, safe expiry or a liveness check in the engine, with unit tests. The design
   choice should be explained in the PR for the owner to accept.
5. **Tray menu says "Alt+Ctrl+P":** show the shortcut as Ctrl+Alt+P in the tray, matching
   Settings, GUIDE and README. Unit-test the label; final look needs Windows.
6. **Pointer standing still over a walking pet:** call the hover check from the animation
   frame too, so a pet that walks under a still pointer becomes clickable. Browser /
   Electron tests on Linux; real behaviour must be confirmed on Windows (add to Blockers).
7. **Click-through overlays count as fullscreen:** make `IsFullscreen()` in
   `foreground.ps1` skip `WS_EX_TRANSPARENT` / `WS_EX_TOOLWINDOW` / `WS_EX_NOACTIVATE`
   windows. Only Windows CI can run it (`test/windows/foreground.test.js`); confirmation
   on the owner's desktop needed.
8. **Prepare 1.1.0:** a PR that bumps the version and moves `[Unreleased]` to
   `## [1.1.0] - <date>` in CHANGELOG.md (this also fixes GUIDE.md describing features
   1.0.0 doesn't have). Do **not** run the Release workflow: that's the owner's call.

## Blockers / needs owner

- **Release 1.1.0:** publishing a release is the owner's decision. TODO(Parth): release
  1.1.0 now, or after the bug fixes above?
- **Hands-on Windows checks never run** (from the 2026-12-03 test report, "Left for
  tomorrow"): battery panic and clicking it, Win+L and unlock, sleep and wake, launch at
  sign-in, two monitors, taskbar auto-hide sliding over the pet, WSL Claude Code,
  installing a newer release over 1.0.0. Needs Parth at the laptop.
- **Retries by hand on Windows** (unconfirmed bugs): bug 7 (pet stays hidden after a
  fullscreen game is force-closed), bug 8 (grabbing the pet at 0.6x walking speed), and
  re-checking bug 3's fix (Test reactions → app items) in the real app.
- **Any fix touching the tray, window, transparency, fullscreen or foreground monitor**
  can only be confirmed on the owner's Windows desktop; cloud sessions are Linux and
  headless.
- The 2026-12-03 Windows test report (`test-report-2026-12-03/`) is deliberately not in
  git (it holds desktop screenshots), so cloud sessions can only see its summary in the
  ROADMAP backlog.
- TODO(Parth): anything from the backlog (sounds, multiple monitors, custom pets, code
  signing, update notice, winget) you want planned next?
