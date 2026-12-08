import { askLines } from '@/ai/client';
import { getAuthoredPool, type CharacterVoice, type ReactionMood } from '@/ai/lines';
import type { ReactionEventKind } from '@/types';

export interface ReactionContext {
  levelId: string;
  levelDeaths: number;
  totalDeaths: number;
  hearts: number;
  diamonds: number;
  coins: number;
  elapsedSec: number;
  lastEvent: ReactionEventKind | 'level:start';
}

export const AI_THROTTLE_MS = 20_000;
const MAX_LINE_LEN = 70;
const MAX_LINES = 6;
const MIN_LINES = 2;

export const BLOCKED_WORDS = ['kill yourself', 'suicide', 'slur', 'fuck', 'shit', 'bitch', 'asshole'];

/** Pure context builder from current run state. */
export function buildReactionContext(input: {
  levelId: string;
  levelDeaths: number;
  totalDeaths: number;
  hearts: number;
  diamonds: number;
  coins: number;
  elapsedMs: number;
  lastEvent: ReactionEventKind | 'level:start';
}): ReactionContext {
  return {
    levelId: input.levelId,
    levelDeaths: Math.max(0, Math.floor(input.levelDeaths)),
    totalDeaths: Math.max(0, Math.floor(input.totalDeaths)),
    hearts: Math.max(0, Math.floor(input.hearts)),
    diamonds: Math.max(0, Math.floor(input.diamonds)),
    coins: Math.max(0, Math.floor(input.coins)),
    elapsedSec: Math.max(0, Math.floor(input.elapsedMs / 1000)),
    lastEvent: input.lastEvent,
  };
}

/**
 * Pure sanitiser:
 * - trims each line
 * - strips list markers, surrounding quotes, emojis, and markdown
 * - drops empty, >70 char, duplicate, and blocked-word lines
 * - keeps at most 6 lines; returns null if fewer than 2 lines survive
 */
export function sanitiseLines(raw: string[] | null | undefined): string[] | null {
  if (!Array.isArray(raw)) return null;

  const seen = new Set<string>();
  const kept: string[] = [];

  for (const item of raw) {
    if (typeof item !== 'string') continue;

    let clean = item
      // strip common list prefixes (bullets, numbers)
      .replace(/^\s*(?:[-*•]+|\d+[.)])\s*/, '')
      // strip markdown formatting characters
      .replace(/[*_`~#>]+/g, '')
      // strip emojis / pictographs
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}]/gu, '')
      .trim()
      // strip matching or leading/trailing quotes
      .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!clean) continue;
    if (clean.length > MAX_LINE_LEN) continue;

    const lower = clean.toLowerCase();
    if (BLOCKED_WORDS.some((w) => lower.includes(w))) continue;
    if (seen.has(lower)) continue;

    seen.add(lower);
    kept.push(clean);
    if (kept.length >= MAX_LINES) break;
  }

  return kept.length >= MIN_LINES ? kept : null;
}

/** Pure deterministic-friendly fallback line picker. */
export function pickFallbackLine(
  pool: string[],
  voice: CharacterVoice,
  mood: ReactionMood,
  indexHint = 0,
): string {
  const source = pool.length > 0 ? pool : getAuthoredPool(voice, mood);
  const idx = Math.abs(Math.floor(indexHint)) % source.length;
  return source[idx] ?? 'Keep going!';
}

export type AskLinesFn = typeof askLines;

/**
 * Coordinates throttled, fire-and-forget AI dialogue updates with silent
 * session-wide offline fallback on first failure.
 */
export class ReactionThrottle {
  private inFlight = false;
  private lastRequestAt = -Infinity;
  private offline = false;
  private liveReceived = false;

  isOffline(): boolean {
    return this.offline;
  }

  isAiLive(): boolean {
    return this.liveReceived && !this.offline;
  }

  canRequest(nowMs: number): boolean {
    if (this.offline || this.inFlight) return false;
    return nowMs - this.lastRequestAt >= AI_THROTTLE_MS;
  }

  markOffline(): void {
    this.offline = true;
    this.inFlight = false;
  }

  resetForTests(): void {
    this.inFlight = false;
    this.lastRequestAt = -Infinity;
    this.offline = false;
    this.liveReceived = false;
  }

  async requestPool(
    nowMs: number,
    voice: CharacterVoice,
    mood: ReactionMood,
    context: ReactionContext,
    fetcher: AskLinesFn = askLines,
  ): Promise<string[] | null> {
    if (!this.canRequest(nowMs)) return null;

    this.inFlight = true;
    this.lastRequestAt = nowMs;

    try {
      const prompt = [
        `Level: ${context.levelId}, Deaths here: ${context.levelDeaths}, Total deaths: ${context.totalDeaths}`,
        `Hearts: ${context.hearts}/3, Diamonds: ${context.diamonds}/5, Coins: ${context.coins}, Time: ${context.elapsedSec}s`,
        `Event: ${context.lastEvent}. Write 4 short ${mood} lines for ${voice}.`,
      ].join('\n');

      const system =
        `You write dialogue for ${voice} in a family-friendly platformer game. ` +
        `Output 4 to 6 short lines, one line per row, at most 70 characters per line, no emojis, no markdown, no numbering.`;

      const raw = await fetcher(prompt, { system, temperature: 0.75 });
      if (!raw) {
        this.markOffline();
        return null;
      }

      const clean = sanitiseLines(raw);
      if (!clean) {
        this.markOffline();
        return null;
      }

      this.liveReceived = true;
      return clean;
    } catch {
      this.markOffline();
      return null;
    } finally {
      this.inFlight = false;
    }
  }
}

export const reactionThrottle = new ReactionThrottle();

/**
 * Runtime pools for the top dragon + helper for voice selection by world/event.
 */
class ReactionPoolStore {
  private topDragonPools: Record<'taunt' | 'grumble' | 'idle', string[]> = {
    taunt: getAuthoredPool('topDragon', 'taunt'),
    grumble: getAuthoredPool('topDragon', 'grumble'),
    idle: getAuthoredPool('topDragon', 'idle'),
  };
  private counters: Record<'taunt' | 'grumble' | 'idle', number> = {
    taunt: 0,
    grumble: 0,
    idle: 0,
  };

  setTopDragonLines(mood: 'taunt' | 'grumble' | 'idle', lines: string[]): void {
    if (lines.length === 0) return;
    this.topDragonPools[mood] = [...lines];
    this.counters[mood] = 0;
  }

  nextTopDragonLine(mood: 'taunt' | 'grumble' | 'idle'): string {
    const pool = this.topDragonPools[mood];
    const line = pickFallbackLine(pool, 'topDragon', mood, this.counters[mood]);
    this.counters[mood] += 1;
    return line;
  }

  resetToAuthored(): void {
    this.topDragonPools = {
      taunt: getAuthoredPool('topDragon', 'taunt'),
      grumble: getAuthoredPool('topDragon', 'grumble'),
      idle: getAuthoredPool('topDragon', 'idle'),
    };
    this.counters = { taunt: 0, grumble: 0, idle: 0 };
  }
}

export const reactionPools = new ReactionPoolStore();
