import { sound } from '@/systems/SoundManager';

/**
 * One global input abstraction: keyboard + touch behind clean intents.
 */

const LEFT_KEYS = ['ArrowLeft', 'KeyA'];
const RIGHT_KEYS = ['ArrowRight', 'KeyD'];
const DOWN_KEYS = ['ArrowDown', 'KeyS'];
const AIM_UP_KEYS = ['ArrowUp', 'KeyW', 'Numpad8'];
const AIM_DOWN_KEYS = ['ArrowDown', 'KeyS', 'Numpad2'];
const JUMP_KEYS = ['Space', 'KeyZ', 'KeyW', 'ArrowUp'];
const SWORD_KEYS = ['KeyX', 'KeyJ'];
const GRAVITY_KEYS = ['KeyC', 'KeyK'];
const MUTE_KEYS = ['KeyM'];

const CAPTURED = new Set([
  ...LEFT_KEYS,
  ...RIGHT_KEYS,
  ...DOWN_KEYS,
  ...AIM_UP_KEYS,
  ...AIM_DOWN_KEYS,
  ...JUMP_KEYS,
  ...SWORD_KEYS,
  ...GRAVITY_KEYS,
  ...MUTE_KEYS,
]);

class InputManager {
  private held = new Set<string>();
  private jumpQueued = false;
  private swordQueued = false;
  private gravityQueued = false;
  private touch = { left: false, right: false, jump: false };

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    sound.unlock();
    if (CAPTURED.has(event.code)) {
      event.preventDefault();
      if (event.repeat) return;
      this.held.add(event.code);
      if (JUMP_KEYS.includes(event.code)) this.jumpQueued = true;
      if (SWORD_KEYS.includes(event.code)) this.swordQueued = true;
      if (GRAVITY_KEYS.includes(event.code)) this.gravityQueued = true;
      if (MUTE_KEYS.includes(event.code)) sound.toggleMute();
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (CAPTURED.has(event.code)) {
      event.preventDefault();
      this.held.delete(event.code);
    }
  };

  private onBlur = (): void => {
    this.held.clear();
    this.touch.left = this.touch.right = this.touch.jump = false;
  };

  get left(): boolean {
    return this.touch.left || LEFT_KEYS.some((k) => this.held.has(k));
  }

  get right(): boolean {
    return this.touch.right || RIGHT_KEYS.some((k) => this.held.has(k));
  }

  get down(): boolean {
    return DOWN_KEYS.some((k) => this.held.has(k));
  }

  /** Aim with the movement keys while firing the Gravity Gun. */
  aimVector(facing: number): { x: number; y: number } {
    let x = (this.right ? 1 : 0) - (this.left ? 1 : 0);
    let y = (AIM_DOWN_KEYS.some((k) => this.held.has(k)) ? 1 : 0) -
      (AIM_UP_KEYS.some((k) => this.held.has(k)) ? 1 : 0);
    if (x === 0 && y === 0) x = facing;
    const length = Math.hypot(x, y) || 1;
    return { x: x / length, y: y / length };
  }

  /** True while a jump button is held — used for variable jump height. */
  get jumpHeld(): boolean {
    return this.touch.jump || JUMP_KEYS.some((k) => this.held.has(k));
  }

  consumeJump(): boolean {
    if (!this.jumpQueued) return false;
    this.jumpQueued = false;
    return true;
  }

  consumeSword(): boolean {
    if (!this.swordQueued) return false;
    this.swordQueued = false;
    return true;
  }

  consumeGravity(): boolean {
    if (!this.gravityQueued) return false;
    this.gravityQueued = false;
    return true;
  }

  /** Called by on-screen touch buttons. */
  setTouch(action: 'left' | 'right' | 'jump', down: boolean): void {
    sound.unlock();
    this.touch[action] = down;
    if (action === 'jump' && down) this.jumpQueued = true;
  }

  /** Drop transient state between levels so a held key does not leak. */
  clearTransient(): void {
    this.jumpQueued = false;
    this.swordQueued = false;
    this.gravityQueued = false;
  }

  destroy(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}

export const input = new InputManager();
