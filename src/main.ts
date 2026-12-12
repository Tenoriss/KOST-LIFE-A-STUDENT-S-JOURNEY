import { GameCore } from './GameCore';
import './styles.css';

const canvas = document.getElementById('scene') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-root') as HTMLElement;
const loading = document.getElementById('loading') as HTMLElement;
const loadingFill = document.getElementById('loading-fill') as HTMLElement;
const loadingNote = document.getElementById('loading-note') as HTMLElement;

const core = new GameCore(canvas, uiRoot);
(window as unknown as { __core: GameCore }).__core = core;
(window as unknown as { __openPhone: () => void }).__openPhone = () => core.openPhone();
// Open the menu immediately, underneath the loading overlay, so the entry
// screen exists even if timers or frames are throttled (background tab,
// resumed device). The overlay fades away and reveals it.
try {
  core.panels.openMainMenu();
} catch (error) {
  console.error('[kostlife] initial menu failed to open', error);
}
(window as unknown as { __openController: () => void }).__openController = () => core.openController();

// A short branded loading beat; all geometry is procedural, so this is mostly
// atmosphere plus the first WebGL shader compilation.
let progress = 18;
loadingFill.style.width = `${progress}%`;
const steps: Array<[number, string]> = [
  [34, 'Raising the walls…'],
  [58, 'Filling the rooms with light…'],
  [78, 'Hanging the lanterns…'],
  [92, 'Waking the neighbourhood…'],
];
let stepIndex = 0;
const timer = window.setInterval(() => {
  progress = Math.min(96, progress + 6);
  loadingFill.style.width = `${progress}%`;
  if (stepIndex < steps.length && progress >= steps[stepIndex][0]) {
    loadingNote.textContent = steps[stepIndex][1];
    stepIndex += 1;
  }
}, 160);

window.setTimeout(() => {
  window.clearInterval(timer);
  loadingFill.style.width = '100%';
  loadingNote.textContent = 'Press any key to begin';
  window.setTimeout(() => {
    loading.classList.add('fade-out');
    window.setTimeout(() => loading.remove(), 700);
    try {
      core.panels.openMainMenu();
    } catch (error) {
      console.error('[kostlife] main menu failed to open', error);
      core.hud.toast('Main menu unavailable — press Esc to retry.', 'warn');
    }
    // Safety net: if a frame was throttled before the first paint, reopen once.
    window.setTimeout(() => {
      if (!core.panels.isOpen()) {
        try {
          core.panels.openMainMenu();
        } catch (retryError) {
          console.error('[kostlife] main menu retry failed', retryError);
        }
      }
    }, 2600);
  }, 420);
}, 1400);

window.addEventListener('error', (event) => {
  console.error('[kostlife] runtime error', event.error ?? event.message);
});
window.addEventListener('unhandledrejection', (event) => {
  console.error('[kostlife] unhandled rejection', event.reason);
});

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  core.update(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
