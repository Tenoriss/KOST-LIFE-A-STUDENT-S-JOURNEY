export type InputAction =
  | 'interact'
  | 'cancel'
  | 'inventory'
  | 'map'
  | 'phone'
  | 'run'
  | 'pause'
  | 'controller';

export interface RemoteInputState {
  move: { x: number; y: number };
  buttons: Record<string, boolean>;
  timestamp: number;
}

/**
 * One input manager for keyboard/mouse and the smartphone controller.
 * Remote input never touches game objects directly: it only fills the same
 * action flags the keyboard uses.
 */
export class InputManager {
  readonly keys = new Set<string>();
  readonly remoteButtons = new Set<string>();
  remoteMove = { x: 0, y: 0 };
  remoteActive = false;
  pointer = { x: 0, y: 0, down: false };
  readonly actions = new Set<InputAction>();
  private readonly pressedThisFrame = new Set<InputAction>();
  readonly mouse = { x: 0, y: 0 };

  private readonly keyMap: Record<string, InputAction> = {
    KeyE: 'interact',
    KeyQ: 'interact',
    KeyB: 'cancel',
    KeyI: 'inventory',
    KeyM: 'map',
    KeyP: 'phone',
    ShiftLeft: 'run',
    ShiftRight: 'run',
    Escape: 'pause',
    Tab: 'controller',
  };

  constructor() {
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pointer.down = false;
      this.actions.clear();
      this.remoteButtons.clear();
    });
    window.addEventListener('pointermove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
    });
    window.addEventListener('pointerdown', (e) => {
      this.pointer.down = true;
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
    });
    window.addEventListener('pointerup', () => {
      this.pointer.down = false;
    });
  }

  private onKeyDown(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'Space') e.preventDefault();
    this.keys.add(e.code);
    const action = this.keyMap[e.code];
    if (action) {
      e.preventDefault();
      if (!this.actions.has(action)) this.pressedThisFrame.add(action);
      this.actions.add(action);
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  }

  private onKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
    const action = this.keyMap[e.code];
    if (action) this.actions.delete(action);
  }

  isDown(action: InputAction) {
    return this.actions.has(action) || this.remoteButtons.has(action);
  }

  /** Edge-triggered action: true only on the first frame of the press. */
  consume(action: InputAction) {
    if (this.pressedThisFrame.has(action)) {
      this.pressedThisFrame.delete(action);
      return true;
    }
    if (this.remoteButtons.has(action)) {
      // Controller buttons are level-triggered; consume them once per press.
      this.remoteButtons.delete(action);
      return true;
    }
    return false;
  }

  get movementVector() {
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0;
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
    let x = right - left;
    let y = down - up;
    const keyboardLength = Math.hypot(x, y);
    x = keyboardLength > 0 ? x / keyboardLength : 0;
    y = keyboardLength > 0 ? y / keyboardLength : 0;

    let rx = this.remoteMove.x;
    let ry = this.remoteMove.y;
    const remoteLength = Math.hypot(rx, ry);
    if (remoteLength > 0.01) {
      rx /= remoteLength;
      ry /= remoteLength;
    }
    const remoteActive = this.remoteActive && remoteLength > 0.01;
    if (remoteActive) {
      x = rx;
      y = ry;
    }
    return { x, y, remote: remoteActive };
  }

  applyRemoteState(state: Partial<RemoteInputState> | null) {
    if (!state) {
      this.remoteActive = false;
      this.remoteMove.x = 0;
      this.remoteMove.y = 0;
      return;
    }
    this.remoteActive = true;
    this.remoteMove.x = state.move?.x ?? 0;
    this.remoteMove.y = state.move?.y ?? 0;
    for (const button of ['interact', 'cancel', 'inventory', 'map', 'phone', 'run']) {
      this.remoteButtons.delete(button);
    }
    for (const [button, down] of Object.entries(state.buttons ?? {})) {
      if (!down) continue;
      const mapped = buttonMap[button] ?? button;
      if (mapped) this.remoteButtons.add(mapped);
    }
  }

  clearRemoteButtons() {
    this.remoteButtons.clear();
    this.remoteMove.x = 0;
    this.remoteMove.y = 0;
    this.remoteActive = false;
  }
}

const buttonMap: Record<string, string | null> = {
  A: 'interact',
  B: 'cancel',
  X: 'inventory',
  Y: 'phone',
  RUN: 'run',
  MAP: 'map',
};
