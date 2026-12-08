import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The exit. Supports locked state for boss levels until the boss dies.
 */
export class Goal extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  locked = false;
  private lockBadge?: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number, locked = false) {
    super(scene, x, y, TEX.goal);
    this.setOrigin(0.5, 1);
    this.y = y + GAME.TILE_SIZE / 2;
    this.setDepth(DEPTH.items);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.setLocked(locked);

    scene.tweens.add({
      targets: this,
      scaleX: 1.04,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.once('destroy', () => {
      this.lockBadge?.destroy();
    });
  }

  setLocked(locked: boolean): void {
    this.locked = locked;
    if (locked) {
      this.setAlpha(0.28);
      this.setTint(0x6c757d);
      if (!this.lockBadge) {
        this.lockBadge = this.scene.add
          .text(this.x, this.y - 104, 'BOSS LOCKED', {
            fontFamily: GAME.MONO,
            fontSize: '10px',
            color: '#ffb4b4',
            backgroundColor: '#0b1220cc',
            padding: { x: 4, y: 2 },
          })
          .setOrigin(0.5)
          .setDepth(DEPTH.items + 1);
      }
    } else {
      this.setAlpha(1);
      this.clearTint();
      this.lockBadge?.destroy();
      this.lockBadge = undefined;
    }
  }
}
