import { describe, expect, it, vi } from 'vitest';
import {
  BossHealth,
  MAX_HEARTS,
  applyFireHit,
  applyHeartDamage,
  initialHealthState,
  resetHealthOnRespawn,
} from '@/systems/HealthSystem';
import {
  ROCKET_PRICE,
  abilitiesForLevel,
  buyRocket,
  canAffordRocket,
  endingForDiamonds,
  missingDiamondLevels,
} from '@/systems/EconomySystem';
import { CheckpointSystem } from '@/systems/CheckpointSystem';
import { SaveManager, type StorageLike } from '@/systems/SaveManager';
import {
  AI_THROTTLE_MS,
  ReactionThrottle,
  buildReactionContext,
  pickFallbackLine,
  sanitiseLines,
} from '@/ai/reactions';
import { AUTHORED_LINES, getAuthoredPool } from '@/ai/lines';

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

describe('HealthSystem', () => {
  it('removes 1 heart per direct hit and signals dead at 0', () => {
    let state = initialHealthState();
    expect(state.hearts).toBe(MAX_HEARTS);

    let res = applyHeartDamage(state);
    expect(res.next.hearts).toBe(2);
    expect(res.dead).toBe(false);
    state = res.next;

    res = applyHeartDamage(state);
    expect(res.next.hearts).toBe(1);
    expect(res.dead).toBe(false);
    state = res.next;

    res = applyHeartDamage(state);
    expect(res.next.hearts).toBe(0);
    expect(res.dead).toBe(true);
  });

  it('removes 1 heart on every 3rd fire hit and resets the counter', () => {
    let state = initialHealthState();

    const hit1 = applyFireHit(state);
    expect(hit1.heartLost).toBe(false);
    expect(hit1.next).toEqual({ hearts: 3, fireHits: 1 });
    state = hit1.next;

    const hit2 = applyFireHit(state);
    expect(hit2.heartLost).toBe(false);
    expect(hit2.next).toEqual({ hearts: 3, fireHits: 2 });
    state = hit2.next;

    const hit3 = applyFireHit(state);
    expect(hit3.heartLost).toBe(true);
    expect(hit3.dead).toBe(false);
    expect(hit3.next).toEqual({ hearts: 2, fireHits: 0 });
  });

  it('resets hearts and fire counter on respawn', () => {
    expect(resetHealthOnRespawn()).toEqual({ hearts: 3, fireHits: 0 });
  });
});

describe('BossHealth', () => {
  it('tracks Dragon Boss at 4 units (25% per hit)', () => {
    const boss = new BossHealth(4);
    expect(boss.unitPercent).toBe(25);
    expect(boss.percent).toBe(100);

    expect(boss.takeHit()).toBe(false);
    expect(boss.units).toBe(3);
    expect(boss.percent).toBe(75);

    boss.takeHit();
    boss.takeHit();
    expect(boss.percent).toBe(25);

    expect(boss.takeHit()).toBe(true);
    expect(boss.units).toBe(0);
    expect(boss.isDead()).toBe(true);

    boss.reset();
    expect(boss.units).toBe(4);
    expect(boss.isDead()).toBe(false);
  });

  it('tracks Volcano-man at 8 units (12.5% per hit)', () => {
    const boss = new BossHealth(8);
    expect(boss.unitPercent).toBe(12.5);
    boss.takeHit();
    expect(boss.units).toBe(7);
    expect(boss.percent).toBe(87.5);
  });
});

describe('CheckpointSystem', () => {
  it('returns level start before activation, checkpoint after, and clears on R', () => {
    const cp = new CheckpointSystem();
    const start = { x: 64, y: 400 };
    expect(cp.hasCheckpoint).toBe(false);
    expect(cp.getRespawnPoint(start)).toEqual(start);

    expect(cp.activate('cp-1', 512, 384)).toBe(true);
    expect(cp.activate('cp-1', 512, 384)).toBe(false);
    expect(cp.hasCheckpoint).toBe(true);
    expect(cp.getRespawnPoint(start)).toEqual({ x: 512, y: 384 });

    cp.clear();
    expect(cp.hasCheckpoint).toBe(false);
    expect(cp.getRespawnPoint(start)).toEqual(start);
  });
});

