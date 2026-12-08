import Phaser from 'phaser';
import { DEPTH } from '@/config/game';

/**
 * Base class for enemies.
 */
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  alive = true;
  points = 100;
  /** How fast the enemy patrols, px/s. */
  speed = 60;
  /** Whether landing on top kills this enemy. */
  stompable = true;
  /** Current hit points (1 for dragons, 2 for void drones). */
  hp = 1;
  /** Can be damaged by sword. */
  swordVulnerable = true;
  /** Can be damaged by thrown space rocks. */
  rockVulnerable = true;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, frame = 0) {
    super(scene, x, y, texture, frame);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies);
    this.body.setCollideWorldBounds(false);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.alive) this.tick(time, delta);
  }

  protected abstract tick(time: number, delta: number): void;

  /** Apply `units` of damage; returns true if the enemy died. */
  damage(units = 1): boolean {
    if (!this.alive) return false;
    this.hp = Math.max(0, this.hp - units);
    if (this.hp <= 0) {
      this.kill();
      return true;
    }
    this.setTint(0xffffff);
    this.scene.time.delayedCall(120, () => {
      if (this.alive) this.clearTint();
    });
    return false;
  }

  /** Defeated: flatten, fade, then remove. */
  kill(): void {
    if (!this.alive) return;
    this.alive = false;
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, 0);
    this.body.setAllowGravity(false);
    this.scene.tweens.add({
      targets: this,
      scaleY: 0.15,
      alpha: 0,
      y: this.y + 10,
      duration: 160,
      onComplete: () => this.destroy(),
    });
  }
}
