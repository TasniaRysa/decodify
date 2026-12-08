import { abilitiesForLevel } from '@/systems/EconomySystem';
import type { LevelBriefing, LevelDef } from '@/types';

/** One row of the "Controls" strip in the briefing pop-up. */
export interface ControlHint {
  keys: string;
  action: string;
}

/**
 * The briefing for a level: the one written in its JSON (`briefing`), or — for
 * levels that do not have one yet — a sensible one built from what the level
 * actually contains. So every level, including new ones, gets a pop-up.
 */
export function getBriefing(level: LevelDef): LevelBriefing {
  if (level.briefing && level.briefing.steps?.length) return level.briefing;
  return generateBriefing(level);
}

/** Controls that matter in this level (the weapon only shows up when you own it). */
export function controlsForLevel(levelId: string): ControlHint[] {
  const abilities = abilitiesForLevel(levelId);
  const controls: ControlHint[] = [
    { keys: 'A / D  or  ← / →', action: 'Move' },
    { keys: 'Space / W / ↑', action: 'Jump' },
  ];
  if (abilities.sword) controls.push({ keys: 'X / J', action: 'Sword' });
  if (abilities.gravityGun) controls.push({ keys: 'C / K', action: 'Gravity Gun' });
  controls.push({ keys: 'ESC / P', action: 'Pause' });
  return controls;
}

export function generateBriefing(level: LevelDef): LevelBriefing {
  const objects = level.objects ?? [];
  const has = (prefix: string) => objects.some((o) => o.type === prefix || o.type.startsWith(prefix));
  const abilities = abilitiesForLevel(level.id);
  const hasBoss = has('boss.');

  const steps: string[] = [];
  steps.push(
    hasBoss
      ? 'Defeat the boss to unlock the exit portal.'
      : 'Reach the glowing exit portal at the end of the level.',
  );
  if (abilities.sword) steps.push('Press X or J to swing your Sword at enemies.');
  if (abilities.gravityGun) {
    steps.push('Face a glowing Space Rock and press C or K to hurl it at enemies.');
  }
  if (has('enemy.')) {
    steps.push('Touching an enemy costs a heart. Some can be stomped by landing on top of them.');
  }
  steps.push('Spikes and pits send you back to your last checkpoint.');

  return {
    objective: hasBoss
      ? 'Defeat the boss, then enter the exit portal.'
      : 'Reach the exit portal at the end of the level.',
    steps,
    tips: ['Collect coins and look for the hidden diamond.'],
  };
}
