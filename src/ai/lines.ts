/**
 * Authored fallback line bank for Living Reactions.
 * At least 4 lines for every character, mood, and situation so the game
 * works richly offline from frame 1.
 */

export type CharacterVoice = 'topDragon' | 'villager' | 'crew' | 'oldMan';
export type ReactionMood = 'cheer' | 'boo' | 'taunt' | 'grumble' | 'idle';

export const AUTHORED_LINES: Record<CharacterVoice, Partial<Record<ReactionMood, string[]>>> = {
  topDragon: {
    taunt: [
      'Haha! That hurt, little hero!',
      'Watch your step down there!',
      'Our flames burn brighter than your courage!',
      'Is that all a village kid can do?',
      'Another stumble! The sky laughs at you!',
    ],
    grumble: [
      'Grr! Keep your paws off that diamond!',
      'No! Those gems belong in ashes!',
      'Stop finding the hidden diamonds!',
      'You got lucky with that sparkle!',
    ],
    idle: [
      'Run all you want, the embers never cool.',
      'My minions are watching every rooftop.',
      'Give up and go home—oh wait, it burned!',
      'Every second you linger, we grow stronger.',
    ],
  },
  villager: {
    cheer: [
      'Way to go! You avenged our homes!',
      'Look at her go! Keep pushing forward!',
      'Brilliant strike! The village believes in you!',
      'You found a diamond! Hope shines again!',
      'Hurrah! One step closer to restoring home!',
    ],
    boo: [
      'Oh no, be careful! Get back up!',
      'Watch out for those flames and spikes!',
      'Ouch! Stay sharp, little hero!',
      'Dont give up—take a breath and try again!',
    ],
  },
  crew: {
    cheer: [
      'Nice shot! That gravity gun rocks!',
      'Direct hit! Our sensors are cheering!',
      'Stellar jump! You are unstoppable out here!',
      'Diamond secured! That will power the restore!',
      'Checkpoint locked! Keep up the momentum!',
    ],
    boo: [
      'Hull breach! Watch the void drones!',
      'Careful! Space rocks hit hard if you slip!',
      'Whoa, mind the zero-g drop ahead!',
      'Shake it off, pilot! Aim that gravity gun!',
    ],
  },
  oldMan: {
    cheer: [
      'Magnificent! The light returns to our world!',
      'Your courage shines brighter than five diamonds!',
      'Keep going, child—restoration is within reach!',
      'Every star in this void remembers your bravery!',
    ],
    boo: [
      'Steady now, child. Rise once more.',
      'Even stars flicker before they blaze anew.',
      'Mind the molten stones—time your throw!',
      'Do not despair; the checkpoint holds you safe.',
    ],
  },
};

export function getAuthoredPool(voice: CharacterVoice, mood: ReactionMood): string[] {
  const bank = AUTHORED_LINES[voice];
  const direct = bank[mood];
  if (direct && direct.length > 0) return [...direct];
  // Fallback across moods of the same character if a specific mood isn't defined
  const first = Object.values(bank).find((arr) => Array.isArray(arr) && arr.length > 0);
  return first ? [...first] : ['Keep going!'];
}
