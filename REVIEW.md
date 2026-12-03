# Review checklist

This is the definition of done for each milestone in [ROADMAP.md](ROADMAP.md), and for
each change after M13. At the end of every milestone I run **§1 (the universal gate)** and
**that milestone's section in §2**, then record the result in **§4 (review log)**. A
milestone isn't `Done` until every box in both sections is ticked, or an exception is
written in the log with the reason. Changes after M13 run §1 (and a §2 section if they
have one), and reach `main` through a pull request (§1 H).

§3 lists the checks that need a person on a real Windows machine. Those happen once the
app is complete.

---

## 1. Universal gate (every milestone)

### A. Repository
- [ ] The working tree is clean and every commit is pushed to `ccr-f206000e-0v0714`.
- [ ] Commits are incremental. Each is one logical step, its message starts with the
      milestone (`M4: …`), and none mixes work from two milestones.
- [ ] **Every commit passes on its own.** For each commit in the milestone:
      `git checkout <sha> && npm ci && npm run lint && npm test` succeeds. From M2 on this
      includes `npm run test:browser`, and from M5 on `npm run test:electron`, for the
      commits where those suites exist.
- [ ] No generated output, `node_modules`, secrets, tokens or personal paths are
      committed.

### B. Automated tests (on the final commit, from a clean `npm ci`)
| Command | From | Must |
|---|---|---|
| `npm run lint` | M1 | No errors or warnings |
| `npm test` (unit, `node:test`) | M1 | All pass, including every earlier milestone's tests |
| `npm run test:browser` (Playwright, preview page) | M2 | All pass, with no console errors or page errors |
| `npm run test:electron` (Playwright `_electron`, `xvfb-run`) | M5 | All pass |
| `npm run test:all` | M5 | Runs all of the above |

- [ ] The tests added in this milestone cover its new behaviour, including the error
      paths, not just the happy path.
- [ ] No test is skipped, marked `.only`, or disabled to get a pass.
- [ ] No flaky tests: run the full suite 3 times in a row and all 3 pass.

### C. CI
- [ ] The GitHub Actions run for the final commit is green on `ubuntu-latest` and
      `windows-latest`. If Actions isn't available, record that in the log.

### D. Self code review of the milestone diff
- [ ] Correctness: re-read the whole diff against the milestone goals in ROADMAP.md.
- [ ] Boundary respected: nothing from a later milestone slipped in, and nothing the
      ROADMAP says is out of scope.
