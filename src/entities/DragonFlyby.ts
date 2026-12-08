
import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';

/**
 * A one-time, non-combat dragon flyby.
 * It uses the same sprite texture and animation as the Level 3 Dragon Boss.
 */
export class DragonFlyby extends Phaser.GameObjects.Sprite {
  constructor(scene: Phaser.Scene) {
    super(scene, -150, GAME.HEIGHT * 0.32, TEX.dragonBoss, 0);

    scene.add.existing(this);

    this.setScrollFactor(0);
    this.setDepth(DEPTH.effects + 1);
    this.setScale(2);
    this.setFlipX(true);
    this.play('dragon-boss-idle');

    const baseY = this.y;

    // Fly from left to right exactly once.
    scene.tweens.add({
      targets: this,
      x: GAME.WIDTH + 170,
      duration: 3400,
      ease: 'Linear',
      onComplete: () => {
        this.destroy();
      },
    });

    // Gentle vertical movement, similar to the boss's flying motion.
    scene.tweens.add({
      targets: this,
      y: baseY + 28,
      duration: 450,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }
}
