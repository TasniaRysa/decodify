import Phaser from 'phaser';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Void Drone: hovers, drifts, and swoops toward the player in Outer Space.
 * Max health 2 units (2 gravity-gun space rock strikes kill it).
 */
export class VoidDrone extends Enemy {
  private homeX: number;
  private homeY: number;
  private phaseOffset = Math.random() * Math.PI * 2;
  private swoopCooldownUntil = 0;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.voidDrone, 0);
    this.homeX = x;
    this.homeY = y;
    this.body.setAllowGravity(false);
    this.body.setSize(22, 22);
    this.body.setOffset(5, 5);
    this.stompable = false;
    this.hp = 2;
    this.points = 200;
    this.speed = 95;
    this.play('void-drone-hover');
    scene.groups.enemies.add(this);
    // Re-apply allowGravity(false) after adding to physics group (group defaults override!)
    this.body.setAllowGravity(false);
  }

  protected tick(time: number, _delta: number): void {
    const gameScene = this.scene as GameScene;
    const player = gameScene.player;
    if (!player || player.dead) return;

    const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);

    if (dist < 240 && time > this.swoopCooldownUntil) {
      // Swoop toward player
      const angle = Phaser.Math.Angle.Between(this.x, this.y, player.x, player.y);
      this.setVelocity(Math.cos(angle) * 145, Math.sin(angle) * 120);
      if (dist < 46) {
        this.swoopCooldownUntil = time + 1400;
      }
    } else {
      // Hover and drift around home anchor
      const targetX = this.homeX + Math.sin(time * 0.0018 + this.phaseOffset) * 58;
      const targetY = this.homeY + Math.cos(time * 0.0024 + this.phaseOffset) * 26;
      const vx = Phaser.Math.Clamp((targetX - this.x) * 2.2, -95, 95);
      const vy = Phaser.Math.Clamp((targetY - this.y) * 2.2, -75, 75);
      this.setVelocity(vx, vy);
    }

    this.setFlipX(this.body.velocity.x > 5);
  }
}