describe('EconomySystem and SaveManager wallet/diamonds', () => {
  it('rejects rocket purchase when coins are below 30 without deducting', () => {
    expect(canAffordRocket(29)).toBe(false);
    expect(buyRocket(20)).toEqual({
      purchased: false,
      remainingCoins: 20,
      coinsNeeded: 10,
    });

    const save = new SaveManager(memoryStorage());
    save.addWalletCoins(18);
    const res = save.spendForRocket();
    expect(res.purchased).toBe(false);
    expect(res.coinsNeeded).toBe(ROCKET_PRICE - 18);
    expect(save.walletCoins()).toBe(18);
  });

  it('deducts 30 coins on rocket purchase and persists', () => {
    const storage = memoryStorage();
    const save = new SaveManager(storage);
    save.addWalletCoins(50);
    const res = save.spendForRocket();
    expect(res).toEqual({ purchased: true, remainingCoins: 20, coinsNeeded: 0 });
    expect(save.walletCoins()).toBe(20);

    const reloaded = new SaveManager(storage);
    expect(reloaded.walletCoins()).toBe(20);
  });

  it('grants abilities by level id regardless of inventory', () => {
    expect(abilitiesForLevel('1-1')).toEqual({ jump: true, sword: false, gravityGun: false });
    expect(abilitiesForLevel('1-2')).toEqual({ jump: true, sword: true, gravityGun: false });
    expect(abilitiesForLevel('1-3')).toEqual({ jump: true, sword: true, gravityGun: false });
    expect(abilitiesForLevel('2-1')).toEqual({ jump: true, sword: false, gravityGun: true });
    expect(abilitiesForLevel('2-2')).toEqual({ jump: true, sword: false, gravityGun: true });
  });
});

describe('AI sanitiser, fallback lines, and throttle', () => {
  it('provides at least 4 authored lines for every character and mood', () => {
    for (const [voice, moods] of Object.entries(AUTHORED_LINES)) {
      for (const [mood, lines] of Object.entries(moods)) {
        expect(
          lines?.length ?? 0,
          `${voice}.${mood} must have at least 4 lines`,
        ).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('sanitises markers, quotes, emojis, markdown, duplicates, long and blocked lines', () => {
    const raw = [
      '- "Way to go, hero!" 🔥',
      '1. **Keep** pushing forward!',
      '* "Way to go, hero!"',
      'This line is way too long because it contains far more than seventy characters in total!',
      'This contains a blocked word: shit',
      '',
      '   Nice jump over the flame!   ',
    ];
    const clean = sanitiseLines(raw);
    expect(clean).toEqual([
      'Way to go, hero!',
      'Keep pushing forward!',
      'Nice jump over the flame!',
    ]);
  });

  it('discards entire reply if fewer than 2 clean lines survive', () => {
    expect(sanitiseLines(['- Only one valid line'])).toBeNull();
    expect(sanitiseLines([])).toBeNull();
  });

  it('picks fallback lines deterministically from authored pool when pool is empty', () => {
    const pool = getAuthoredPool('villager', 'cheer');
    expect(pickFallbackLine([], 'villager', 'cheer', 0)).toBe(pool[0]);
    expect(pickFallbackLine(['Custom cheer'], 'villager', 'cheer', 0)).toBe('Custom cheer');
  });

  it('enforces 20s throttle and permanently marks session offline on first failure', async () => {
    const throttle = new ReactionThrottle();
    const ctx = buildReactionContext({
      levelId: '1-1',
      levelDeaths: 0,
      totalDeaths: 0,
      hearts: 3,
      diamonds: 0,
      coins: 0,
      elapsedMs: 1200,
      lastEvent: 'level:start',
    });

    const fetcherOk = vi.fn(async () => ['Brave hero rises!', 'Watch the flames!']);
    const first = await throttle.requestPool(1000, 'villager', 'cheer', ctx, fetcherOk);
    expect(first).toEqual(['Brave hero rises!', 'Watch the flames!']);
    expect(throttle.isAiLive()).toBe(true);

    // Within 20s window: throttled
    const tooSoon = await throttle.requestPool(1000 + AI_THROTTLE_MS - 1, 'villager', 'cheer', ctx, fetcherOk);
    expect(tooSoon).toBeNull();
    expect(fetcherOk).toHaveBeenCalledTimes(1);

    // After 20s, simulate server going offline (returns null)
    const fetcherFail = vi.fn(async () => null);
    const failed = await throttle.requestPool(1000 + AI_THROTTLE_MS + 10, 'villager', 'cheer', ctx, fetcherFail);
    expect(failed).toBeNull();
    expect(throttle.isOffline()).toBe(true);
    expect(throttle.isAiLive()).toBe(false);

    // Subsequent calls do not even invoke fetcher once offline
    const fetcherAgain = vi.fn(async () => ['Should not run', 'Really should not']);
    const afterOffline = await throttle.requestPool(
      100_000,
      'villager',
      'cheer',
      ctx,
      fetcherAgain,
    );
    expect(afterOffline).toBeNull();
    expect(fetcherAgain).not.toHaveBeenCalled();
  });
});

describe('Diamond-gated ending', () => {
  it('only restores the village with all 5 diamonds', () => {
    expect(endingForDiamonds(5)).toBe('restored');
    expect(endingForDiamonds(4)).toBe('incomplete');
    expect(endingForDiamonds(0)).toBe('incomplete');
  });

  it('lists the levels whose diamond is still missing, in play order', () => {
    expect(missingDiamondLevels([])).toEqual(['1-1', '1-2', '1-3', '2-1', '2-2']);
    expect(missingDiamondLevels(['1-2', '2-2'])).toEqual(['1-1', '1-3', '2-1']);
    expect(missingDiamondLevels(['1-1', '1-2', '1-3', '2-1', '2-2'])).toEqual([]);
  });
});
