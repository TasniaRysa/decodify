import { SAVE_KEY } from '@/config/game';
import { buyRocket } from '@/systems/EconomySystem';

/** Minimal storage interface so the save system is testable in Node. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface BestEntry {
  coins: number;
  score: number;
}

export interface BestRunEntry {
  timeMs: number;
  deaths: number;
  diamonds: number;
}

export interface SaveData {
  version: 1;
  /** Level ids the player may enter. */
  unlocked: string[];
  /** Personal bests per level id. */
  best: Record<string, BestEntry>;
  /** Persistent coin wallet across levels and replays. */
  wallet?: number;
  /** Level ids where the hidden diamond has been collected. */
  diamonds?: string[];
  /** Best full-game run summary. */
  bestRun?: BestRunEntry;
}

const DEFAULT_UNLOCKED = ['1-1'];

function defaultSave(): SaveData {
  return {
    version: 1,
    unlocked: [...DEFAULT_UNLOCKED],
    best: {},
    wallet: 0,
    diamonds: [],
  };
}

function detectStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Progress persistence. Deliberately boring: one JSON blob, one version field.
 *
 * Extends v1 saves backward-compatibly with wallet, diamonds, and bestRun
 * without breaking existing saves.
 */
export class SaveManager {
  private data: SaveData;

  constructor(private storage: StorageLike | null = detectStorage()) {
    this.data = this.load();
  }

  private load(): SaveData {
    if (!this.storage) return defaultSave();
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      return this.migrate(JSON.parse(raw) as Partial<SaveData>);
    } catch {
      return defaultSave();
    }
  }

  private migrate(raw: Partial<SaveData>): SaveData {
    if (raw.version !== 1) return defaultSave();
    const wallet =
      typeof raw.wallet === 'number' && Number.isFinite(raw.wallet) && raw.wallet >= 0
        ? Math.floor(raw.wallet)
        : 0;
    const diamonds = Array.isArray(raw.diamonds)
      ? [...new Set(raw.diamonds.filter((d): d is string => typeof d === 'string'))]
      : [];
    const bestRun =
      raw.bestRun &&
      typeof raw.bestRun === 'object' &&
      typeof raw.bestRun.timeMs === 'number' &&
      typeof raw.bestRun.deaths === 'number' &&
      typeof raw.bestRun.diamonds === 'number'
        ? raw.bestRun
        : undefined;

    return {
      version: 1,
      unlocked:
        Array.isArray(raw.unlocked) && raw.unlocked.length > 0
          ? [...new Set([...DEFAULT_UNLOCKED, ...raw.unlocked])]
          : [...DEFAULT_UNLOCKED],
      best: raw.best && typeof raw.best === 'object' ? raw.best : {},
      wallet,
      diamonds,
      ...(bestRun ? { bestRun } : {}),
    };
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Private mode / quota — progress simply will not persist.
    }
  }

  get snapshot(): SaveData {
    return {
      version: this.data.version,
      unlocked: [...this.data.unlocked],
      best: { ...this.data.best },
      wallet: this.walletCoins(),
      diamonds: [...(this.data.diamonds ?? [])],
      ...(this.data.bestRun ? { bestRun: { ...this.data.bestRun } } : {}),
    };
  }

  isUnlocked(levelId: string): boolean {
    return this.data.unlocked.includes(levelId);
  }

  unlock(levelId: string): void {
    if (this.isUnlocked(levelId)) return;
    this.data.unlocked.push(levelId);
    this.persist();
  }

  /** Unlock every provided level id (used by the Level Select judge shortcut). */
  unlockAll(levelIds: string[]): void {
    let changed = false;
    for (const id of levelIds) {
      if (!this.isUnlocked(id)) {
        this.data.unlocked.push(id);
        changed = true;
      }
    }
    if (changed) this.persist();
  }

  bestFor(levelId: string): BestEntry | undefined {
    return this.data.best[levelId];
  }

  recordBest(levelId: string, entry: BestEntry): void {
    const previous = this.data.best[levelId];
    this.data.best[levelId] = {
      coins: Math.max(previous?.coins ?? 0, entry.coins),
      score: Math.max(previous?.score ?? 0, entry.score),
    };
    this.persist();
  }

  walletCoins(): number {
    return this.data.wallet ?? 0;
  }

  addWalletCoins(amount: number): number {
    const add = Math.max(0, Math.floor(amount));
    this.data.wallet = this.walletCoins() + add;
    this.persist();
    return this.data.wallet;
  }

  spendForRocket(): ReturnType<typeof buyRocket> {
    const result = buyRocket(this.walletCoins());
    if (result.purchased) {
      this.data.wallet = result.remainingCoins;
      this.persist();
    }
    return result;
  }

  hasDiamond(levelId: string): boolean {
    return (this.data.diamonds ?? []).includes(levelId);
  }

  collectDiamond(levelId: string): number {
    if (!this.data.diamonds) this.data.diamonds = [];
    if (!this.data.diamonds.includes(levelId)) {
      this.data.diamonds.push(levelId);
      this.persist();
    }
    return this.data.diamonds.length;
  }

  collectedDiamondLevels(): string[] {
    return [...(this.data.diamonds ?? [])];
  }

  diamondCount(): number {
    return (this.data.diamonds ?? []).length;
  }

  recordBestRun(entry: BestRunEntry): void {
    this.data.bestRun = { ...entry };
    this.persist();
  }

  getBestRun(): BestRunEntry | undefined {
    return this.data.bestRun;
  }

  reset(): void {
    this.data = defaultSave();
    this.persist();
  }
}

export const save = new SaveManager();
