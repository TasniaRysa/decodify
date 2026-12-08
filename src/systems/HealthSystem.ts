/**
 * Pure health, fire-counter, and boss-health helpers.
 * Framework-free so they can be unit tested directly in Node.
 */

export const MAX_HEARTS = 3;
export const FIRE_HITS_PER_HEART = 3;

export interface HealthState {
  hearts: number;
  fireHits: number;
}

export function initialHealthState(): HealthState {
  return { hearts: MAX_HEARTS, fireHits: 0 };
}

export function applyHeartDamage(state: HealthState): { next: HealthState; dead: boolean } {
  const hearts = Math.max(0, state.hearts - 1);
  return {
    next: { hearts, fireHits: state.fireHits },
    dead: hearts <= 0,
  };
}

/**
 * Dragon fire hits accumulate: every 3rd fire hit removes 1 heart and resets
 * the counter to 0.
 */
export function applyFireHit(state: HealthState): {
  next: HealthState;
  heartLost: boolean;
  dead: boolean;
} {
  const count = state.fireHits + 1;
  if (count >= FIRE_HITS_PER_HEART) {
    const hearts = Math.max(0, state.hearts - 1);
    return {
      next: { hearts, fireHits: 0 },
      heartLost: true,
      dead: hearts <= 0,
    };
  }
  return {
    next: { hearts: state.hearts, fireHits: count },
    heartLost: false,
    dead: false,
  };
}

export function resetHealthOnRespawn(): HealthState {
  return initialHealthState();
}

/**
 * Boss health tracked in whole units (4 units = 25% each, 8 units = 12.5% each).
 */
export class BossHealth {
  readonly maxUnits: number;
  private current: number;

  constructor(maxUnits: number) {
    this.maxUnits = Math.max(1, Math.floor(maxUnits));
    this.current = this.maxUnits;
  }

  get units(): number {
    return this.current;
  }

  get fraction(): number {
    return this.current / this.maxUnits;
  }

  get percent(): number {
    return (this.current / this.maxUnits) * 100;
  }

  get unitPercent(): number {
    return 100 / this.maxUnits;
  }

  isDead(): boolean {
    return this.current <= 0;
  }

  takeHit(units = 1): boolean {
    const dmg = Math.max(0, Math.floor(units));
    this.current = Math.max(0, this.current - dmg);
    return this.isDead();
  }

  reset(): void {
    this.current = this.maxUnits;
  }
}
