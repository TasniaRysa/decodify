import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { TEX } from '@/core/textures';
import { abilitiesForLevel, type LevelAbilities } from '@/systems/EconomySystem';
import { input } from '@/systems/InputManager';
import { sound } from '@/systems/SoundManager';
import { approach } from '@/utils/math';
import type { PlayerSpec } from '@/content/player';
import type { GameScene } from '@/scenes/GameScene';

export const PLAYER_ANIM = {
  idle: 'player-idle',
  run: 'player-run',
  jump: 'player-jump',
  fall: 'player-fall',
  hurt: 'player-hurt',
} as const;

const SWORD_COOLDOWN_MS = 350;
const GRAVITY_GUN_COOLDOWN_MS = 500;
const GRAVITY_GUN_RANGE_PX = 240;
/**
 * Where the hand holds the weapon texture, as a fraction of its width.
 * Both weapon textures are drawn pointing right with the grip at the left end.
 */
const WEAPON_GRIP_X = 0.15;

/**
 * The girl protagonist controller.
 * - Jump always enabled
 * - Sword (`X` or `J`) in Levels 2 and 3 (0.35s cooldown, hits forward & backward at once)
 * - Gravity Gun (`C` or `K`) in Levels 4 and 5 (0.5s cooldown, hurls nearest space rock)
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly spec: PlayerSpec;
  readonly abilities: LevelAbilities;
  dead = false;

  private coyote = 0;
  private buffer = 0;
  private jumpCutDone = true;
  private invulnUntil = 0;
  private swordReadyAt = 0;
  private gravityReadyAt = 0;
  private facing = 1;
  private weapon?: Phaser.GameObjects.Image;
  private weaponKick = 0;
  private weaponTween?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene, x: number, y: number, spec: PlayerSpec, levelId = '1-1') {
    super(scene, x, y, spec.texture, spec.anims.idle[0] ?? 0);
    this.spec = spec;
    this.abilities = abilitiesForLevel(levelId);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.player);
    this.body.setSize(spec.body.width, spec.body.height);
    this.body.setOffset(spec.body.offsetX, spec.body.offsetY);
    this.body.setCollideWorldBounds(false);
    this.play(PLAYER_ANIM.idle);

    // Always-visible held weapon (sword in sword levels, gravity gun in gun levels).
    if (this.abilities.gravityGun || this.abilities.sword) {
      const isGun = this.abilities.gravityGun;
      this.weapon = scene.add
        .image(x, y, isGun ? TEX.gravityGun : TEX.sword)
        .setOrigin(WEAPON_GRIP_X, 0.5)
        .setScale(1.35)
        .setDepth(DEPTH.player + 1);
      this.once('destroy', () => this.weapon?.destroy());
    }
  }

  /** Keep the held weapon glued to the hand. `swingAngle` is set by the swing tween. */
  private updateWeapon(time: number): void {
    const weapon = this.weapon;
    if (!weapon) return;
    const f = this.facing;
    const isGun = this.abilities.gravityGun;
    const bob = this.body.blocked.down && Math.abs(this.body.velocity.x) > 18 ? Math.sin(time / 60) * 1 : 0;
    const kick = this.weaponKick;
    weapon.setVisible(!this.dead);
    weapon.setAlpha(this.alpha);
    // Phaser mirrors a flipped texture about its centre, not about its origin.
    // Mirror the origin too, otherwise a left-facing weapon pivots on its tip.
    weapon.setFlipX(f < 0);
    weapon.setOrigin(f < 0 ? 1 - WEAPON_GRIP_X : WEAPON_GRIP_X, 0.5);
    weapon.setPosition(this.x + f * (isGun ? 6 - kick : 7), this.y + 3 + bob);
    // Tilt the gravity gun toward the selected eight-way aim direction.
    const aim = input.aimVector(f);
    const base = isGun ? (Math.atan2(aim.y, Math.abs(aim.x)) * 180) / Math.PI : -50;
    const angle = isGun ? base : base + this.swingAngle;
    weapon.setAngle(f < 0 ? -angle : angle);
  }

  private swingAngle = 0;

  /** Facing direction: 1 = right, -1 = left. */
  get direction(): number {
    return this.facing;
  }

  isInvulnerable(time: number): boolean {
    return time < this.invulnUntil;
  }

  clearInvulnerability(): void {
    this.invulnUntil = 0;
    this.setAlpha(1);
    this.clearTint();
  }

  override update(time: number, delta: number): void {
    if (this.dead) {
      this.weapon?.setVisible(false);
      return;
    }

    const dt = Math.min(delta, 40) / 1000;
    const onGround = this.body.blocked.down;

    this.body.setMaxVelocity(TUNING.maxRun * 2.2, TUNING.maxFall);

    this.coyote = onGround ? TUNING.coyoteMs : Math.max(0, this.coyote - delta);
    if (input.consumeJump()) this.buffer = TUNING.jumpBufferMs;
    else this.buffer = Math.max(0, this.buffer - delta);

    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const target = dir * TUNING.maxRun;
    const accel = onGround ? (dir !== 0 ? TUNING.runAccel : TUNING.runDecel) : TUNING.airAccel;
    this.body.setVelocityX(approach(this.body.velocity.x, target, accel * dt));

    if (dir !== 0) {
      this.facing = dir;
      this.setFlipX(dir < 0);
    }

    if (this.buffer > 0) {
      if (this.coyote > 0) {
        this.body.setVelocityY(-TUNING.jumpVelocity);
        this.buffer = 0;
        this.coyote = 0;
        this.jumpCutDone = false;
        sound.playJump();
      } else if (this.tryAirJump()) {
        this.buffer = 0;
        this.jumpCutDone = false;
      }
    }

    if (!input.jumpHeld && !this.jumpCutDone && this.body.velocity.y < 0) {
      this.body.setVelocityY(this.body.velocity.y * TUNING.jumpCut);
      this.jumpCutDone = true;
    }

    // --- Sword (Levels 2 & 3) -------------------------------------------
    if (input.consumeSword() && this.abilities.sword && time >= this.swordReadyAt) {
      this.swordReadyAt = time + SWORD_COOLDOWN_MS;
      this.performSwordSwing(time);
    }

    // --- Gravity Gun (Levels 4 & 5) -------------------------------------
    if (input.consumeGravity() && this.abilities.gravityGun && time >= this.gravityReadyAt) {
      this.gravityReadyAt = time + GRAVITY_GUN_COOLDOWN_MS;
      this.performGravityGun();
    }

    this.updateWeapon(time);

    // --- animation -------------------------------------------------------
    const vx = Math.abs(this.body.velocity.x);
    if (!onGround) {
      this.play(this.body.velocity.y < 0 ? PLAYER_ANIM.jump : PLAYER_ANIM.fall, true);
    } else if (vx > 18) {
      this.play(PLAYER_ANIM.run, true);
    } else {
      this.play(PLAYER_ANIM.idle, true);
    }

    // --- invulnerability blink -------------------------------------------
    this.setAlpha(this.isInvulnerable(time) ? 0.45 + 0.25 * Math.sin(time / 55) : 1);
  }

  private performSwordSwing(time: number): void {
    sound.playSwordSwing();
    const slash = this.scene.add
      .image(this.x, this.y + 2, TEX.swordSlash)
      .setDepth(DEPTH.effects)
      .setScale(1.15, 1.1);

    this.scene.tweens.add({
      targets: slash,
      scaleX: 1.45,
      alpha: 0,
      duration: 180,
      onComplete: () => slash.destroy(),
    });

    const gameScene = this.scene as GameScene;
    gameScene.resolveSwordSwing(this.x, this.y, 58, 34, time);

    // Swing the held sword from raised to low in an arc.
    this.weaponTween?.stop();
    this.swingAngle = -40;
    this.weaponTween = this.scene.tweens.add({
      targets: this,
      swingAngle: 130,
      duration: 140,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.swingAngle = 0;
      },
    });
  }

  private performGravityGun(): void {
    // Recoil the held gun and flash its muzzle so the shot reads clearly.
    this.weaponKick = 5;
    this.scene.tweens.add({ targets: this, weaponKick: 0, duration: 140 });
    const muzzle = this.scene.add
      .circle(this.x + this.facing * 28, this.y + 3, 5, 0xe0ffff, 0.9)
      .setDepth(DEPTH.effects);
    this.scene.tweens.add({
      targets: muzzle,
      scale: 2.2,
      alpha: 0,
      duration: 160,
      onComplete: () => muzzle.destroy(),
    });
    const gameScene = this.scene as GameScene;
    const rock = gameScene.findNearestReadyRock(this.x, this.y, GRAVITY_GUN_RANGE_PX);

    // Visual cyan pulse ring even if no rock is in range
    const ring = this.scene.add
      .circle(this.x + this.facing * 14, this.y, 8, 0x64dfdf, 0.35)
      .setStrokeStyle(2, 0x64dfdf, 0.9)
      .setDepth(DEPTH.effects);
    this.scene.tweens.add({
      targets: ring,
      radius: 26,
      alpha: 0,
      duration: 200,
      onComplete: () => ring.destroy(),
    });

    if (!rock) return;

    sound.playGravityGun();
    const beam = this.scene.add
      .line(0, 0, this.x, this.y, rock.x, rock.y, 0x64dfdf, 0.9)
      .setOrigin(0)
      .setLineWidth(3)
      .setDepth(DEPTH.effects);
    this.scene.tweens.add({
      targets: beam,
      alpha: 0,
      duration: 160,
      onComplete: () => beam.destroy(),
    });

    const aim = input.aimVector(this.facing);
    rock.throwInDirection(aim.x, aim.y);
  }

  /** A stomp bounce. Refills the jump so chaining feels good. */
  bounce(strength = TUNING.stompBounce): void {
    this.body.setVelocityY(-strength);
    this.jumpCutDone = true;
  }

  protected tryAirJump(): boolean {
    return false;
  }

  springBounce(): void {
    this.body.setVelocityY(-TUNING.springVelocity);
    this.jumpCutDone = false;
  }

  /** Take a hit. Returns false when still invulnerable. */
  hurt(fromX: number, time: number): boolean {
    if (this.dead || this.isInvulnerable(time)) return false;

    this.invulnUntil = time + TUNING.invulnMs;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * TUNING.knockbackX, -TUNING.knockbackY);
    this.play(PLAYER_ANIM.hurt, true);

    this.setTint(0xff8a8a);
    this.scene.time.delayedCall(150, () => {
      if (this.active) this.clearTint();
    });
    return true;
  }

  /** Death animation before checkpoint respawn. */
  kill(): void {
    if (this.dead) return;
    this.dead = true;
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, -240);
    this.body.setAllowGravity(true);
    this.play(PLAYER_ANIM.hurt, true);
    this.setTint(0xff6b6b);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      y: this.y - 36,
      duration: 420,
      delay: 80,
    });
  }
}