- [ ] `src/core/` stays pure: no DOM, Electron, `fs` or network imports.
- [ ] Cross-platform: paths use `path` helpers, there are no hard-coded `/` or `\`
      separators, and Windows-only code sits behind a `process.platform` check with a
      no-op fallback.
- [ ] No dead code, leftover debug logging, or commented-out blocks.
- [ ] Art and assets are original. No copyrighted characters, logos or third-party
      sprites.
- [ ] Dependencies: anything new is justified, pinned in the lockfile, and recorded in
      the ROADMAP tech choices.

### E. Security (from M5 on)
- [ ] Every window has `contextIsolation: true`, `sandbox: true` and
      `nodeIntegration: false`, and a content security policy. No remote content loads.
- [ ] IPC handlers validate their inputs, and the preload exposes only named functions.
- [ ] (M6 on) The hook server binds to `127.0.0.1` only, requires the token, limits body
      size, and returns an empty body.
- [ ] (M6 on) User files such as `~/.claude/settings.json` are backed up before they're
      written, and written atomically.

### F. Docs
- [ ] The ROADMAP status table is updated.
- [ ] `CLAUDE.md` is updated if a decision, convention or command changed.
- [ ] The README sections this milestone affects are updated (from M5 on, as the app
      becomes usable).
- [ ] The review log entry is added (§4).

### G. Hand-off
- [ ] A short report: what was built, the test results, what couldn't be verified on
      Linux, and any known issues or backlog items it produced.

### H. Pull request and merge (every change after M13, your default since 2026-11-28)
- [ ] The work is on its own branch off the latest `main` (`feat/<name>` or
      `fix/<name>`), not on `main` or the session's working branch.
- [ ] A pull request into `main` says what changed, why, and how it was tested.
- [ ] CI is green on the pull request's head: the push run and the pull request run.
      Anything CI caught was fixed on the branch in a new commit, never by skipping or
      disabling a test, and CI was green again afterwards.
- [ ] The review commit (this log row, ROADMAP `Done`) is on the branch, with green CI.
- [ ] Merged with a merge commit, and CI on `main` finished green after the merge.
- [ ] The session's working branch is fast-forwarded to `main`, and you were told.

---

## 2. Milestone-specific checks

### M1 — Project scaffold and core logic
- [x] `npm ci` works from a clean clone with Node 22.
- [x] Every one of the 18 state IDs can be reached through a sequence of engine events
      in a unit test, and so can both modifiers.
- [x] Priority: for each pair of states that can both apply, a test shows the
      higher-priority one wins.
- [x] Timed states (`happy`, `celebrating`, `greeting`, `petted`) expire at their
      duration with a fake clock, and fall back to the right state.
- [x] Claude sessions:
  - [x] Two sessions running and one stopping → a brief `happy`, then back to
        `working` at intensity 1.
  - [x] `working` intensity is 1, 2 and 3 for 1, 2 and 3+ sessions.
  - [x] A stale session (no events for `workingStaleMinutes`) stops counting.
  - [x] `alert` clears on `PostToolUse` and on `UserPromptSubmit`.
  - [x] An idle-prompt `Notification` doesn't trigger `alert`.
  - [x] `Stop` while idle → `away-done`; returning → `happy` → `wander`.
- [x] Path matching:
  - [x] `C:\Code\App` matches `c:/code/app/src`.
  - [x] `C:\code\app` does **not** match `C:\code\app2`.
  - [x] Trailing separators are handled.
  - [x] `/mnt/c/code/app` matches `C:\code\app`.
  - [x] POSIX paths match case-sensitively.
- [x] App rules: process-name and title regexes match; an invalid regex is rejected by
      config validation rather than crashing.
- [x] Walker:
  - [x] It never goes outside `[0, width - petWidth]` across 10,000 random steps.
  - [x] It turns around at the edges.
  - [x] Its speed is 0 in `sleeping`, `meeting`, `held` and `away-done`.
  - [x] A width change mid-walk clamps the position.
- [x] Config: defaults are valid; unknown keys are dropped; bad values fall back to the
      defaults with a reported error; migration from version 0 to the current version
      works.
- [x] CI workflow file is present and green on both operating systems.

### M2 — Pet rig, first pet, every animation
- [x] `npm run preview` serves the gallery, and the browser tests open it.
- [x] The gallery has exactly one cell per state ID from `moods.js`, so a missing
      animation fails the test.
- [x] Each cell renders an `<svg>` with the standard rig parts and the props that state
      needs (for example sweat in `working`, Zzz in `sleeping`, hearts in `petted`).
- [x] `working` shows a different amount of sweat at intensities 1, 2 and 3.
- [x] No console errors, page errors or failed network requests.
- [x] A screenshot of each state is saved, and I've **looked at every one**: the pet is
      recognisable, nothing is clipped, the props sit in the right place, and the pet
      reads well on both a light and a dark background.
- [x] The animations are smooth: no layout-triggering properties are animated (only
      `transform` and `opacity`).
- [x] The pet definition format is documented in the rig source, ready for M3.

### M3 — The other five pets
- [x] The gallery shows 6 pets × 18 states = 108 cells, and all of them pass the M2 cell
      checks.
- [x] Every pet has the same bounding box and ground baseline, checked by a test
      measuring each pet's SVG bounding box.
- [x] Each pet's signature touch is visible in its `wander` state.
- [x] I've looked at the screenshots for every pet: they look distinct from each other,
      and nothing is clipped at any state.
- [x] Nimbus is an original design and doesn't resemble an existing franchise character.

### M4 — Interactive browser preview
- [x] Each stage button produces the expected state (one browser test per event).
- [x] Event sequences:
  - [x] Claude start → permission → tool result → stop gives
        `working → alert → working → happy → wander`.
  - [x] Claude start → go idle → stop → return gives
        `working → away-done → happy`.
- [x] The time-speed control makes `sleeping` and `stretch` reachable within a few
      seconds.
- [x] Walking: the pet stays inside the stage at 320px, 1280px and 3840px wide, and when
      the window is resized while it walks.
- [x] Pointer:
  - [x] Click → `petted`.
  - [x] Drag → `held`, and the pet follows the pointer.
  - [x] Release mid-air → `falling`, then it lands on the baseline.
  - [x] It can't be dropped outside the stage.
- [x] `meeting` hides bubbles and lowers opacity; `hidden` hides the pet; both restore
      when cleared.
- [x] The pet picker swaps the pet without resetting the current state.
- [x] Light and dark wallpaper toggle works; screenshot reviewed for both.

### M5 — Electron shell
- [x] The app launches under `xvfb-run`, and a second launch exits because of the
      single-instance lock.
- [x] The pet window is transparent, frameless, always-on-top and hidden from the
      taskbar, and its bounds are on the primary display's work area along the bottom.
      Properties are checked through Playwright `_electron`.
- [x] The renderer is the same M4 controller: no Electron-specific branches beyond the
      preload bridge.
- [x] Click-through: with the cursor away from the pet, the window ignores mouse events;
      over the pet, it accepts them. Checked by IPC state in a test.
- [x] Each tray "test reactions" item changes the pet's state.
- [x] Config store:
  - [x] It's created with defaults on first run.
  - [x] A corrupt file is moved aside and replaced with the defaults.
  - [x] A pet change from the tray survives a restart.
- [x] Display changes (simulated) move and resize the strip.
- [x] Resource check: memory and CPU from `app.getAppMetrics()` are recorded in the log.
      Under xvfb this uses software rendering, so it's a sanity check, not a target.
- [x] Security section E passes.

### M6 — Claude Code integration
- [x] Hook server tests:
  - [x] Missing or wrong token → 401.
  - [x] Bad JSON → 400.
  - [x] An oversized body is rejected.
  - [x] A valid event → 204 with an empty body.
  - [x] The server isn't reachable on any address except `127.0.0.1`.
- [x] Events from a `cwd` outside the watched folders are ignored, unless "react to all"
      is on.
- [x] A Windows `cwd` from a real hook payload matches a watched folder configured in a
      different letter case.
- [x] Installer, against a temporary HOME:
  - [x] It creates `settings.json` if it's missing.
  - [x] It keeps existing hooks and other settings.
  - [x] A second install changes nothing.
  - [x] Uninstall gives a file equivalent to the original.
  - [x] A backup file is created.
  - [x] It refuses to touch malformed JSON.
- [x] `npm run hooks:status` reports installed, not installed, and port/token mismatch
      correctly.
- [x] End-to-end: the installed hook command, run through a real shell with recorded
      payloads, moves the Electron pet through `working → alert → working → happy`.
- [x] With the pet **not running**, the hook command exits within its timeout and
      without blocking (time measured).
- [x] Security section E (hook server and settings writes) passes.

### M7 — Local activity sources
- [x] Repo watcher, using temporary folders:
  - [x] A file edit → an activity event, debounced so a burst of edits counts once.
  - [x] Edits under `node_modules`, `dist` or `.git/objects` → no event.
  - [x] Adding or removing a watched folder at runtime is respected.
- [x] Commit detection, using real temporary git repos:
  - [x] A new commit → `celebrating`.
  - [x] `git checkout` and `git status` → no celebration.
  - [x] It works in a worktree.
- [x] Idle monitor, with a fake `powerMonitor`:
  - [x] It crosses the threshold → `sleeping`.
  - [x] Lock → `sleeping`; unlock → `greeting`.
  - [x] 90 minutes active without a break → `stretch`.
- [x] App monitor:
  - [x] Recorded JSON lines are parsed into app events.
  - [x] Garbage lines are ignored.
  - [x] If the child process crashes, it restarts with backoff.
  - [x] On non-Windows it does nothing and doesn't spawn a process.
- [x] The PowerShell script is reviewed by reading it: no admin rights needed, no
      network, starts with `-NoProfile -ExecutionPolicy Bypass`, and polls at most once
      a second.
- [x] End-to-end in Electron: edit a file in a watched temporary repo → `focused`; commit
      → `celebrating`; simulated idle → `sleeping`.
- [x] Watcher CPU: with a watched folder of 10,000 files, the app stays idle with no
      events once the initial scan finishes.

### M8 — Settings window and polish
- [x] Every field in the config schema has a control in the settings window. A test
      compares the schema keys against the form fields.
- [x] Invalid input (for example a bad regex, or idle minutes of 0) is rejected with a
      message and never saved.
- [x] Adding a folder through the folder picker (stubbed in tests) saves it, and the
      watcher picks it up without a restart.
- [x] Changing the pet swaps it live, and shuffle daily picks a different pet when the
      date changes (fake clock).
- [x] The hooks panel shows the true status, and install/remove work from the UI.
- [x] Launch at login calls `app.setLoginItemSettings` (spied in tests).
- [x] Settings survive an app restart.
- [x] The settings window passes security section E.
- [x] Screenshot of the settings window reviewed.

### M9 — Packaging, Windows CI, final README
- [x] `electron-builder` produces an NSIS installer and a portable `.exe` on Windows CI,
      uploaded as artifacts.
- [x] Windows CI passes the unit tests, the Electron smoke test, and the foreground-app
      monitor smoke test (it prints at least one valid JSON line within 10s).
- [x] The README covers every section planned in the skeleton, and its setup steps work
      from a clean clone. The Linux-runnable steps are followed exactly by me; the
      Windows-only steps are checked by CI where possible.
- [x] A full-app code review is done, and its findings are fixed or logged in the
      backlog.
- [x] The ROADMAP status table shows every milestone `Done`.

### M10 — Quick hide and show
- [x] The tray item hides the pet and then shows it again, and its label says which it
      will do.
- [x] The default shortcut is registered at start; changing it in Settings registers the
      new one and frees the old one; clearing it turns it off.
- [x] A shortcut that can't be registered (another app owns it) is reported in Settings,
      and the app carries on.
- [x] Invalid shortcuts (no modifier, unknown keys) are rejected with a message and
      never saved.
- [x] Events that arrive while the pet is hidden still change its mood: it is in the
      right state when shown.
- [x] Starting the app again while the pet is hidden shows it.
- [x] After a restart the pet is shown, whatever it was before.
- [x] The settings window passes security section E, and its screenshot is reviewed.

### M11 — A short GUIDE.md
- [x] `GUIDE.md` is at most 80 lines and gives one path through setup, with anything
      less common linked to the README.
- [x] Every name it tells you to click (tray items, settings, buttons) exists in the app
      exactly as written; a test checks this.
- [x] Every step was followed against the running app (the settings window and the
      tray menu), and each Windows-only step against what CI builds.
- [x] The README links to it near the top.

### M12 — Low-battery panic
- [x] Engine: the panic starts at or below the threshold only when on battery with a
      battery present, stops when charging or above it, is off at 0, beats every other
      mood, and sets aside the meeting and fullscreen modifiers (unit tests, including
      every pair in the priority table).
- [x] All six pets have the `low-battery` animation; the gallery shows every pet in all
      19 states, and I've looked at each.
- [x] The pet runs to the right-hand end of the strip, faces right and points; a click
      then asks for battery settings instead of petting.
- [x] Windows: the PowerShell monitor's battery lines are parsed (recorded output in
      unit tests), a PC with no battery never panics, and on Windows CI the built app
      reports the battery (as "no battery" on the runner).
- [x] The main process opens only `ms-settings:batterysaver`, only when asked by the
      pet window, and only on Windows.
- [x] Battery events get through "Pause reactions"; a pet hidden with Ctrl+Alt+P comes
      back once when the panic starts.
- [x] The setting is in the settings window, validated, and applied live.

### M13 — Releases and versions (v1.0.0)
- [x] The version is 1.0.0 everywhere it appears (`package.json`, the tray, the settings
      window, the installer) and `CHANGELOG.md` has a 1.0.0 entry.
- [x] A release tag that doesn't match `package.json`, or has no changelog entry, stops
      the release (tested).
- [x] The release notes are the changelog's section for that version (tested).
- [x] The v1.0.0 release exists with `DesktopPet-Setup.exe` and
      `DesktopPet-Portable.exe`, built and tested by the release workflow.
- [x] The GUIDE's and README's download link is the "latest" link to that installer
      file, and a test keeps it matching the workflow's file name.

---

## 3. Checks on a real Windows machine (for you, once the app is complete)

These can't be done from Linux or fully from CI.

1. The pet sits just above the taskbar and walks the full width, with the taskbar at the
   bottom, top, or set to auto-hide.
2. The window background is truly transparent: no black or white box behind the pet.
3. You can click the desktop and other windows through the strip, but not through the
   pet itself.
4. The pet stays on top of normal windows, and hides if an app goes fullscreen with
   "hide when fullscreen" on. A maximized window doesn't hide it, also with the taskbar
   set to auto-hide.
5. After installing the hooks and starting a new Claude Code session in a watched folder:
   - the pet sweats while Claude works
   - it waves when Claude asks for permission
   - it's happy when Claude finishes
6. The same works with Claude Code running in WSL, if you use it there. Follow the README
   WSL section.
7. Opening Spotify, Zoom or Teams, a Steam game, or YouTube changes the pet's mood. The
   app items under Test reactions each show for about 10 seconds.
8. Going idle for 5 minutes makes it sleep; locking and unlocking makes it greet you.
9. Launch at login starts the pet after you sign in again.
10. The installer installs cleanly and the app uninstalls cleanly. Uninstalling the hooks
    first restores `settings.json`.
11. Ctrl+Alt+P hides and shows the pet from any app, and so does the tray item. Settings
    refuses a shortcut with one modifier, such as Ctrl+C.
12. On a laptop, unplugged and at or below 10% (or with the level raised in Settings to
    just above the current charge): the pet runs to the bottom-right, points at the
    battery icon and panics; clicking it opens Windows' battery settings; plugging in
    calms it.
13. The GUIDE's **DesktopPet-Setup.exe** link downloads the newest release; the tray
    menu's top line and the Settings window show its version. Installing a newer
    release over it (after quitting the pet) replaces the app and keeps the pet, the
    folders and the settings.
14. Pick the pet up and carry it to the top of the screen: it follows the pointer all the
    way, drops back to the taskbar when you let go, and the screen behind works as normal
    afterwards. Move the Opacity slider in Settings and the pet fades as you do.
15. Right-click the pet: the same menu as the tray icon opens by the pointer, its items
    work, and clicking elsewhere or pressing Esc closes it.
16. On a new install (or after deleting `%APPDATA%\desktop-pet`): the pet runs in from the
    left of the screen, says hi by name and gives its two tips; the next start just says
    "Hi!". Switching to a pet you haven't met has it run in and say its name.
17. Leave the pet alone for a while with nothing else going on: every few minutes it
    chases a butterfly, plays with a ball, or sits down and looks around, and anything
    else (Claude, an app, clicking it) interrupts at once. Turning off **Little idle
    moments** in Settings stops them.
18. Turn on GitHub Pages once (**Settings** → **Pages** → **Source: GitHub Actions**) and
    run the **Pages** workflow on `main`. Then open
    <https://parthmehta005.github.io/desktop-pet/> on your PC and on your phone: the pet
    runs in and says hi, you can pet it, carry it and switch pets, and **Download for
    Windows** gets the newest installer. The phone says the app is for Windows.

---

## 4. Review log

One row per milestone, added when its gate passes. Exceptions and notes go in the last
column.

| Milestone | Final commit | Date | Lint | Unit | Browser | Electron | CI Linux | CI Windows | Notes |
|---|---|---|---|---|---|---|---|---|---|
| M0 | `cc7b618` | 2026-11-26 | n/a | n/a | n/a | n/a | n/a | n/a | Planning docs only. Approved by the user before M1 started |
| M1 | `804d034` | 2026-11-26 | Pass | 291/291, 3 runs in a row | n/a | n/a | Pass | Pass | All 11 M1 commits pass on their own from `npm ci`. 132 pairwise priority tests; only the two documented bedtime pairs switch the lower mood off. Changes from the plan: `stretch` now outranks `bedtime` (otherwise the break reminder could never appear late at night), and an `alertTimeoutMinutes` setting (default 30) was added so an unanswered alert can't stick forever. Review fixes: removed an unused engine parameter, corrected the purity rule in CLAUDE.md |
| M2 | `9c05023` | 2026-11-26 | Pass | 315/315, 3 runs in a row | 8/8, 3 runs in a row | n/a | Pass | Pass (unit on Windows, browser tests on Linux) | All 9 M2 commits pass lint, unit and browser tests on their own. I looked at the gallery at several animation frames and on both backgrounds; per-state screenshots are in `test-results/screenshots/`. Changes from the plan: `rig.js` and `props.js` are single files rather than folders; added a `headSize` anchor for headphones; landing squash is a `.landing` class the controller adds in M4 |
| M3 | `3497a25` | 2026-11-26 | Pass | 316/316, 3 runs in a row | 48/48, 3 runs in a row | n/a | Pass | Pass (unit on Windows, browser tests on Linux) | All 7 M3 commits pass lint, unit and browser tests on their own. I looked at every pet's full state grid and a side-by-side lineup on dark; all six are distinct. Nimbus is lavender with a cloud crest, mint ear pods, a dark LED visor and a chest heart. One slip: an M3 commit was first made with a failing test (the pipe hid the exit code); it was amended before pushing, and commits now go through a script that checks real exit codes |
| M4 | `437c4d4` | 2026-11-26 | Pass | 317/317, 3 runs in a row | 79/79, 3 runs in a row | n/a | Pass | Pass (unit on Windows, browser tests on Linux) | All 6 M4 commits pass on their own. The stage is its own page, `preview/stage.html`. For deterministic tests the stage takes `?time=HH:MM` (tests start at noon, so real-world bedtime can't leak in) and the controller keeps a short mood history (brief moods flash by at high clock speeds). Two first-run test failures were test-timing assumptions, not app bugs: a session going stale at 1 hour/second, and a 12s reminder lasting milliseconds. Screenshots of both wallpapers reviewed. README "Browser preview" section written |
| M5 | `7f3c951` | 2026-11-26 | Pass | 337/337, 3 runs in a row | 79/79, 3 runs in a row | 26/26, 3 runs in a row | Pass (unit + Electron on Linux) | Pass (unit) | All 7 M5 commits pass every suite on their own. Resource use under xvfb with software rendering: about 3% CPU and 560 MB across 4 Electron processes while wandering (`test-results/electron-metrics.json`). The window screenshot was reviewed. Additions beyond the plan: windows load over a privileged `app://` protocol that only serves `src/renderer` and `src/core` (so CSP `'self'` works without `file://`); Chromium background networking is off; an engine `reset` event lets "Pause reactions" calm the pet at once. Test-only: Electron launches with `--no-sandbox` when running as root or on CI, never in the app. The Windows Electron smoke test comes in M9 as planned |
| M6 | `0817beb` | 2026-11-27 | Pass | 378/378, 3 runs in a row | 79/79, 3 runs in a row | 33/33, 3 runs in a row | Pass (unit, browser, Electron) | Pass (unit) | All 10 M6 commits pass every suite on their own. The per-commit re-run used `TZ=Pacific/Honolulu` (daytime) because commits before `acf4a1d` contain an M5 test that assumed daytime; the three full runs were at real UTC night time. Found and fixed along the way: that time-of-day test flaw (`acf4a1d`), and curl honouring `http_proxy` (the hook command now passes `--noproxy`). Additions: the settings folder is pinned to `<appData>/desktop-pet` so the command-line tool can find the token; `--wsl` installs; with no watched folders, every Claude session counts. Process slip: a commit was made with a failing test (the check output was piped, hiding its exit code); it was undone before pushing and redone after the fix |
| M7 | `7f525ce` | 2026-11-27 | Pass | 411/411, 3 runs in a row | 79/79, 3 runs in a row | 51/51, 3 runs in a row | Pass (unit, browser, Electron) | Pass (unit) | Every M7 commit passes every suite on its own, re-checked after the fixes below. The three full runs were at `c0327ef`, which includes all of M7 and the M8 work that came between its fixes. A 10,000-file folder: first scan about 1.1 s, then 0.3 ms of CPU over 3 s idle and no events. The PowerShell script was reviewed by reading: no admin rights or network, started with `-NoProfile -NonInteractive -ExecutionPolicy Bypass -EncodedCommand`, checks once a second, and exits with the pet; it runs for real on Windows CI in M9. CI found three real bugs after the M7 commits, each fixed with a test that fails on the old code: settings reported as saved before they were on disk (`5fb1d5f`), commits missed on Windows because paths were compared as raw strings (`0c83396`), and a commit made straight after another going unnoticed because chokidar drops a change within 50 ms of the last one (`7f525ce`). One gate run failed because two test runs shared ports; runs now pick free ports (`5043278`), and three quiet reruns were green |
| M8 | `97cad29` | 2026-11-27 | Pass | 411/411, 3 runs in a row | 79/79, 3 runs in a row | 51/51, 3 runs in a row | Pass (unit, browser, Electron) | Pass (unit) | Every M8 commit passes every suite on its own; the three full runs were at `c0327ef`, and the last commit (`97cad29`, CSS only) passed every suite too. The commit list was revised: the form is generated from one field list, so the window and the simple controls came together. The settings window's own tests found an accessibility bug (labels named the wrong element, and the folder and rule fields' titles replaced their buttons' names), fixed in `fd8eda5`. CI found two quick list edits losing one (each built on a stale copy of the settings); saves now run one at a time and build on the latest settings (`c0327ef`), tested with deliberately slowed saves that fail on the old code. The settings window screenshot was reviewed; the pet cards now sit in one row of six (`97cad29`). Launch at login is recorded rather than applied in tests, and the hooks panel is tested against a temporary Claude folder |
| M9 | `8aa5a75` | 2026-11-27 | Pass | 414/414, 3 runs in a row | 79/79, 3 runs in a row | 55/55, 3 runs in a row | Pass (unit, browser, Electron, built app) | Pass (unit, the whole Electron suite, installer and portable build, built-app tests) | Every M9 commit passes every suite on its own, including the new built-app suite. In the first set of three full runs, run 2 had one Electron failure while I was running other Electron tests on the same machine; that script didn't keep the output, so which test is unknown. Three more runs with nothing else running, keeping every log, were all green (414 unit, 79 browser, 55 Electron, 3 built-app), and the gate scripts now keep their logs. On Windows CI the whole Electron suite passes, electron-builder makes `DesktopPet-Setup-0.1.0.exe` and `DesktopPet-0.1.0-portable.exe` (uploaded as the `desktop-pet-windows` artifact), and the built app passes its tests, with the foreground-app monitor reporting in 3.6 s (limit 10 s). The README's Linux-runnable steps were followed from a fresh clone of the pushed branch (the README's clone command gets `main`, which has none of this until the branch is merged): clone, `npm install`, `npm start` (under xvfb, with `--no-sandbox` because the container runs as root), the preview, lint, unit tests, the hooks commands on temporary files, `dist:dir` with `test:packaged`, and `build:icons` (no changes). The full-app review found and fixed, each with a test that fails without the fix: the portable app registering its temporary copy to start at sign-in; a new hook port still showing the hooks as connected; hooks installed elsewhere not showing until a restart; a crashed pet page staying empty; a second launch doing nothing visible (it now opens the settings); a byte-order mark making config.json look corrupt and Claude's settings.json unreadable; and overlapping folder changes watching a folder twice and leaking watchers. The rest went to the backlog: hardening fuses, code signing, WSL hooks from the settings window, and remembering busy Claude sessions across a page reload. `npm audit`: no runtime advisories; one moderate advisory in a build-time dependency of electron-builder |
| M10 | `a8dd8c5` | 2026-11-27 | Pass | 420/420, 3 runs in a row | 79/79, 3 runs in a row | 65/65, 3 runs in a row | Pass (unit, browser, Electron, built app) | Pass (unit, the whole Electron suite, installer build, built-app tests) | Asked for after M9. Every M10 commit passes every suite on its own, including the built-app tests, and every log was kept this time. The plan's commit list was regrouped before any code: the setting, its registration and its Settings field went in one commit, since every setting must have a control in the window. Electron's own `globalShortcut.isRegistered` is checked for registering, freeing and turning off; a clash is simulated by registering the shortcut first, which Electron refuses as it would for another app. Windows CI found a race in the tests: they waited for the pet's page but not for the app to finish starting, so a test could read the hooks status as "unknown"; the main process now marks when start-up is done and tests wait for it (`a8dd8c5`), shown failing and then passing with start-up slowed by two seconds. Tests can't press real keys, so I checked by hand on Linux too: real X key presses of Ctrl+Alt+P (sent with XTest) hid the pet and brought it back. On Windows that check is step 11 of §3. The settings window screenshot was reviewed (System section). Defaults chosen and told to you: Ctrl+Alt+P, and the pet is always shown after a restart |
| M11 | `aafd4d3` | 2026-11-27 | Pass | 423/423, 3 runs in a row | 79/79, 3 runs in a row | 66/66, 3 runs in a row | Pass (unit, browser, Electron, built app) | Pass (unit, the whole Electron suite, installer build, built-app tests) | Asked for after M10. `GUIDE.md` is 61 lines with one setup path; WSL and building from source link to the README. A unit test checks its length and that every name it tells you to click exists in the app exactly as written; it caught a setting name split across two lines while I wrote it. An Electron test follows the guide in the real app from installing the hooks to quitting; it failed once while I wrote it, checking the window was visible a moment before it appeared, so it now waits for the window, and then passed 10 runs in a row. Downloading and installing (step 1) can't run here; CI's Windows job builds and tests exactly what it downloads After merging, CI on `main` failed the crash-recovery test once with "Target crashed" from inside Playwright (the same commit had passed on the branch, and 45 times here): after a real renderer crash Playwright keeps the reloaded page marked as crashed. The test now raises Electron's crash event instead, and also checks that a page that keeps crashing stops being reloaded (`92aad42`); three full runs from a clean install and CI were green again |
| M12 | `ca05b78` | 2026-11-27 | Pass | 461/461, 3 runs in a row | 82/82, 3 runs in a row | 72/72, 3 runs in a row | Pass (unit, browser, Electron, built app) | Pass (unit, the real monitor script, the whole Electron suite, installer build, built-app tests) | Asked for after M11, with your answers: point at the battery icon and open battery settings on a click, 10% by default, beats everything including meetings. Every M12 commit passes every suite on its own and every log was kept. I looked at the new animation for all six pets on light and dark, and at the stage with the pet in the corner. The commit list was regrouped (a new mood needs its look, and a new setting its control, in the same commit). Windows CI found three things, each fixed: (1) a real Windows bug, settings lost without a word when config.json was briefly locked by another program (here the test reading it; on a PC antivirus or an indexer), now retried for about 2s, with a message in the settings window if it still fails (`1fa838b`); (2) the new PowerShell battery code could not be compiled here, so a Windows-only test now runs the real script on CI and shows its errors, and the app reports the script's stderr if it stops (`ffe9e26`, `5e35cfe`); (3) the monitor's very first start on a fresh CI machine took 13.4s (1.5s afterwards), so the built-app test's 10s limit was raised to 30s, and it now fails with the monitor's own errors (`ca05b78`). On the CI runner the built app reports its battery as 100%, charging, none fitted, as expected. Real key presses and a real low battery on a laptop are step 12 of §3 |
| M13 | `ff01061` | 2026-11-27 | Pass | 467/467, 3 runs in a row | 82/82, 3 runs in a row | 73/73, 3 runs in a row | Pass (unit, browser, Electron, built app) | Pass (unit, the real monitor script, the whole Electron suite, installer build, built-app tests), and the release run | Asked for after M12: one simple download link, and semver versions starting at v1.0.0 (1.0.0 rather than 0.x because every planned feature is built and tested). Every M13 commit from `b373381` to `c1e8079` passes every suite on its own, then three full runs in a row were green with every log kept. `ff01061` changes only the release workflow, a unit test and the docs, and passed every suite once. CI's Windows job builds `DesktopPet-Setup-1.0.0.exe` and `DesktopPet-1.0.0-portable.exe`. The release went out from the Actions tab on `main`: the run passed every step on Windows in 6m46s (tag and changelog checks, lint, unit, the real monitor script, the Electron suite, the installer build, the built-app tests). It then tagged `ff01061` as `v1.0.0` and published both files under their fixed names, with the 1.0.0 changelog entry as the notes. `releases/latest/download/DesktopPet-Setup.exe`, the GUIDE's link, redirects to v1.0.0. The file it downloads is a Windows program of 121,638,531 bytes, version 1.0.0.0, and its SHA-256 matches the release's. Two things changed along the way: (1) the release job first ran every step in bash, so its test steps now use the same shell as CI's Windows job (`c1e8079`); (2) this session's git proxy refused to push the tag (HTTP 403), so the release now runs from the Actions tab and makes its own tag on the tested commit, which also makes releasing one click for you (`ff01061`). Before any real run, the tag and publish scripts were dry-run with a scratch repository and a stand-in `gh`: 5 cases for the tag (no tag yet, a tag on this commit, a tag on another commit, another branch, a pushed tag) and 3 for publishing (new, re-run over an existing release, pre-release). Linux and CI can't check installing it, or installing a newer version over it while keeping the settings: that is step 13 of §3. SmartScreen still warns, because the app isn't code-signed (backlog) |
| CI plans | `dbfc672` | 2026-11-28 | Pass | 483/483 | 82/82 | 73/73 | Pass: full plan, every job | Pass: full plan, both Windows jobs at the same time | Asked for after M13: CI that runs only the checks a commit needs, with no risk. The first after-M13 change, with Conventional Commits and no milestone number. Each of the five commits passes every suite on its own. Checked live on GitHub, one case each: `41fdb25` (code) took the full plan and every job ran, in 4m09s instead of about 6 (the Windows app tests 2m40s and the installer 3m59s now run at the same time). `dbfc672` (docs only) took the docs plan: lint and unit tests on Ubuntu and Windows, the rest skipped, 55s. `main` fast-forwarded to `dbfc672` took the none plan: nothing more ran, 10s. Before that, the planner was run against this repository's real history, and its tests cover the rest with real git histories: a rename into `docs/`, a merge as a pull request sees it, a commit that passed on another branch, a failed or cancelled run, a run by hand, and GitHub being unreachable. Every case that could hide a problem comes out as full. The workflow test fails if a check is dropped, if a job doesn't wait for the plan, or if an empty or unknown plan would skip anything; I broke it each of those ways to see it fail. A guard test fails if docs are ever shipped, or read by the app or by the suites the docs plan skips. Locally, Node's `fetch` reached GitHub without the proxy and hit the anonymous rate limit; the planner fell back to full, as it should. CI uses the run's token. Not checked live: a pull request run (no pull request was opened), which the tests cover |
| New pet lineup | `a1d5374` | 2026-11-28 | Pass | 485/485, 3 runs in a row | 75/75, 3 runs in a row | 73/73, 3 runs in a row | Pass: full plan, every job (push and pull request runs) | Pass: full plan, both Windows jobs (push and pull request runs) | Asked for after the CI change: you found the six pets too alike, picked three of eleven concepts (Maple recoloured sky blue as a "Blue panda", Hum as it was, Mango in light and dark green with purple), and kept Mochi and Pip. Biscuit, Axo, Bolt and Nimbus are removed; nobody uses the app yet, so there's no migration, and a new test checks a saved removed pet falls back to Mochi with the other settings kept. Built on `feat/new-pets` and merged through pull request #1, as you asked. Each of the three commits passes every suite on its own, then three full runs in a row were green with every log kept. I looked at all 19 states of each new pet on light and dark backgrounds, at the settings window with its five cards in one row, and at the new README picture. Found while building: the new pets' wings and tail are their `tail` part, and their own tail animation would have kept running while asleep or in a meeting, because pets.css comes after the shared rules with selectors no more specific (the removed corgi's tail had that problem too). Each new pet now says what happens then, and a test checks every pet with its own tail animation does. Mango's wings first reached x = 20, outside the shared footprint (26 to 182); they were drawn in to 28 before the footprint test ran. The browser suite has 7 tests per pet, so 7 fewer than before; none were skipped. Both pull request CI runs took the full plan, the first live pull request run of the new CI plans |
| Drag higher and opacity | `7f80325` | 2026-11-28 | Pass | 487/487, 3 runs in a row | 75/75, 3 runs in a row | 78/78, 3 runs in a row | Pass: full plan, every job (push and pull request runs) | Pass: full plan, both Windows jobs, including the new carrying and opacity tests (push and pull request runs) | Asked for after the new pets: you couldn't drag the pet above a certain height, and wanted an opacity slider like size and speed. You were right about the drag: the pet's window is only as tall as the pet plus room for bubbles (250 px at normal size) and dragging stopped at its top, about 110 px up. Now the window fills the work area while the pet is carried or falling, keeping its bottom edge, and goes back to a strip once the pet lands, or if the page reloads or crashes mid-carry. The carrying test fails without the fix. Opacity is a new slider (20% to 100%, default 100%, never lower so the pet can't vanish by accident) that stacks with the meeting fade. Merged through pull request #2. Each of the four commits passes every suite on its own, then three full runs in a row were green with every log kept. I looked at the settings window with the new slider. Also fixed: the README's settings reference still listed the four removed pets. Not checkable here: carrying the pet with a real mouse on a Windows desktop (CI runs the same Electron tests on Windows); added as step 14 of §3 |
| Right-click menu | `195d603` | 2026-11-28 | Pass | 487/487, 3 runs in a row | 76/76, 3 runs in a row | 82/82, 3 runs in a row | Pass: full plan, every job (push and pull request runs) | Pass: full plan, both Windows jobs; the menu test saw it open through the tray icon (push and pull request runs) | Asked for after the opacity change: a right-click on the pet did nothing (you were right), and now opens the same menu as the tray icon, built from the same template. On Windows it opens through the tray icon, which suits a window that never takes focus; elsewhere over the pet's window. The first change built with your new default flow, now written into CLAUDE.md and REVIEW.md §1 H: its own branch, pull request #3, green CI on both runs, then merge and green CI on main. Each of the three commits passes every suite on its own, then three full runs in a row were green with every log kept. The main menu test fails without the change. Seeing the real menu pop up on a Windows desktop needs a person: step 15 of §3 |
| Pet entrance | `9223f45` | 2026-11-29 | Pass | 493/493, 3 runs in a row | 82/82, 3 runs in a row | 85/85, 3 runs in a row | Pass: full plan, every job (push and pull request runs) | Pass: full plan, both Windows jobs (push and pull request runs) | Item 6 from your list, as you chose (first launch and new pets): the very first pet runs in from the left edge, says "Hi, I'm <name>!" and gives two tips; a pet you haven't met introduces itself when you switch to it. Pets met are kept in config.json (metPets, internal); removed ids are dropped quietly; a 1.0.0 install sees the entrance once. Built with the default flow: branch, pull request #4, green CI, merge. Each of the four commits passes every suite on its own, then three full runs in a row were green with every log kept. Found while building: a pet could wander towards the screen edge while still talking, clipping the longer tip bubbles, so it now stands still while it introduces itself (a test checks the bubbles stay on screen). The first-run config tests now expect Mochi to be remembered as met, and the other tests start with every pet met. I looked at a tip bubble in the preview. Seeing the entrance on a real Windows desktop needs a person: step 16 of §3 |
| Idle moments | `7960b38` | 2026-11-29 | Pass | 558/558, 3 runs in a row | 89/89, 3 runs in a row | 86/86, 3 runs in a row | Pass: full plan, every job (push and pull request runs) | Pass: full plan, both Windows jobs (push and pull request runs) | Item 8 from your list, as you chose: a butterfly, a ball, and sitting and looking around, for all five pets (22 states now). After 3 to 5 minutes of plain wandering the pet has one at random; anything else wins at once, and none happen in a meeting, over a fullscreen app, while carried or introducing itself. A new **Little idle moments** switch (on by default) turns them off. Built with the default flow: branch, pull request #5. CI caught a real test problem the first time: the new Idle moments buttons made the preview's button panel taller than CI's window, so pressing **Low battery** scrolled the pet off the top and the battery test's click missed it. A diagnostic commit showed where the click landed; the test now brings the pet into view first. With the panel made as tall here, the old test fails and the new one passes. Locally the gallery screenshot test timed out once at `e86ee7d` while I was running those checks at the same time; on a quiet machine that commit passes every suite (all logs kept). Each of the six commits passes every suite on its own, then three full runs in a row were green. I looked at the three new states for all five pets in the gallery, and at the README picture of all 22. Watching the moments on a real Windows desktop needs a person: step 17 of §3 |
| Download page | `663b7af` | 2026-11-29 | Pass | 569/569, 3 runs in a row | 97/97, 3 runs in a row | 86/86, 3 runs in a row | Pass: full plan, every job (push and pull request runs), and the new Pages workflow built the page on the pull request | Pass: full plan, both Windows jobs (push and pull request runs) | Item 5 from your list: a page to send friends, at https://parthmehta005.github.io/desktop-pet/ once Pages is turned on. It runs the app's own code: the pet runs in on a pretend taskbar and can be petted, carried and swapped; the download button uses the releases/latest link; cards of live pets, a Claude Code section and the setup steps follow. No requests to other sites, no tracking. `scripts/build-site.js` copies only what the page loads and refuses a broken page; the Pages workflow builds on every pull request and publishes only a commit CI passed on main. Built with the default flow: branch, pull request #6. Found while building: the phone test relied on the test browser's user agent (which says Windows), so it now names a phone's, and a new test checks Windows visitors never see the not-on-Windows note; and the page's "clicks go straight through it" line contradicted petting, so it now says clicks anywhere but the pet reach your apps. The gate caught a flaky test from idle moments: chasing the ball near the end of the stage, the pet turns around, and the test measured only where it ended (6px, from 39px before the edge). 40 measured runs all walked about 72px, so the test now counts every step; 40 runs in a row pass. Seven deliberate breaks of the workflow each fail its test, and dropping one file from the build fails the built-page test. Every commit passes every suite on its own, then three full runs in a row were green (all logs kept). I looked at the page at desktop width and as a phone. Not verifiable here: publishing, until Pages is set to GitHub Actions (step 18 of §3) |
| Windows test fixes | `d952eb3` | 2026-12-04 | Pass | 585/585, 3 runs in a row | 97/97, 3 runs in a row | 80/88 on the Windows 11 laptop, 3 runs in a row, with the same 8 failing on `main` there (6 off by a few pixels at 125% scaling, 2 inside the bedtime hours; both in the backlog); 88/88 on CI | Pass: full plan, every job (push and pull request runs) | Pass: full plan, both Windows jobs; the new fullscreen test ran under the runner's real PowerShell (push and pull request runs) | The three worst of the ten bugs from the 2026-12-03 test of 1.0.0 on your laptop, as you picked them. (1) With taskbar auto-hide on, a maximized window counted as fullscreen and hid the pet; a maximized window with a title bar no longer does. (2) The hide-or-show shortcut accepted Ctrl+C and broke copying everywhere; a shortcut now needs two modifiers, a few well-known ones are refused, and a saved one-modifier shortcut falls back to Ctrl+Alt+P. (3) The app items under Test reactions vanished at once; a test app reaction now holds for 10 seconds, then the pet goes back to the last real foreground app. Built by three subagents at once, one per bug in its own worktree. I reviewed each diff and reran its tests, and sent bug 3 back once: the pet stayed on the fake app if focus never changed during the hold. Every commit passed lint, unit, browser and the Windows monitor test on its own, with no new Electron failures. Pull request #7. Not checked by hand yet: auto-hide with a maximized window, a Store app in fullscreen, Ctrl+C refused in Settings, the test items. No release, as you asked. |
