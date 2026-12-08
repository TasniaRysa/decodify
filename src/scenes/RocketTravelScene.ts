import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TEX } from '@/core/textures';
import { gameState } from '@/systems/GameState';
import { sound } from '@/systems/SoundManager';
import { seededRandom } from '@/utils/math';

const TRAVEL_DURATION_MS = 5200;

/**
 * Dimensional Rocket Travel cutscene (at most 8 seconds, skippable with Enter).
 * Carries the girl from Burning Village into Outer Space (Level 2-1).
 */
export class RocketTravelScene extends Phaser.Scene {
  private done = false;

  constructor() {
    super(SCENES.ROCKET_TRAVEL);
  }

  create(): void {
    this.done = false;
    sound.playRocketLaunch();

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x070817)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    // Streaking stars
    const rand = seededRandom(77);
    for (let i = 0; i < 60; i++) {
      const star = this.add
        .rectangle(rand() * GAME.WIDTH, rand() * GAME.HEIGHT, 16 + rand() * 34, 2, 0x7dd3fc, 0.7)
        .setDepth(DEPTH.hills);
      this.tweens.add({
        targets: star,
        x: -60,
        duration: 500 + rand() * 600,
        repeat: -1,
        onRepeat: () => {
          star.x = GAME.WIDTH + 40;
        },
      });
    }

    // Swirl portal ahead
    const portal = this.add
      .circle(GAME.WIDTH - 130, GAME.HEIGHT / 2, 76, 0x5a189a, 0.4)
      .setStrokeStyle(4, 0x64dfdf, 0.9)
      .setDepth(DEPTH.platforms);
    this.tweens.add({
      targets: portal,
      scale: 1.18,
      duration: 600,
      yoyo: true,
      repeat: -1,
    });

    // Rocket + hero riding toward portal
    const rocket = this.add
      .image(140, GAME.HEIGHT / 2, TEX.rocket)
      .setAngle(90)
      .setScale(1.8)
      .setDepth(DEPTH.player);
    const girlBadge = this.add
      .sprite(144, GAME.HEIGHT / 2 - 4, TEX.hero, 0)
      .setScale(0.95)
      .setDepth(DEPTH.player + 1);

    this.tweens.add({
      targets: [rocket, girlBadge],
      x: GAME.WIDTH - 160,
      duration: TRAVEL_DURATION_MS - 600,
      ease: 'Sine.easeInOut',
    });

    this.add
      .text(GAME.WIDTH / 2, 74, 'WARPING TO OUTER SPACE', {
        fontFamily: GAME.FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#64dfdf',
        stroke: '#0b1220',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 44, 'Equipped: Gravity Gun [C or K]   ·   Skip [ENTER]', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: '#ffe9a8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const onSkip = () => this.launchNext();
    this.input.keyboard?.on('keydown-ENTER', onSkip);
    this.input.keyboard?.on('keydown-SPACE', onSkip);
    this.input.once('pointerdown', onSkip);

    const timer = this.time.delayedCall(TRAVEL_DURATION_MS, () => this.launchNext());

    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-ENTER', onSkip);
      this.input.keyboard?.off('keydown-SPACE', onSkip);
      timer.remove();
    });
  }

  private launchNext(): void {
    if (this.done) return;
    this.done = true;
    gameState.startLevel('2-1');
    this.scene.start(SCENES.GAME, { levelId: '2-1' });
  }
}
