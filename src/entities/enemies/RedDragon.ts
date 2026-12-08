import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Red Dragon: faster patrol with a flame crest.
 * Sword only! Stomping it does not kill it and hurts the player.
 */
export class RedDragon extends Enemy {
  private dir = -1;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.redDragon, 0);
    this.body.setSize(24, 24);
    this.body.setOffset(4, 6);
    this.speed = 112;
    this.points = 150;
    this.stompable = false;
    this.hp = 1;
    this.play('red-dragon-fly');
    scene.groups.enemies.add(this);
  }

  protected tick(_time: number, _delta: number): void {
    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    const level = (this.scene as GameScene).level;
    if (level) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 4);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    this.setVelocityX(this.dir * this.speed);
    this.setFlipX(this.dir > 0);
  }
}
