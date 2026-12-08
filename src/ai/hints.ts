/**
 * Death-aware AI Coach ("Smart Hints").
 *
 * The game remembers HOW the player keeps dying (spikes, pits, fire, enemies,
 * bosses, magma). After repeated deaths, or when the player presses H, the
 * Elder (World 1) or the Crew (World 2) gives a short tip about that exact
 * problem.
 *
 * What the model decides:   the wording of 3 short tips.
 * What the game guarantees: every tip is sanitised (length, markup, blocked
 *   words) and checked against the abilities of the current level (no sword
 *   tips in a level without a sword). If the model is offline, slow or wrong,
 *   hand-written tips are used instead. The game never waits for the model.
 *
 * This file has no Phaser imports so it can be unit-tested in plain Node.
 */
import { ask, type AskOptions } from '@/ai/client';
import { BLOCKED_WORDS } from '@/ai/reactions';

export type DeathCause = 'spikes' | 'pit' | 'fire' | 'enemy' | 'boss' | 'projectile' | 'unknown';

export interface HintAbilities {
  sword: boolean;
  gravityGun: boolean;
}

export interface HintContext {
  levelId: string;
  levelName: string;
  world: number;
  abilities: HintAbilities;
  /** The authored level hint, used as ground truth for the model. */
  levelHint?: string;
  /** Cause of the most recent death, or the most common one for an H request. */
  cause: DeathCause;
  levelDeaths: number;
  causeCount: number;
  hearts: number;
}

export interface HintResult {
  text: string;
  source: 'ai' | 'authored';
}

export type AskFn = (prompt: string, options?: AskOptions) => Promise<string | null>;

export const HINT_THROTTLE_MS = 8_000;
export const HINT_DEADLINE_MS = 1_800;
export const HINT_BACKOFF_MS = 30_000;
export const HINT_BACKOFF_MAX_MS = 120_000;
export const MAX_HINT_LEN = 100;
const MIN_HINT_LEN = 8;
const MAX_HINTS_PER_REQUEST = 3;

/* ------------------------------------------------------------- death log */

/** Counts why the player died in the current level. Pure, no Phaser. */
export class DeathLog {
  private levelId = '';
  private counts = new Map<DeathCause, number>();
  private last: DeathCause = 'unknown';

  startLevel(levelId: string): void {
    this.levelId = levelId;
    this.counts.clear();
    this.last = 'unknown';
  }

  record(levelId: string, cause: DeathCause): void {
    if (levelId !== this.levelId) this.startLevel(levelId);
    this.counts.set(cause, (this.count(cause) || 0) + 1);
    this.last = cause;
  }

  count(cause: DeathCause): number {
    return this.counts.get(cause) ?? 0;
  }

  total(): number {
    let sum = 0;
    for (const n of this.counts.values()) sum += n;
    return sum;
  }

  lastCause(): DeathCause {
    return this.last;
  }

  /** Most frequent cause; ties go to the most recent one. Null if no deaths. */
  topCause(): DeathCause | null {
    let best: DeathCause | null = null;
    let bestCount = 0;
    for (const [cause, n] of this.counts) {
      if (n > bestCount || (n === bestCount && cause === this.last)) {
        best = cause;
        bestCount = n;
      }
    }
    return best;
  }
}

export const deathLog = new DeathLog();

/** Offer a tip on the 2nd death in a level, then every 2nd death after that. */
export function shouldOfferHint(levelDeaths: number): boolean {
  return levelDeaths >= 2 && levelDeaths % 2 === 0;
}

export function coachName(world: number): string {
  return world === 2 ? 'Crew' : 'Elder';
}

/* -------------------------------------------------------- authored tips */

/**
 * Hand-written tips. They are the fallback AND the safety net: the game is
 * fully coached with the AI switched off.
 */
