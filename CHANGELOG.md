# Changelog

Every notable change to Desktop Pet. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html): a new MAJOR version for
changes that break existing settings or behaviour, MINOR for new features, PATCH for
fixes.

## [Unreleased]

### Added
- An Opacity slider in Settings, under Your pet: make the pet see-through, from 100%
  down to 20%.
- Right-click the pet for the same menu as the tray icon.
- An entrance: the first time, the pet runs in from the edge of the screen, says hi by
  name and gives two tips. Each pet you switch to for the first time introduces itself.
- Idle moments: every few minutes, when nothing else is going on, the pet chases a
  butterfly, plays with a ball, or sits and looks around. Turn them off with Little idle
  moments in Settings.
- A download page to send friends, with a live pet to play with:
  <https://parthmehta005.github.io/desktop-pet/>.

### Changed
- A new lineup of five pets. Mochi the cat and Pip the penguin stay, and three new ones
  join: Maple the blue panda, with a big bubbly ringed tail; Hum the bumblebee, whose
  wings buzz; and Mango the green fruit bat, with purple wings and a little fang.

### Removed
- Biscuit the corgi, Axo the axolotl, Bolt the robot and Nimbus the care-bot. If one of
  them was your pet, Mochi takes over; your other settings are kept.

### Fixed
- You can carry the pet anywhere above the taskbar. It used to stop about 110 pixels up,
  at the top of its own short window; now the window grows while you hold the pet and
  shrinks back once it lands.
- With the taskbar set to auto-hide, a maximized window no longer hides the pet as if it
  were fullscreen.
- The hide-or-show shortcut can no longer be set to Ctrl+C or another shortcut that apps
  use: it now needs two modifiers, like Ctrl+Alt+P. If an older version saved one, the
  pet uses Ctrl+Alt+P instead.
- The app items under Test reactions (music, a meeting, a game, a video, fullscreen, back
  to work) now show for 10 seconds instead of vanishing at once.

## [1.0.0] - 2026-11-27

The first release.

### Added
- Six pets to choose from, Mochi the cat, Biscuit the corgi, Pip the penguin, Axo the
  axolotl, Bolt the robot and Nimbus the soft care-bot, each with 19 animations, and a
  different pet every day if you like.
- A transparent, always-on-top strip along the taskbar where the pet walks about; clicks
  pass through everywhere except the pet, which you can pet, pick up and drop.
- Claude Code reactions through hooks: sweating while Claude works (more with several
  sessions), waving when Claude needs you, cheering when it finishes, and a "done" flag
  if it finished while you were away. Works with Claude Code on Windows and in WSL.
- Your activity: typing while you edit files in watched folders, confetti on commits,
  sleeping when you're idle or locked, a greeting when you're back, a stretch reminder
  and a bedtime nightcap.
- App moods on Windows: headphones for music, popcorn for videos, a controller for
  games, quiet during meetings, hidden over fullscreen apps, and rules you can edit.
- Low-battery panic: unplugged at 10% or less, the pet runs to the battery icon and
  points at it; a click opens Windows' battery settings.
- Quick hide and show with Ctrl+Alt+P or the tray.
- A settings window for everything, with changes applied as you make them.
- A Windows installer and a portable app, published on GitHub Releases with a link
  that always downloads the newest version; the version is shown in the tray menu and
  the settings window.
- A one-page guide (GUIDE.md), and a browser preview of every pet and animation.

[Unreleased]: https://github.com/Parthmehta005/desktop-pet/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/Parthmehta005/desktop-pet/releases/tag/v1.0.0
