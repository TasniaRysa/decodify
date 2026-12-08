/**
 * Pure wallet, rocket shop, and level-ability rules.
 *
 * Abilities are fixed by level id so the U judge shortcut on Level Select
 * always gives the right weapon for any level.
 */

export const COIN_VALUE = 10;
export const ROCKET_PRICE = 30;
export const TOTAL_DIAMONDS = 5;

export interface LevelAbilities {
  jump: boolean;
  sword: boolean;
  gravityGun: boolean;
}

export function abilitiesForLevel(levelId: string): LevelAbilities {
  switch (levelId) {
    case '1-2':
    case '1-3':
      return { jump: true, sword: true, gravityGun: false };
    case '2-1':
    case '2-2':
      return { jump: true, sword: false, gravityGun: true };
    default:
      return { jump: true, sword: false, gravityGun: false };
  }
}

export interface PurchaseResult {
  purchased: boolean;
  remainingCoins: number;
  coinsNeeded: number;
}

export function canAffordRocket(walletCoins: number): boolean {
  return walletCoins >= ROCKET_PRICE;
}

export function buyRocket(walletCoins: number): PurchaseResult {
  const safeWallet = Math.max(0, Math.floor(walletCoins));
  if (safeWallet < ROCKET_PRICE) {
    return {
      purchased: false,
      remainingCoins: safeWallet,
      coinsNeeded: ROCKET_PRICE - safeWallet,
    };
  }
  return {
    purchased: true,
    remainingCoins: safeWallet - ROCKET_PRICE,
    coinsNeeded: 0,
  };
}

/** The five levels that each hide exactly one diamond. */
export const DIAMOND_LEVEL_IDS = ['1-1', '1-2', '1-3', '2-1', '2-2'] as const;

export type EndingKind = 'restored' | 'incomplete';

/**
 * Collecting all 5 diamonds is mandatory to restore the village.
 * Finishing the last level with fewer than 5 plays the "incomplete" ending.
 */
export function endingForDiamonds(diamondCount: number): EndingKind {
  return diamondCount >= TOTAL_DIAMONDS ? 'restored' : 'incomplete';
}

/** Level ids whose diamond has not been collected yet, in play order. */
export function missingDiamondLevels(collected: readonly string[]): string[] {
  const have = new Set(collected);
  return DIAMOND_LEVEL_IDS.filter((id) => !have.has(id));
}
