import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export type ProjectileKind = 'fire' | 'volcano';

/**
 * Enemy projectile: either DragonBoss fire breath ('fire', 3 hits = 1 heart)
 * or VolcanoMan magma ball ('volcano', 1 hit = 1 heart).
 */
export class EnemyProjectile extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  readonly kind: ProjectileKind;
  private lifeTimer?: Phaser.Time.TimerEvent;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    vx: number,
    vy: number,
    kind: ProjectileKind,
  ) {
    super(scene, x, y, kind === 'fire' ? TEX.fireball : TEX.volcanoBall);
    this.kind = kind;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.effects);

    scene.groups.projectiles.add(this);
    this.body.setAllowGravity(kind === 'volcano');
    this.body.setSize(12, 12);
    this.body.setVelocity(vx, vy);

    this.lifeTimer = scene.time.delayedCall(3800, () => {
      if (this.active) this.destroy();
    });

    this.once('destroy', () => {
      this.lifeTimer?.remove();
    });
  }
}
