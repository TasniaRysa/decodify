import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { EnemyProjectile } from '@/entities/Projectile';
import { BossHealth } from '@/systems/HealthSystem';
import { sound } from '@/systems/SoundManager';
import type { GameScene } from '@/scenes/GameScene';

// --- Size ---
const BOSS_SCALE = 2;     // 1 = original size, 2 = double

// --- Flight tuning ---
const HOVER_OFFSET = 72;    // px above spawn point the sine wave is centered on
const WAVE_AMP = 36;        // px up/down
const WAVE_SPEED = 0.003;   // radians per ms (smaller = slower wave)
const FLY_SPEED = 110;      // horizontal px/s while patrolling
const MAX_VY = 220;         // vertical speed cap (keeps the return climb smooth)
const PATROL_LEFT = 480;    // px the dragon patrols left of spawn
const PATROL_RIGHT = 160;   // px the dragon patrols right of spawn

// --- Attack tuning ---
const MOUTH_X = 26;         // mouth distance from center, in the facing direction (unscaled)
const MOUTH_Y = -5;         // mouth offset from center (unscaled, negative = up)
const FIRE_INTERVAL = 2100; // ms between fire breaths
const FIRE_SPEED = 250;
const DIVE_INTERVAL = 5500; // ms between dives (full health)
const DIVE_INTERVAL_RAGE = 3800; // ms between dives (half health or less)
const DIVE_WINDUP = 400;    // ms warning flash before a dive
const DIVE_SPEED = 300;
const DIVE_MAX_MS = 1300;   // safety cutoff for a dive

type Mode = 'patrol' | 'windup' | 'dive';

