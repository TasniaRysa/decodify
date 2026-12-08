import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { seededRandom } from '@/utils/math';
import type { Theme, ThemeName } from '@/types';

/**
 * Parallax backdrop tailored to the level theme:
 * - village: fiery horizon glow, distant burning cottages, smoky clouds
 * - space: twinkling starfield, ringed planet, dark cosmic ridges
 * - default: sun/moon, hills, clouds
 */
export function createBackground(
  scene: Phaser.Scene,
  theme: Theme,
  widthPx: number,
  themeName?: ThemeName,
): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  if (themeName === 'space') {
    const stars = scene.add.graphics().setScrollFactor(0.05).setDepth(DEPTH.hills - 2);
    const rand = seededRandom(42);
    for (let i = 0; i < 90; i++) {
      const sx = rand() * (GAME.WIDTH + 300);
      const sy = rand() * (GAME.HEIGHT - 90);
      const r = rand() > 0.8 ? 2 : 1;
      stars.fillStyle(rand() > 0.7 ? 0x64dfdf : 0xffffff, 0.45 + rand() * 0.55);
      stars.fillCircle(sx, sy, r);
    }

    // Ringed planet pinned softly
    const planet = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.hills - 1);
    planet.fillStyle(0x4c1d95, 0.55);
    planet.fillCircle(GAME.WIDTH - 160, 115, 44);
    planet.lineStyle(4, 0x64dfdf, 0.45);
    planet.strokeEllipse(GAME.WIDTH - 160, 115, 130, 26);
  } else {
    const sun = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(DEPTH.hills - 1);
    const sunColor = themeName === 'village' ? 0xff7b3b : 0xffffff;
    sun.fillStyle(sunColor, 0.18);
    sun.fillCircle(GAME.WIDTH - 150, 110, 84);
    sun.fillStyle(sunColor, 0.32);
    sun.fillCircle(GAME.WIDTH - 150, 110, 50);
  }

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, GAME.HEIGHT - 6, 340, 220);
  }

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 18, 420, 210);
  }

  if (themeName === 'village') {
    // Distant burning village silhouettes
    const houses = scene.add.graphics().setScrollFactor(0.45).setDepth(DEPTH.hills + 2);
    for (let x = 90; x < nearWidth + 120; x += 260) {
      houses.fillStyle(0x1f100e, 0.9);
      houses.fillRect(x, GAME.HEIGHT - 125, 44, 34);
      houses.fillTriangle(
        x - 6,
        GAME.HEIGHT - 125,
        x + 22,
        GAME.HEIGHT - 148,
        x + 50,
        GAME.HEIGHT - 125,
      );
      // flickering fire glow
      houses.fillStyle(0xff6b35, 0.75);
      houses.fillTriangle(
        x + 8,
        GAME.HEIGHT - 125,
        x + 18,
        GAME.HEIGHT - 156,
        x + 30,
        GAME.HEIGHT - 125,
      );
      houses.fillStyle(0xffbe0b, 0.8);
      houses.fillTriangle(
        x + 13,
        GAME.HEIGHT - 125,
        x + 19,
        GAME.HEIGHT - 144,
        x + 25,
        GAME.HEIGHT - 125,
      );
    }
  }

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, themeName === 'space' ? 0.25 : 0.75);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }
}
