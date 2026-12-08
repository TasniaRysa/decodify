import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Hidden collectible diamond (1 per level, 5 total).
 */
export class Diamond extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  collected = false;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.diamond);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.items);

    scene.groups.diamonds.add(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(20, 20);
    this.body.setOffset(2, 2);

    scene.tweens.add({
      targets: this,
      y: y - 5,
      duration: 820,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.body.enable = false;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      y: this.y - 24,
      alpha: 0,
      scale: 2,
      duration: 280,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
