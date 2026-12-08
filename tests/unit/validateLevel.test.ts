import { describe, expect, it } from 'vitest';
import { validateLevel } from '@/utils/validateLevel';
import { allLevels } from '@/levels/worlds';

function level(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: '1-1',
    world: 1,
    name: 'Test Level',
    playerStart: { x: 1, y: 1 },
    legend: { '#': 'solid', '^': 'spike' },
    map: ['#####', '#...#', '#...#', '#####'],
    objects: [{ type: 'goal', x: 3, y: 2 }],
    ...overrides,
  };
}

describe('validateLevel', () => {
  it('accepts a well-formed level', () => {
    const { errors, warnings } = validateLevel(level(), 'ok.json');
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('rejects ragged rows', () => {
    const { errors } = validateLevel(level({ map: ['#####', '#...'] }));
    expect(errors.join('\n')).toContain('all rows must match');
  });

  it('rejects characters missing from the legend', () => {
    const { errors } = validateLevel(level({ map: ['#####', '#..X#', '#####', '#####'] }));
    expect(errors.join('\n')).toContain('"X"');
  });

  it('rejects a spawn inside a solid tile', () => {
    const { errors } = validateLevel(level({ playerStart: { x: 0, y: 0 } }));
    expect(errors.join('\n')).toContain('inside a solid tile');
  });

  it('rejects a level with no goal', () => {
    const { errors } = validateLevel(level({ objects: [] }));
    expect(errors.join('\n')).toContain('no `goal`');
  });

  it('rejects an unknown tile kind', () => {
    const { errors } = validateLevel(level({ legend: { '#': 'lava' } }));
    expect(errors.join('\n')).toContain('unknown tile kind');
  });

  it('warns about objects outside the map', () => {
    const { errors, warnings } = validateLevel(
      level({
        objects: [
          { type: 'goal', x: 3, y: 2 },
          { type: 'coin', x: 99, y: 2 },
        ],
      }),
    );
    expect(errors).toEqual([]);
    expect(warnings.join('\n')).toContain('outside the map');
  });

  it('rejects non-object input without throwing', () => {
    const { errors } = validateLevel(null);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects an empty map', () => {
    const { errors } = validateLevel(level({ map: [] }));
    expect(errors.join('\n')).toContain('non-empty');
  });

  it('validates all 5 registered campaign levels and their collectible quotas', () => {
    const levels = allLevels();
    expect(levels.map((l) => l.id)).toEqual(['1-1', '1-2', '1-3', '2-1', '2-2']);

    for (const lvl of levels) {
      const { errors, warnings } = validateLevel(lvl, lvl.id);
      expect(errors, `${lvl.id} errors`).toEqual([]);
      expect(warnings, `${lvl.id} warnings`).toEqual([]);

      const objects = lvl.objects ?? [];
      expect(objects.filter((o) => o.type === 'diamond')).toHaveLength(1);
      expect(objects.filter((o) => o.type === 'checkpoint').length).toBeGreaterThanOrEqual(1);
    }

    const coinCount = (id: string) =>
      (levels.find((l) => l.id === id)?.objects ?? []).filter((o) => o.type === 'coin').length;

    expect(coinCount('1-1')).toBe(15);
    expect(coinCount('1-2')).toBe(18);
    expect(coinCount('1-3')).toBe(17);
    expect(coinCount('2-1')).toBe(10);
    expect(coinCount('2-2')).toBe(10);
  });
});
