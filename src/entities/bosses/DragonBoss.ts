import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { EnemyProjectile } from '@/entities/Projectile';
import { BossHealth } from '@/systems/HealthSystem';
import { sound } from '@/systems/SoundManager';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Level 3 Boss: Dragon Boss in the burning village square.
 * - 4 health units (25% per sword hit)
 * - 1 s invulnerability flash + knockback after each hit
 * - Fires dragon breath projectiles (3 hits = 1 heart)
 * - Resets health & position when player respawns
 * - Drops the Gravity Gun reward and unlocks the level goal on death
 */
export class DragonBoss extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly health = new BossHealth(4);
  readonly spawnX: number;
  readonly spawnY: number;

  alive = true;
  engaged = false;
  private invulnUntil = 0;
  private nextAttackAt = 0;
  private moveDir = -1;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.dragonBoss, 0);
    this.spawnX = x;
    this.spawnY = y;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies + 1);
    this.play('dragon-boss-idle');

    scene.groups.bosses.add(this);
    this.body.setSize(48, 48);
    this.body.setOffset(8, 12);
    this.body.setCollideWorldBounds(true);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (!this.alive) return;

    const gameScene = this.scene as GameScene;
    const player = gameScene.player;
    if (!player || player.dead) return;

    const dist = Math.abs(player.x - this.x);
    if (!this.engaged && dist < 440) {
      this.engaged = true;
      sound.playBossRoar();
      this.emitHealth(true);
      bus.emit('toast', { text: 'Dragon Boss! Use your Sword (X or J) — 4 hits to defeat!' });
    }

    if (!this.engaged) {
      this.setVelocityX(0);
      return;
    }

    // Invulnerability flash
    if (time < this.invulnUntil) {
      this.setAlpha(0.45 + 0.35 * Math.sin(time / 40));
    } else {
      this.setAlpha(1);
    }

    // Patrol & track player inside the village square
    if (this.body.blocked.left) this.moveDir = 1;
    else if (this.body.blocked.right) this.moveDir = -1;
    else if (time > this.invulnUntil) {
      this.moveDir = player.x < this.x ? -1 : 1;
    }

    if (time > this.invulnUntil) {
      this.setVelocityX(this.moveDir * 85);
    }
    this.setFlipX(player.x > this.x);

    // Fire breath attack
    if (time >= this.nextAttackAt) {
      this.nextAttackAt = time + 2100;
      const dir = player.x >= this.x ? 1 : -1;
      new EnemyProjectile(
        gameScene,
        this.x + dir * 26,
        this.y - 4,
        dir * 250,
        (player.y - this.y) * 0.4,
        'fire',
      );
      // Second angled ember when below half health
      if (this.health.units <= 2) {
        new EnemyProjectile(gameScene, this.x + dir * 26, this.y - 12, dir * 220, -90, 'fire');
      }
    }
  }

  takeSwordHit(fromX: number, time: number): boolean {
    if (!this.alive || time < this.invulnUntil) return false;

    this.engaged = true;
    this.invulnUntil = time + 1000;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * 220, -180);

    this.setTint(0xffffff);
    this.scene.time.delayedCall(140, () => {
      if (this.alive) this.clearTint();
    });

    sound.playHit();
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
    this.invulnUntil = 0;
    this.setPosition(this.spawnX, this.spawnY);
    this.body.setVelocity(0, 0);
    this.setAlpha(1);
    this.emitHealth(false);
  }

  private emitHealth(visible: boolean): void {
    bus.emit('boss:health', {
      visible,
      name: 'DRAGON BOSS',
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
    this.scene.cameras.main.shake(260, 0.012);

    const gameScene = this.scene as GameScene;
    gameScene.burstEffect(this.x, this.y, 0xff6b35, 28);
    gameScene.burstEffect(this.x, this.y - 12, 0xffd166, 18);

    // Show dropped special weapon (Gravity Gun) celebration banner & unlock goal
    const dropLabel = this.scene.add
      .text(this.x, this.y - 36, 'GRAVITY GUN OBTAINED!', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#64dfdf',
        backgroundColor: '#0b1220dd',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects + 2);

    this.scene.tweens.add({
      targets: dropLabel,
      y: dropLabel.y - 32,
      alpha: 0,
      duration: 2400,
      onComplete: () => dropLabel.destroy(),
    });

    gameScene.unlockBossGoal();
    bus.emit('toast', { text: 'Dragon Boss defeated! Gravity Gun claimed — head to the Goal!' });

    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scale: 1.4,
      duration: 420,
      onComplete: () => this.destroy(),
    });
  }
}
