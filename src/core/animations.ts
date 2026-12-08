import Phaser from 'phaser';
import { TEX } from '@/core/textures';
import type { PlayerSpec } from '@/content/player';

/**
 * Animation definitions built from the player spec and enemy texture strips.
 */
export function registerAnimations(scene: Phaser.Scene, spec: PlayerSpec): void {
  const frames = (indices: number[]) => indices.map((frame) => ({ key: spec.texture, frame }));

  create(scene, 'player-idle', frames(spec.anims.idle), 3, -1);
  create(scene, 'player-run', frames(spec.anims.run), spec.runFrameRate, -1);
  create(scene, 'player-jump', frames(spec.anims.jump), 1, 0);
  create(scene, 'player-fall', frames(spec.anims.fall), 1, 0);
  create(scene, 'player-hurt', frames(spec.anims.hurt), 1, 0);

  createStrip(scene, 'walker-walk', TEX.walker, 6);
  createStrip(scene, 'purple-dragon-fly', TEX.purpleDragon, 6);
  createStrip(scene, 'red-dragon-fly', TEX.redDragon, 8);
  createStrip(scene, 'void-drone-hover', TEX.voidDrone, 6);
  createStrip(scene, 'dragon-boss-idle', TEX.dragonBoss, 4);
  createStrip(scene, 'volcano-man-idle', TEX.volcanoMan, 4);
}

function createStrip(scene: Phaser.Scene, key: string, tex: string, frameRate: number): void {
  create(
    scene,
    key,
    [
      { key: tex, frame: 0 },
      { key: tex, frame: 1 },
    ],
    frameRate,
    -1,
  );
}

function create(
  scene: Phaser.Scene,
  key: string,
  frames: Phaser.Types.Animations.AnimationFrame[],
  frameRate: number,
  repeat: number,
): void {
  if (scene.anims.exists(key)) return;
  scene.anims.create({ key, frames, frameRate, repeat });
}