/**
 * Level 3 Boss: Dragon Boss flying over the burning village square.
 * - 4 health units (25% per sword hit)
 * - 1 s invulnerability flash + knockback after each hit
 * - Flies left/right on a sine wave, head flips with flight direction
 * - Breathes fire from its mouth (3 hits = 1 heart) and periodically dives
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
  private facing = -1; // -1 = left (sprite's native direction), 1 = right

  private mode: Mode = 'patrol';
  private nextDiveAt = 0;
  private windupEndsAt = 0;
  private diveEndsAt = 0;
  private diveTargetX = 0;
  private diveTargetY = 0;

  private readonly hoverY: number;
  private readonly minX: number;
  private readonly maxX: number;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.dragonBoss, 0);
    this.spawnX = x;
    this.spawnY = y;
    this.hoverY = y - HOVER_OFFSET;

    const worldW = scene.physics.world.bounds.width;
    this.minX = Math.max(64, x - PATROL_LEFT);
    this.maxX = Math.min(worldW - 64, x + PATROL_RIGHT);

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.enemies + 1);
    this.play('dragon-boss-idle');
    this.setScale(BOSS_SCALE);
    this.setPosition(x, this.hoverY);

    scene.groups.bosses.add(this);
    this.body.setAllowGravity(false);
    this.body.setDrag(400, 400); // lets knockback fade out while flying
    this.body.setSize(52, 34);   // unscaled sprite-space size; Phaser applies the scale
    this.body.setOffset(6, 14);
    this.body.setCollideWorldBounds(true);
  }

  /** True while the dragon is flashing/stunned after a sword hit. */
  isRecovering(time: number): boolean {
    return time < this.invulnUntil;
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (!this.alive) return;

    const gameScene = this.scene as GameScene;
    const player = gameScene.player;
    if (!player) return;

    // Player is dead / respawning: hold still until resetBoss() runs
    if (player.dead) {
      this.setVelocity(0, 0);
      return;
    }

    const dist = Math.abs(player.x - this.x);
    if (!this.engaged && dist < 440) {
      this.engaged = true;
      this.nextAttackAt = time + 800;
      this.nextDiveAt = time + 3000;
      sound.playBossRoar();
      this.emitHealth(true);
      bus.emit('toast', { text: 'Dragon Boss! Use your Sword (X or J) — 4 hits to defeat!' });
    }

    if (!this.engaged) {
      this.setVelocity(0, 0);
      return;
    }

    const hurtStun = time < this.invulnUntil;

    // Invulnerability flash
    if (hurtStun) {
      this.setAlpha(0.45 + 0.35 * Math.sin(time / 40));
    } else {
      this.setAlpha(1);
    }

    // While recovering from a hit: drift on knockback, drop any attack in progress
    if (hurtStun) {
      if (this.mode !== 'patrol') {
        this.mode = 'patrol';
        this.clearTint();
      }
      this.applyFacing();
      return;
    }

    switch (this.mode) {
      case 'patrol':
        this.updatePatrol(time, player.x, player.y);
        break;
      case 'windup':
        this.updateWindup(time, player.x);
        break;
      case 'dive':
        this.updateDive(time);
        break;
    }

    this.applyFacing();
  }

  /* ---------------------------------------------------------- behaviors */

  private updatePatrol(time: number, playerX: number, playerY: number): void {
    // Left <-> right with a sine wave on Y
    if (this.x <= this.minX) this.moveDir = 1;
    else if (this.x >= this.maxX) this.moveDir = -1;
    this.facing = this.moveDir;

    this.setVelocityX(this.moveDir * FLY_SPEED);
    const targetY = this.hoverY + Math.sin(time * WAVE_SPEED) * WAVE_AMP;
    this.setVelocityY(Phaser.Math.Clamp((targetY - this.y) * 8, -MAX_VY, MAX_VY));

    // Fire breath from the mouth, only when the player is in front
    if (time >= this.nextAttackAt) {
      const inFront = (playerX - this.x) * this.facing > 0;
      if (inFront) {
        this.nextAttackAt = time + FIRE_INTERVAL;
        this.breatheFire(playerX, playerY);
      } else {
        this.nextAttackAt = time + 250; // retry soon, don't shoot backwards
      }
    }

    // Start a dive attack
    if (time >= this.nextDiveAt) {
      this.mode = 'windup';
      this.windupEndsAt = time + DIVE_WINDUP;
      this.setTint(0xff8888);
    }
  }

  private updateWindup(time: number, playerX: number): void {
    // Hover in place and turn toward the player
    this.setVelocity(0, 0);
    this.facing = playerX >= this.x ? 1 : -1;

    if (time >= this.windupEndsAt) {
      const player = (this.scene as GameScene).player;
      this.diveTargetX = player.x;
      // Never dive below spawn height (keeps the dragon off the floor)
      this.diveTargetY = Math.min(player.y, this.spawnY - 10 - 12 * BOSS_SCALE);
      this.diveEndsAt = time + DIVE_MAX_MS;
      this.facing = this.diveTargetX >= this.x ? 1 : -1;
      this.mode = 'dive';
      this.clearTint();
      sound.playBossRoar();
    }
  }

  private updateDive(time: number): void {
    const dx = this.diveTargetX - this.x;
    const dy = this.diveTargetY - this.y;
    const d = Math.hypot(dx, dy);

    if (d < 24 || time >= this.diveEndsAt) {
      // Dive finished: climb back into the patrol wave
      this.mode = 'patrol';
      this.moveDir = this.x > (this.minX + this.maxX) / 2 ? -1 : 1;
      this.facing = this.moveDir;
      const rage = this.health.units <= 2;
      this.nextDiveAt = time + (rage ? DIVE_INTERVAL_RAGE : DIVE_INTERVAL);
      this.nextAttackAt = Math.max(this.nextAttackAt, time + 700);
      return;
    }

    this.setVelocity((dx / d) * DIVE_SPEED, (dy / d) * DIVE_SPEED);
    if (Math.abs(dx) > 8) this.facing = dx > 0 ? 1 : -1;
  }

  private breatheFire(targetX: number, targetY: number): void {
    const gameScene = this.scene as GameScene;
    const mx = this.x + this.facing * MOUTH_X * BOSS_SCALE;
    const my = this.y + MOUTH_Y * BOSS_SCALE;

    // Aim at the player, but never more than ~35 degrees off the facing axis
    const raw = Math.atan2(targetY - my, (targetX - mx) * this.facing);
    const clamped = Phaser.Math.Clamp(raw, -0.6, 0.6);
    const vx = Math.cos(clamped) * FIRE_SPEED * this.facing;
    const vy = Math.sin(clamped) * FIRE_SPEED;

    new EnemyProjectile(gameScene, mx, my, vx, vy, 'fire');

    // Second angled ember when below half health
    if (this.health.units <= 2) {
      new EnemyProjectile(gameScene, mx, my - 8 * BOSS_SCALE, vx * 0.9, vy - 90, 'fire');
    }
  }

  /** Sprite art faces left, so flip when facing right. */
  private applyFacing(): void {
    this.setFlipX(this.facing > 0);
  }

  /* ------------------------------------------------------------- damage */

  takeSwordHit(fromX: number, time: number): boolean {
    if (!this.alive || time < this.invulnUntil) return false;

    this.engaged = true;
    this.invulnUntil = time + 1000;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * 220, -180);

    // Cancel any windup / dive; schedule the next one after recovery
    this.mode = 'patrol';
    this.nextDiveAt = time + 2500;
    this.nextAttackAt = Math.max(this.nextAttackAt, time + 1200);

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
    this.mode = 'patrol';
    this.nextDiveAt = 0;
    this.nextAttackAt = 0;
    this.moveDir = -1;
    this.facing = -1;
    this.setPosition(this.spawnX, this.hoverY);
    this.body.setVelocity(0, 0);
    this.setAngle(0);
    this.setScale(BOSS_SCALE);
    this.clearTint();
    this.setAlpha(1);
    this.applyFacing();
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
    this.mode = 'patrol';
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, 0);
    this.body.setAllowGravity(false);
    this.setAlpha(1);
    this.setTint(0xffffff);
    sound.playBossRoar();
    this.scene.cameras.main.shake(260, 0.012);

    const gameScene = this.scene as GameScene;
    gameScene.burstEffect(this.x, this.y, 0xff6b35, 28);
    gameScene.burstEffect(this.x, this.y - 12, 0xffd166, 18);

    // Show dropped special weapon (Gravity Gun) celebration banner & unlock goal
    const dropLabel = this.scene.add
      .text(this.x, this.y - 36 * BOSS_SCALE, 'GRAVITY GUN OBTAINED!', {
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

    // Tumble, fall and fade out
    this.scene.tweens.add({
      targets: this,
      angle: this.facing > 0 ? 100 : -100,
      y: this.y + 70,
      alpha: 0,
      scale: BOSS_SCALE * 1.3,
      duration: 700,
      ease: 'Quad.easeIn',
      onComplete: () => this.destroy(),
    });
  }
}