export function authoredHints(
  ctx: Pick<HintContext, 'cause' | 'abilities' | 'levelHint'>,
): string[] {
  const { cause, abilities } = ctx;

  switch (cause) {
    case 'spikes':
      return [
        'Spikes hurt! Jump early and clear them with room to spare.',
        'Hold Jump longer for a higher arc over the spikes.',
        'Slow down near spikes. A careful hop beats a rushed leap.',
        'If you spot a pink spring, it can launch you past danger.',
      ];
    case 'pit':
      return [
        'Mind the gaps! Jump from the very edge of the platform.',
        'Hold Jump longer for extra distance across wide gaps.',
        'Look ahead: a spring or floating platform may be nearby.',
        'Take it slow before a big jump. Checkpoints save your progress.',
      ];
    case 'fire':
      return [
        'Keep moving! Every 3rd fire hit costs you a heart.',
        'Dodge the flames first, then strike when the dragon recovers.',
        'Fire hurts in threes. Never stand still in front of a dragon.',
        'Back off, wait for the fire breath to end, then rush in.',
      ];
    case 'projectile':
      return [
        'Magma balls hurt! Watch their arc and step out of the way.',
        'Jump over the magma, then strike back when the coast is clear.',
        'Keep moving. Standing still makes you an easy target.',
      ];
    case 'boss':
      if (abilities.gravityGun) {
        return [
          'Volcano-man needs 8 rock hits. Press C or K to hurl a rock.',
          'Never touch Volcano-man. Keep your distance and throw rocks.',
          'Dodge the magma balls, then fire back with C or K.',
        ];
      }
      if (abilities.sword) {
        return [
          'The Dragon Boss falls after 4 sword hits (X or J).',
          'Strike, then step back. Touching the boss and fire both hurt.',
          'Every 3rd fire hit costs a heart, so keep moving.',
        ];
      }
      return [
        'Bosses are tough. Keep your distance and watch their pattern.',
        'Stay on the move and strike only when it is safe.',
      ];
    case 'enemy':
      if (abilities.gravityGun) {
        return [
          'Void Drones take 2 rock hits. Press C or K near a glowing rock.',
          'Hurl rocks from a distance instead of touching the drones.',
          'Space rocks come back after 3 seconds. Grab the next one.',
        ];
      }
      if (abilities.sword) {
        return [
          'Land on Purple Dragons to stomp them.',
          'Red Dragons have a flame crest. Slash them with X or J.',
          'Your sword hits both ways. Swing before you touch them.',
          'Never stomp a Red Dragon. Use your sword instead.',
        ];
      }
      return [
        'Land on top of Purple Dragons to stomp them.',
        'Touching a dragon from the side costs a heart. Jump over it.',
        'Time your jump so you come down right on its head.',
      ];
    default: {
      const tips = [
        'Take your time. Checkpoints save your progress.',
        'Look for coins and hidden diamonds off the main path.',
      ];
      const hint = ctx.levelHint?.trim();
      return hint && hint.length <= MAX_HINT_LEN ? [hint, ...tips] : tips;
    }
  }
}

/* ----------------------------------------------------------- validation */

/** True if the text does not talk about abilities the level does not have. */
export function hintMatchesAbilities(text: string, abilities: HintAbilities): boolean {
  if (!abilities.sword && /\b(sword|slash|slice|swing)\b/i.test(text)) return false;
  if (
    !abilities.gravityGun &&
    /\b(gravity|space rocks?|hurl|throw rocks?)\b|\b(press|use)\s+c\b/i.test(text)
  ) {
    return false;
  }
  return true;
}

function cleanHintLine(item: string): string {
  return item
    .replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '')
    .replace(/[*_`~#>]+/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}]/gu, '')
    .replace(/^\s*(?:elder|crew|coach|tip|hint)\s*:\s*/i, '')
    .trim()
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Turn raw model output into 1 to 3 safe tips, or null when nothing survives.
 * Drops: empty/too short/too long lines, duplicates, blocked words, and tips
 * about abilities the level does not have.
 */
export function sanitiseHints(
  raw: string[] | null | undefined,
  abilities: HintAbilities,
): string[] | null {
  if (!Array.isArray(raw)) return null;

  const seen = new Set<string>();
  const kept: string[] = [];

  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = cleanHintLine(item);
    if (clean.length < MIN_HINT_LEN || clean.length > MAX_HINT_LEN) continue;

    const lower = clean.toLowerCase();
    if (BLOCKED_WORDS.some((w) => lower.includes(w))) continue;
    if (!hintMatchesAbilities(clean, abilities)) continue;
    if (seen.has(lower)) continue;

    seen.add(lower);
    kept.push(clean);
    if (kept.length >= MAX_HINTS_PER_REQUEST) break;
  }

  return kept.length > 0 ? kept : null;
}

/* --------------------------------------------------------------- prompts */

const CAUSE_TEXT: Record<DeathCause, string> = {
  spikes: 'touching spikes',
  pit: 'falling into a pit',
  fire: 'dragon fire breath',
  enemy: 'touching an enemy',
  boss: 'touching the boss',
  projectile: 'a magma ball',
  unknown: 'no specific cause yet (the player asked for help)',
};

export function describeCause(cause: DeathCause): string {
  return CAUSE_TEXT[cause];
}

export function buildHintSystem(world: number, abilities: HintAbilities): string {
  const controls = ['Jump: Space (hold for higher)'];
  if (abilities.sword) controls.push('Sword: X or J');
  if (abilities.gravityGun) controls.push('Gravity Gun: C or K (hurls a space rock)');
  return [
    `You are the ${coachName(world)}, a kind guide in a family-friendly 2D platformer called Decodify.`,
    'Write exactly 3 different short tips, one per line.',
    `Each tip is at most ${MAX_HINT_LEN - 10} characters, plain text, no emojis, no markdown, no numbering.`,
    `The player's only controls are: ${controls.join('; ')}.`,
    'Mention only those controls. Do not invent items, abilities or keys.',
  ].join(' ');
}

