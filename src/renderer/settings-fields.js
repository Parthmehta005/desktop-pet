// What the settings window shows: every user-facing setting, grouped, with a label,
// help text and the kind of control. Pure, so a unit test can check it covers the whole
// config schema.
import { CONFIG_SCHEMA } from '../core/config.js';

export const SECTIONS = Object.freeze([
  { id: 'pet', title: 'Your pet', fields: ['pet', 'shuffleDaily', 'idleMoments', 'petSize', 'walkSpeed', 'petOpacity'] },
  {
    id: 'claude',
    title: 'Claude Code',
    fields: ['watchedFolders', 'reactToAllSessions', 'workingStaleMinutes', 'alertTimeoutMinutes', 'hookPort'],
  },
  {
    id: 'you',
    title: 'You',
    fields: ['idleMinutes', 'breakReminderMinutes', 'breakMinutes', 'bedtime', 'wakeTime', 'lowBatteryPercent'],
  },
  { id: 'apps', title: 'Apps', fields: ['quietDuringMeetings', 'hideWhenFullscreen', 'appRules'] },
  { id: 'system', title: 'System', fields: ['toggleShortcut', 'launchAtLogin', 'disableHardwareAcceleration'] },
].map((s) => Object.freeze({ ...s, fields: Object.freeze(s.fields) })));

/**
 * control: pets | checkbox | number | range | time | folders | rules | shortcut
 * A range shows its value with `unit` after it (1.25x), or as a percentage if `percent`.
 */
export const FIELDS = Object.freeze({
  pet: { label: 'Pet', control: 'pets', help: 'Who lives on your taskbar.' },
  shuffleDaily: { label: 'A different pet every day', control: 'checkbox', help: 'Picks a new pet each morning.' },
  idleMoments: {
    label: 'Little idle moments',
    control: 'checkbox',
    help: 'Every few minutes, when nothing else is going on, it chases a butterfly, plays with a ball, or sits and looks around.',
  },
  petSize: { label: 'Size', control: 'range', step: 0.05, unit: 'x', help: 'How big the pet is.' },
  walkSpeed: { label: 'Walking speed', control: 'range', step: 0.05, unit: 'x', help: 'How fast it strolls about.' },
  petOpacity: { label: 'Opacity', control: 'range', step: 0.05, percent: true, help: 'How see-through the pet is. At 100% it is solid.' },

  watchedFolders: {
    label: 'Watched folders',
    control: 'folders',
    help: 'Your repos. Edits here make the pet focused, commits make it celebrate, and only Claude sessions working in these folders count. With none, every Claude session counts.',
  },
  reactToAllSessions: { label: 'React to all Claude sessions', control: 'checkbox', help: 'Count Claude sessions in any folder, not just watched ones.' },
  workingStaleMinutes: { label: 'Stop sweating after a quiet spell of', control: 'number', unit: 'minutes', help: 'If a Claude session goes quiet (for example, you pressed Esc), the pet stops sweating after this long.' },
  alertTimeoutMinutes: { label: 'Give up waving after', control: 'number', unit: 'minutes', help: 'How long the pet keeps saying "Need you!" for an unanswered prompt.' },
  hookPort: { label: 'Hook port', control: 'number', help: 'The local port Claude Code\'s hooks talk to. Change it only if another program uses it, then reinstall the hooks.' },

  idleMinutes: { label: 'Fall asleep after', control: 'number', unit: 'minutes idle', help: 'No keyboard or mouse for this long and the pet curls up.' },
  breakReminderMinutes: { label: 'Stretch reminder every', control: 'number', unit: 'minutes (0 = off)', help: 'A nudge to take a break after this long without one.' },
  breakMinutes: { label: 'A break is at least', control: 'number', unit: 'minutes away', help: 'Being idle this long resets the stretch reminder.' },
  bedtime: { label: 'Bedtime', control: 'time', nullable: true, help: 'After this the pet wears its nightcap. Untick to turn it off.' },
  wakeTime: { label: 'Morning', control: 'time', help: 'When bedtime ends.' },
  lowBatteryPercent: {
    label: 'Panic about the battery at',
    control: 'number',
    unit: '% or less (0 = off)',
    help: 'Unplugged and this low, the pet runs to the battery icon and points at it. Click it to open battery settings.',
  },

  quietDuringMeetings: { label: 'Quiet during meetings', control: 'checkbox', help: 'Fades the pet, keeps it still and hides its speech bubbles in Zoom, Teams, Meet and Webex.' },
  hideWhenFullscreen: { label: 'Hide when something is fullscreen', control: 'checkbox', help: 'Games, videos and presentations.' },
  appRules: {
    label: 'App rules',
    control: 'rules',
    help: 'Match the app in front by process name, window title or install path (regular expressions, any case). The first matching rule wins.',
  },

  toggleShortcut: {
    label: 'Hide or show the pet',
    control: 'shortcut',
    nullable: true,
    help: 'A keyboard shortcut that works in any app. Click the box and press the keys you want; it needs two of Ctrl, Alt, Shift or the Windows key, like Ctrl+Alt+P.',
  },
  launchAtLogin: { label: 'Start when I sign in', control: 'checkbox', help: '' },
  disableHardwareAcceleration: {
    label: 'Turn off hardware acceleration',
    control: 'checkbox',
    help: 'Try this if you see a black or white box behind the pet. Takes effect after restarting the pet.',
  },
});

/** Settings the app manages itself and never shows. */
export const HIDDEN_FIELDS = Object.freeze(Object.keys(CONFIG_SCHEMA).filter((key) => CONFIG_SCHEMA[key].internal));

/** A slider's value as shown beside it: "1.25x", or "80%" for a percentage. */
export function rangeText(info, raw) {
  const n = Number(raw);
  return info.percent ? `${Math.round(n * 100)}%` : `${n.toFixed(2)}${info.unit ?? ''}`;
}
