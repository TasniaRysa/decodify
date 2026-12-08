import { bus } from '@/core/EventBus';
import {
  MAX_HEARTS,
  applyFireHit,
  applyHeartDamage,
  initialHealthState,
  resetHealthOnRespawn,
  type HealthState,
} from '@/systems/HealthSystem';
import { COIN_VALUE, TOTAL_DIAMONDS } from '@/systems/EconomySystem';
import { save } from '@/systems/SaveManager';

/**
 * Run state that survives scene restarts and tracks hearts, fire counter,
 * wallet coins, diamonds, deaths, and run time.
 */
class GameState {
  private health: HealthState = initialHealthState();
  score = 0;
  /** Coins collected in the current level (saved as level best). */
  levelCoins = 0;
  currentLevelId = '';
  deaths = 0;
  levelDeaths = 0;
  runTimeMs = 0;
  levelStartTimeMs = 0;

  get lives(): number {
    return this.health.hearts;
  }

  get fireHits(): number {
    return this.health.fireHits;
  }

  get coins(): number {
    return save.walletCoins();
  }

  get diamonds(): number {
    return save.diamondCount();
  }

  startRun(levelId: string): void {
    this.health = initialHealthState();
    this.score = 0;
    this.deaths = 0;
    this.runTimeMs = 0;
    this.startLevel(levelId);
  }

  /** Entering a new level keeps wallet, diamonds, run timer & score, resets hearts. */
  startLevel(levelId: string): void {
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.levelDeaths = 0;
    this.health = initialHealthState();
    this.levelStartTimeMs = Date.now();
  }

  tickTime(deltaMs: number): void {
    this.runTimeMs += Math.max(0, deltaMs);
  }

  addCoin(): void {
    const wallet = save.addWalletCoins(1);
    this.levelCoins += 1;
    this.addScore(COIN_VALUE);
    bus.emit('coins:changed', { coins: wallet });
  }

  collectDiamond(levelId: string): boolean {
    const alreadyHad = save.hasDiamond(levelId);
    const totalCount = save.collectDiamond(levelId);
    this.addScore(100);
    bus.emit('diamonds:changed', { diamonds: totalCount, total: TOTAL_DIAMONDS });
    return !alreadyHad;
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Touching an enemy / volcano ball removes 1 heart. Returns true if still alive. */
  loseLife(): boolean {
    const res = applyHeartDamage(this.health);
    this.health = res.next;
    bus.emit('lives:changed', { lives: this.health.hearts });
    return !res.dead;
  }

  /** Dragon fire breath: every 3rd hit removes 1 heart and resets fire counter. */
  hitByFire(): { heartLost: boolean; alive: boolean } {
    const res = applyFireHit(this.health);
    this.health = res.next;
    if (res.heartLost) {
      bus.emit('lives:changed', { lives: this.health.hearts });
    }
    return { heartLost: res.heartLost, alive: !res.dead };
  }

  /** Checkpoint / start respawn: full hearts, fire counter reset, +1 death. */
  recordRespawn(): void {
    this.deaths += 1;
    this.levelDeaths += 1;
    this.health = resetHealthOnRespawn();
    bus.emit('lives:changed', { lives: MAX_HEARTS });
  }

  reset(): void {
    this.health = initialHealthState();
    this.score = 0;
    this.levelCoins = 0;
    this.currentLevelId = '';
    this.deaths = 0;
    this.levelDeaths = 0;
    this.runTimeMs = 0;
  }
}

export const gameState = new GameState();
