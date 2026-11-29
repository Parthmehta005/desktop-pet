// The download page: a real pet on a pretend taskbar (the app's own controller, drawings
// and animations), a pet chooser, and live pets on the cards. No network requests.
import { createController } from './src/renderer/controller.js';
import { createPetView } from './src/renderer/pet-view.js';
import { getPet } from './src/renderer/pets/index.js';
import { PETS } from './src/core/pets.js';
import { MOODS } from './src/core/moods.js';

// The demo's clock runs a little fast, so its idle moments come along within a minute.
// It starts at noon, so it's never bedtime here.
const SPEED = 15;
const started = Date.now();
const noon = new Date();
noon.setHours(12, 0, 0, 0);
const now = () => noon.getTime() + (Date.now() - started) * SPEED;

const strip = document.getElementById('strip');
const small = strip.clientWidth < 520;
const controller = createController({
  strip,
  pet: getPet('cat'),
  // Smaller on phones; no stretch nudges or bedtime on a web page.
  config: { petSize: small ? 0.7 : 1, breakReminderMinutes: 0, bedtime: null },
  now,
});
controller.introduce({ event: { type: 'app-start' } });

// The chooser: each pet runs in and introduces itself.
const chooser = document.getElementById('chooser');
for (const { id, name, species } of PETS) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.pet = id;
  button.setAttribute('aria-pressed', String(id === 'cat'));
  button.setAttribute('aria-label', `${name} the ${species.toLowerCase()}`);
  const face = createPetView(getPet(id), { state: 'wander' });
  face.element.classList.add('chip-pet');
  const label = document.createElement('span');
  label.textContent = name;
  button.append(face.element, label);
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    for (const other of chooser.children) other.setAttribute('aria-pressed', String(other === button));
    controller.setPet(getPet(id));
    controller.introduce();
  });
  chooser.append(button);
}

// Live pets on the cards and in the Claude Code section.
for (const el of document.querySelectorAll('.card[data-pet], .claude-pet[data-pet]')) {
  const { pet, state } = el.dataset;
  const view = createPetView(getPet(pet), { state, bubble: MOODS[state]?.bubble ?? null });
  (el.querySelector('.card-pet') ?? el).append(view.element);
}

// The app is for Windows: say so on anything else.
if (!/Windows/i.test(navigator.userAgent)) document.getElementById('not-windows').hidden = false;

// For tests.
window.__site = { controller };
document.body.dataset.ready = 'true';
