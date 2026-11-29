// The desktop pet window: runs the controller and connects it to the main process
// through the preload bridge (window.desktopPet).
import { createController, FIRST_HINTS } from './controller.js';
import { getPet } from './pets/index.js';

const bridge = window.desktopPet;
const strip = document.getElementById('strip');

const { config } = await bridge.getConfig();

const controller = createController({
  strip,
  pet: getPet(config.pet),
  config,
  onHoverChange: (over) => bridge.setInteractive(over),
  onBatteryClick: () => bridge.openBatterySettings(),
  onLiftChange: (lifted) => bridge.setLifted(lifted),
  onMenu: () => bridge.openMenu(),
});

// Pets you haven't met run in and introduce themselves, once. The very first one also
// gives the hints (how to open the menu, that it can be carried).
const met = new Set(config.metPets ?? []);
function meet(petId, event) {
  const hints = met.size === 0 ? FIRST_HINTS : [];
  met.add(petId);
  bridge.metPet(petId);
  controller.introduce({ hints, event });
}

bridge.onEvent((event) => controller.dispatch(event));
bridge.onConfig((changes) => {
  for (const petId of changes.metPets ?? []) met.add(petId);
  if (changes.pet) {
    controller.setPet(getPet(changes.pet));
    if (!met.has(changes.pet)) meet(changes.pet, { type: 'greet' });
  }
  controller.setConfig(changes);
});

if (met.has(config.pet)) controller.dispatch({ type: 'app-start' });
else meet(config.pet, { type: 'app-start' });

// Lets tests and the developer console look at the pet; it has no special powers.
window.__pet = { controller };
document.body.dataset.ready = 'true';
bridge.ready();
