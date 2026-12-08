import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export const SPACE_ROCK_RESPAWN_MS = 3000;

/**
 * Throwable space rock resting at a fixed anchor point in World 2.
 * Hurled by the Gravity Gun (`C` or `K`), shatters on impact, and respawns at
 * its anchor 3 seconds after use so the player can never softlock.
 */
export class SpaceRock extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  readonly anchorX: number;
  readonly anchorY: number;
  rockState: 'ready' | 'thrown' | 'respawning' = 'ready';

  private hoverTween?: Phaser.Tweens.Tween;
  private anchorRing: Phaser.GameObjects.Arc;
  private respawnTimer?: Phaser.Time.TimerEvent;
  private flightTimer?: Phaser.Time.TimerEvent;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.spaceRock);
    this.anchorX = x;
    this.anchorY = y;

    // Subtle glowing anchor ring showing where the rock respawns
    this.anchorRing = scene.add
      .circle(x, y, 16, 0x64dfdf, 0.14)
      .setStrokeStyle(1.5, 0x64dfdf, 0.45)
      .setDepth(DEPTH.items - 1);

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.items);

    scene.groups.rocks.add(this);
    this.body.setAllowGravity(false);
    this.body.setSize(22, 22);
    this.body.setOffset(3, 3);

    this.startHover();

    this.once('destroy', () => {
      this.respawnTimer?.remove();
      this.flightTimer?.remove();
      this.anchorRing.destroy();
    });
  }

  private startHover(): void {
    this.hoverTween?.stop();
    this.x = this.anchorX;
    this.y = this.anchorY;
    this.hoverTween = this.scene.tweens.add({
      targets: this,
      y: this.anchorY - 4,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  isReady(): boolean {
    return this.rockState === 'ready' && this.active;
  }

  isThrown(): boolean {
    return this.rockState === 'thrown' && this.active;
  }

  throwInDirection(directionX: number, directionY = 0): boolean {
    if (!this.isReady()) return false;
    const magnitude = Math.hypot(directionX, directionY) || 1;
    const speed = 580;
    this.rockState = 'thrown';
    this.hoverTween?.stop();
    this.setAlpha(1);
    this.body.enable = true;
    this.body.setAllowGravity(false);
    this.body.setVelocity((directionX / magnitude) * speed, (directionY / magnitude) * speed);

    // Schedule 3s respawn countdown from use
    this.respawnTimer?.remove();
    this.respawnTimer = this.scene.time.delayedCall(SPACE_ROCK_RESPAWN_MS, () => {
      this.respawn();
    });

    // Safety expire if thrown off-screen
    this.flightTimer?.remove();
    this.flightTimer = this.scene.time.delayedCall(1800, () => {
      if (this.rockState === 'thrown') this.shatter();
    });
    return true;
  }

  shatter(): void {
    if (this.rockState !== 'thrown') return;
    this.rockState = 'respawning';
    this.flightTimer?.remove();
    this.body.setVelocity(0, 0);
    this.body.enable = false;
    this.setVisible(false);
  }

  private respawn(): void {
    if (!this.scene || !this.active) return;
    this.flightTimer?.remove();
    this.rockState = 'ready';
    this.setVisible(true);
    this.setAlpha(0.3);
    this.body.enable = true;
    this.body.setVelocity(0, 0);
    this.startHover();
    this.scene.tweens.add({
      targets: this,
      alpha: 1,
      duration: 240,
    });
  }
}
