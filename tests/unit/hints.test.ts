import { beforeEach, describe, expect, it } from 'vitest';
import {
  DeathLog,
  HINT_THROTTLE_MS,
  HintCoach,
  MAX_HINT_LEN,
  authoredHints,
  buildHintPrompt,
  buildHintSystem,
  hintMatchesAbilities,
  sanitiseHints,
  shouldOfferHint,
  type DeathCause,
  type HintContext,
} from '@/ai/hints';

const NO_ABILITIES = { sword: false, gravityGun: false };
const SWORD = { sword: true, gravityGun: false };
const GUN = { sword: false, gravityGun: true };
const CAUSES: DeathCause[] = ['spikes', 'pit', 'fire', 'enemy', 'boss', 'projectile', 'unknown'];

function ctx(overrides: Partial<HintContext> = {}): HintContext {
  return {
    levelId: '1-1',
    levelName: 'Ashes of Home',
    world: 1,
    abilities: NO_ABILITIES,
    levelHint: 'Climb the floating tiles one by one.',
    cause: 'spikes',
    levelDeaths: 2,
    causeCount: 2,
    hearts: 3,
    ...overrides,
  };
}

describe('DeathLog', () => {
  it('counts causes and reports the top one', () => {
    const log = new DeathLog();
    log.startLevel('1-1');
    log.record('1-1', 'spikes');
    log.record('1-1', 'pit');
    log.record('1-1', 'spikes');
    expect(log.count('spikes')).toBe(2);
    expect(log.total()).toBe(3);
    expect(log.topCause()).toBe('spikes');
  });

  it('breaks ties with the most recent cause', () => {
    const log = new DeathLog();
    log.record('1-1', 'spikes');
    log.record('1-1', 'pit');
    expect(log.topCause()).toBe('pit');
  });

  it('is empty after startLevel and for a new level', () => {
    const log = new DeathLog();
    log.record('1-1', 'fire');
    log.startLevel('1-1');
    expect(log.topCause()).toBeNull();
    log.record('1-1', 'fire');
    log.record('1-2', 'pit');
    expect(log.count('fire')).toBe(0);
    expect(log.topCause()).toBe('pit');
  });
});

describe('shouldOfferHint', () => {
  it('fires on deaths 2, 4, 6 and never on 0 or 1', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(shouldOfferHint)).toEqual([
      false,
      false,
      true,
      false,
      true,
      false,
      true,
    ]);
  });
});

describe('authored hints', () => {
  it('has at least 2 safe, short hints for every cause and ability set', () => {
    for (const abilities of [NO_ABILITIES, SWORD, GUN]) {
      for (const cause of CAUSES) {
        const hints = authoredHints({ cause, abilities, levelHint: undefined });
        expect(hints.length).toBeGreaterThanOrEqual(2);
        for (const text of hints) {
          expect(text.length).toBeLessThanOrEqual(MAX_HINT_LEN);
          expect(hintMatchesAbilities(text, abilities)).toBe(true);
        }
      }
    }
  });

  it('uses the level hint when there is no cause yet', () => {
    const hints = authoredHints({
      cause: 'unknown',
      abilities: NO_ABILITIES,
      levelHint: 'Climb the floating tiles.',
    });
    expect(hints[0]).toBe('Climb the floating tiles.');
  });
});

describe('hintMatchesAbilities', () => {
  it('rejects sword tips without a sword and gun tips without a gun', () => {
    expect(hintMatchesAbilities('Slash the dragon with your sword.', NO_ABILITIES)).toBe(false);
    expect(hintMatchesAbilities('Hurl a rock with the gravity gun.', SWORD)).toBe(false);
    expect(hintMatchesAbilities('Press C to throw.', NO_ABILITIES)).toBe(false);
    expect(hintMatchesAbilities('Use your sword on Red Dragons.', SWORD)).toBe(true);
    expect(hintMatchesAbilities('Hurl rocks at the drones.', GUN)).toBe(true);
    expect(hintMatchesAbilities('Jump early over the spikes.', NO_ABILITIES)).toBe(true);
  });
});

