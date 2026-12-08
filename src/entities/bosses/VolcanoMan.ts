import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { EnemyProjectile } from '@/entities/Projectile';
import { BossHealth } from '@/systems/HealthSystem';
import { sound } from '@/systems/SoundManager';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Level 5 Boss: Volcano-man in Outer Space.
 * - 8 health units (12.5% per gravity-gun rock strike)
 * - Throws magma volcano balls (1 hit = 1 heart)
 * - Resets health & position when player respawns
 * - Unlocks the goal on death, triggering the Ending
 */
export class VolcanoMan extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly health = new BossHealth(8);
  readonly spawnX: number;
  readonly spawnY: number;

  alive = true;
  engaged = false;
  private hitFlashUntil = 0;
  private nextAttackAt = 0;
  private moveDir = -1;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.volcanoMan, 0);
    this.spawnX = x;
    this.spawnY = y;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies + 1);
    this.play('volcano-man-idle');

    scene.groups.bosses.add(this);
    this.body.setSize(48, 52);
    this.body.setOffset(8, 10);
    this.body.setCollideWorldBounds(true);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (!this.alive) return;

    const gameScene = this.scene as GameScene;
    const player = gameScene.player;
    if (!player || player.dead) return;

    const dist = Math.abs(player.x - this.x);
    if (!this.engaged && dist < 480) {
      this.engaged = true;
      sound.playBossRoar();
      this.emitHealth(true);
      bus.emit('toast', {
        text: 'Volcano-man! Hurl Space Rocks with the Gravity Gun (C or K) — 8 hits!',
      });
    }

    if (!this.engaged) {
      this.setVelocityX(0);
      return;
    }

    if (time < this.hitFlashUntil) {
      this.setTint(0xffffff);
    } else {
      this.clearTint();
    }

    if (this.body.blocked.left) this.moveDir = 1;
    else if (this.body.blocked.right) this.moveDir = -1;
    else this.moveDir = player.x < this.x ? -1 : 1;

    this.setVelocityX(this.moveDir * 68);
    this.setFlipX(player.x > this.x);

    if (time >= this.nextAttackAt) {
      this.nextAttackAt = time + 1950;
      const dir = player.x >= this.x ? 1 : -1;
      new EnemyProjectile(
        gameScene,
        this.x + dir * 24,
        this.y - 16,
        dir * 220,
        -380,
        'volcano',
      );
      if (this.health.units <= 4) {
        new EnemyProjectile(
          gameScene,
          this.x + dir * 24,
          this.y - 20,
          dir * 310,
          -260,
          'volcano',
        );
      }
    }
  }

  takeRockHit(time: number): boolean {
    if (!this.alive) return false;

    this.engaged = true;
    this.hitFlashUntil = time + 180;
    sound.playHit();
    this.scene.cameras.main.shake(90, 0.005);

    const dead = this.health.takeHit(1);
    this.emitHealth(!dead);

    if (dead) {
      this.die();
    }
    return true;
  }

  resetBoss(): void {
    if (!this.alive) return;
    this.health.reset();
    this.engaged = false;
    this.hitFlashUntil = 0;
    this.setPosition(this.spawnX, this.spawnY);
    this.body.setVelocity(0, 0);
    this.clearTint();
    this.emitHealth(false);
  }

  private emitHealth(visible: boolean): void {
    bus.emit('boss:health', {
      visible,
      name: 'VOLCANO-MAN',
      units: this.health.units,
      maxUnits: this.health.maxUnits,
    });
  }

  private die(): void {
    this.alive = false;
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, 0);
    this.body.setAllowGravity(false);
    sound.playBossRoar();
    this.scene.cameras.main.shake(300, 0.015);

    const gameScene = this.scene as GameScene;
    gameScene.burstEffect(this.x, this.y, 0xff5400, 32);
    gameScene.burstEffect(this.x, this.y - 14, 0xffbe0b, 22);
    gameScene.unlockBossGoal();

    bus.emit('toast', { text: 'Volcano-man defeated! Enter the Goal portal to restore the village!' });

    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scale: 1.5,
      duration: 480,
      onComplete: () => this.destroy(),
    });
  }
}
