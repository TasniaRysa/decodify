import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Visible checkpoint flag/line. Crossing it activates it with a chime and
 * sets the level's respawn point.
 */
export class Checkpoint extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly cpId: string;
  activated = false;

  constructor(scene: GameScene, x: number, y: number, id?: string) {
    super(scene, x, y, TEX.checkpointOff);
    this.cpId = id ?? `${Math.round(x)}_${Math.round(y)}`;
    this.setOrigin(0.5, 1);
    this.y = y + GAME.TILE_SIZE / 2;
    this.setDepth(DEPTH.items);

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.body.setSize(28, 48);
    this.body.setOffset(2, 0);
    scene.groups.checkpoints.add(this);
  }

  activate(): boolean {
    if (this.activated) return false;
    this.activated = true;
    this.setTexture(TEX.checkpointOn);
    this.scene.tweens.add({
      targets: this,
      scaleY: 1.15,
      duration: 140,
      yoyo: true,
    });
    return true;
  }
}