describe('sanitiseHints', () => {
  it('cleans list markers, markdown, emoji, quotes and speaker prefixes', () => {
    const out = sanitiseHints(
      ['1. **Elder:** "Jump early over the spikes!" 🔥', '- Hold Jump longer for height.'],
      NO_ABILITIES,
    );
    expect(out).toEqual(['Jump early over the spikes!', 'Hold Jump longer for height.']);
  });

  it('drops too long, too short, duplicate and blocked lines', () => {
    const out = sanitiseHints(
      ['x'.repeat(MAX_HINT_LEN + 1), 'Hi', 'Jump early now.', 'jump early now.', 'You are a bitch'],
      NO_ABILITIES,
    );
    expect(out).toEqual(['Jump early now.']);
  });

  it('drops tips about missing abilities', () => {
    const out = sanitiseHints(['Swing your sword at it.', 'Jump over it carefully.'], NO_ABILITIES);
    expect(out).toEqual(['Jump over it carefully.']);
  });

  it('keeps at most 3 and returns null for garbage', () => {
    const many = [
      'Tip number one here',
      'Tip number two here',
      'Tip number three here',
      'Tip number four here',
    ];
    expect(sanitiseHints(many, NO_ABILITIES)).toHaveLength(3);
    expect(sanitiseHints([], NO_ABILITIES)).toBeNull();
    expect(sanitiseHints(null, NO_ABILITIES)).toBeNull();
    expect(sanitiseHints(['??'], NO_ABILITIES)).toBeNull();
  });
});

describe('prompts', () => {
  it('only lists the controls the level has', () => {
    expect(buildHintSystem(1, NO_ABILITIES)).not.toMatch(/Sword|Gravity/);
    expect(buildHintSystem(1, SWORD)).toContain('Sword: X or J');
    expect(buildHintSystem(2, GUN)).toContain('Gravity Gun');
    expect(buildHintSystem(2, GUN)).toContain('Crew');
  });

  it('includes level, cause and death count', () => {
    const p = buildHintPrompt(ctx({ cause: 'pit', levelDeaths: 4, causeCount: 3 }));
    expect(p).toContain('Ashes of Home');
    expect(p).toContain('falling into a pit');
    expect(p).toContain('4 time(s)');
  });
});

describe('HintCoach', () => {
  let coach: HintCoach;
  beforeEach(() => {
    coach = new HintCoach();
  });

  it('returns an AI tip and caches the rest', async () => {
    const fetcher = async () =>
      'Jump early over spikes.\nHold Jump for height.\nGo slowly near spikes.';
    const a = await coach.getHint(ctx(), 0, { fetcher });
    expect(a).toEqual({ text: 'Jump early over spikes.', source: 'ai' });
    expect(coach.isAiLive()).toBe(true);

    // Next call uses the cache, even inside the throttle window and with a dead fetcher.
    const b = await coach.getHint(ctx(), 1, { fetcher: async () => null });
    expect(b).toEqual({ text: 'Hold Jump for height.', source: 'ai' });
  });

  it('falls back to authored tips when the model is offline, then backs off', async () => {
    let calls = 0;
    const fetcher = async () => {
      calls += 1;
      return null;
    };
    const a = await coach.getHint(ctx(), 0, { fetcher });
    expect(a.source).toBe('authored');
    expect(coach.isOffline()).toBe(true);
    expect(coach.isAiLive()).toBe(false);

    await coach.getHint(ctx(), HINT_THROTTLE_MS + 1, { fetcher });
    expect(calls).toBe(1); // still in back-off window
  });

  it('falls back when the model throws or returns unusable text', async () => {
    const thrower = async (): Promise<string | null> => {
      throw new Error('boom');
    };
    expect((await coach.getHint(ctx(), 0, { fetcher: thrower })).source).toBe('authored');

    coach.resetForTests();
    const junk = async () => 'Swing your sword!';
    expect((await coach.getHint(ctx(), 0, { fetcher: junk })).source).toBe('authored');
  });

  it('returns authored immediately on a slow model and caches the late reply', async () => {
    const slow = () =>
      new Promise<string | null>((resolve) =>
        setTimeout(() => resolve('Late but useful tip.\nAnother late tip here.'), 40),
      );
    const a = await coach.getHint(ctx(), 0, { fetcher: slow, deadlineMs: 5 });
    expect(a.source).toBe('authored');

    await new Promise((r) => setTimeout(r, 80));
    const b = await coach.getHint(ctx(), 1, { fetcher: async () => null });
    expect(b).toEqual({ text: 'Late but useful tip.', source: 'ai' });
  });

  it('does not run two requests at once or inside the throttle window', async () => {
    let calls = 0;
    const slow = () => {
      calls += 1;
      return new Promise<string | null>((resolve) => setTimeout(() => resolve(null), 30));
    };
    const first = coach.getHint(ctx(), 0, { fetcher: slow, deadlineMs: 5 });
    const second = await coach.getHint(ctx({ cause: 'pit' }), 1, { fetcher: slow, deadlineMs: 5 });
    expect(second.source).toBe('authored');
    await first;
    expect(calls).toBe(1);
  });

  it('rotates authored tips', async () => {
    const off = async () => null;
    const a = await coach.getHint(ctx(), 0, { fetcher: off });
    const b = await coach.getHint(ctx(), 1, { fetcher: off });
    expect(a.text).not.toBe(b.text);
  });
});