export function buildHintPrompt(ctx: HintContext): string {
  return [
    `Level: "${ctx.levelName}" (id ${ctx.levelId}).`,
    ctx.levelHint ? `Level goal: ${ctx.levelHint}` : '',
    `The player has died ${ctx.levelDeaths} time(s) here. Cause: ${describeCause(ctx.cause)}` +
      (ctx.causeCount > 1 ? ` (${ctx.causeCount} times).` : '.'),
    `Hearts left: ${ctx.hearts}/3.`,
    'Give 3 tips that help avoid exactly that cause.',
  ]
    .filter(Boolean)
    .join('\n');
}

/* ------------------------------------------------------------ the coach */

function delay(ms: number): { promise: Promise<'timeout'>; cancel: () => void } {
  let id: ReturnType<typeof setTimeout> | undefined;
  const promise = new Promise<'timeout'>((resolve) => {
    id = setTimeout(() => resolve('timeout'), ms);
  });
  return { promise, cancel: () => clearTimeout(id) };
}

/**
 * Throttled, deadline-bounded tip generator.
 *
 * `getHint` always resolves quickly with something usable:
 *   1. a cached AI tip from an earlier request, else
 *   2. an AI tip if the model answers within the deadline, else
 *   3. a hand-written tip (the model keeps running and caches its answer
 *      for the next call).
 */
export class HintCoach {
  private inFlight = false;
  private lastRequestAt = -Infinity;
  private retryAt = -Infinity;
  private failures = 0;
  private liveReceived = false;
  private cache = new Map<string, string[]>();
  private authoredCounters = new Map<string, number>();

  isAiLive(): boolean {
    return this.liveReceived && this.failures === 0;
  }

  isOffline(): boolean {
    return this.failures > 0;
  }

  canRequest(nowMs: number): boolean {
    if (this.inFlight || nowMs < this.retryAt) return false;
    return nowMs - this.lastRequestAt >= HINT_THROTTLE_MS;
  }

  resetForTests(): void {
    this.inFlight = false;
    this.lastRequestAt = -Infinity;
    this.retryAt = -Infinity;
    this.failures = 0;
    this.liveReceived = false;
    this.cache.clear();
    this.authoredCounters.clear();
  }

  private nextAuthored(ctx: HintContext): string {
    const pool = authoredHints(ctx).filter((t) => hintMatchesAbilities(t, ctx.abilities));
    const safe = pool.length > 0 ? pool : ['Take your time. Checkpoints save your progress.'];
    const key = `${ctx.levelId}:${ctx.cause}`;
    const n = this.authoredCounters.get(key) ?? 0;
    this.authoredCounters.set(key, n + 1);
    return safe[n % safe.length] ?? 'Keep going!';
  }

  private async fetchLines(
    ctx: HintContext,
    nowMs: number,
    fetcher: AskFn,
  ): Promise<string[] | null> {
    try {
      const raw = await fetcher(buildHintPrompt(ctx), {
        system: buildHintSystem(ctx.world, ctx.abilities),
        temperature: 0.7,
      });
      const lines = raw ? sanitiseHints(raw.split(/\r?\n/), ctx.abilities) : null;
      if (!lines) {
        this.failures += 1;
        this.retryAt = nowMs + Math.min(HINT_BACKOFF_MS * this.failures, HINT_BACKOFF_MAX_MS);
        return null;
      }
      this.failures = 0;
      this.liveReceived = true;
      this.cache.set(`${ctx.levelId}:${ctx.cause}`, [...lines]);
      return lines;
    } catch {
      this.failures += 1;
      this.retryAt = nowMs + Math.min(HINT_BACKOFF_MS * this.failures, HINT_BACKOFF_MAX_MS);
      return null;
    } finally {
      this.inFlight = false;
    }
  }

  async getHint(
    ctx: HintContext,
    nowMs: number,
    options: { deadlineMs?: number; fetcher?: AskFn } = {},
  ): Promise<HintResult> {
    const key = `${ctx.levelId}:${ctx.cause}`;
    const cached = this.cache.get(key)?.shift();
    if (cached) return { text: cached, source: 'ai' };

    if (!this.canRequest(nowMs)) return { text: this.nextAuthored(ctx), source: 'authored' };

    this.inFlight = true;
    this.lastRequestAt = nowMs;

    const request = this.fetchLines(ctx, nowMs, options.fetcher ?? ask);
    const timer = delay(options.deadlineMs ?? HINT_DEADLINE_MS);
    const outcome = await Promise.race([request, timer.promise]);
    timer.cancel();

    if (Array.isArray(outcome)) {
      const first = this.cache.get(key)?.shift();
      if (first) return { text: first, source: 'ai' };
    }
    // Timed out or failed: use authored now. A late reply still lands in the cache.
    return { text: this.nextAuthored(ctx), source: 'authored' };
  }
}

export const hintCoach = new HintCoach();
