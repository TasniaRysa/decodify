import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { TEX } from '@/core/textures';
import { TOTAL_DIAMONDS } from '@/systems/EconomySystem';
import { save } from '@/systems/SaveManager';
import { sound } from '@/systems/SoundManager';
import type { RunResult } from '@/types';

const ENDING_DURATION_MS = 9000;

/**
 * Ending Cutscene:
 * The girl returns by rocket, hands the diamonds to the Old Man, and the
 * village is restored to green grass, bright cottages, and cheering villagers.
 */
export class EndingScene extends Phaser.Scene {
  private result!: RunResult;
  private done = false;

  constructor() {
    super(SCENES.ENDING);
  }

  create(data: RunResult): void {
    this.result = data;
    this.done = false;

    const diamonds = data.diamonds ?? save.diamondCount();

    const theme = resolveTheme('meadow');
    createBackground(this, theme, GAME.WIDTH);

    // Restored green ground
    this.add
      .rectangle(0, 392, GAME.WIDTH, 148, 0x7a5230)
      .setOrigin(0)
      .setDepth(DEPTH.tiles);
    this.add
      .rectangle(0, 392, GAME.WIDTH, 14, 0x4fae56)
      .setOrigin(0)
      .setDepth(DEPTH.tiles + 1);

    // Restored cottage
    const g = this.add.graphics().setDepth(DEPTH.platforms);
    g.fillStyle(0xf4e4c1, 1);
    g.fillRect(140, 316, 118, 76);
    g.fillStyle(0xc14953, 1);
    g.fillTriangle(128, 316, 199, 266, 270, 316);
    g.fillStyle(0x7a5230, 1);
    g.fillRect(184, 348, 28, 44);
    g.fillStyle(0x7dd3fc, 1);
    g.fillRect(154, 338, 20, 20);
    g.fillRect(224, 338, 20, 20);

    // Rocket landing
    const rocket = this.add
      .image(760, 120, TEX.rocket)
      .setScale(1.4)
      .setDepth(DEPTH.platforms);
    this.tweens.add({
      targets: rocket,
      y: 348,
      duration: 1800,
      ease: 'Quad.easeOut',
    });

    // Old Man waiting & Girl approaching with diamonds
    const oldMan = this.add
      .sprite(430, 368, TEX.npcOldMan)
      .setScale(1.7)
      .setDepth(DEPTH.npcs);
    const girl = this.add
      .sprite(660, 368, TEX.hero, 0)
      .setScale(1.8)
      .setFlipX(true)
      .setDepth(DEPTH.player);
    girl.play('player-run');

    this.tweens.add({
      targets: girl,
      x: 492,
      duration: 2400,
      delay: 1400,
      onComplete: () => {
        if (!this.scene.isActive()) return;
        girl.play('player-idle');
        this.showDiamondTransfer(oldMan.x, oldMan.y - 36, diamonds);
      },
    });

    // Cheering villagers
    [320, 365, 570].forEach((vx, idx) => {
      const v = this.add
        .sprite(vx, 368, TEX.npcVillager)
        .setScale(1.5)
        .setFlipX(vx > 460)
        .setDepth(DEPTH.npcs);
      this.tweens.add({
        targets: v,
        y: 356,
        duration: 280,
        delay: idx * 140,
        yoyo: true,
        repeat: -1,
      });
    });

    // Letterbox banner + captions
    this.add
      .rectangle(0, 0, GAME.WIDTH, 56, 0x081410, 0.86)
      .setOrigin(0)
      .setDepth(DEPTH.overlay);
    this.add
      .rectangle(0, GAME.HEIGHT - 90, GAME.WIDTH, 90, 0x081410, 0.88)
      .setOrigin(0)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 28, 'THE VILLAGE RESTORED', {
        fontFamily: GAME.FONT,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#b7f0c8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay + 1);

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 46,
        diamonds >= TOTAL_DIAMONDS
          ? 'With all 5 diamonds returned to the Elder, every home and spirit shines bright again!'
          : `With ${diamonds} of ${TOTAL_DIAMONDS} diamonds given to the Elder, hope blossoms anew across the village.`,
        {
          fontFamily: GAME.FONT,
          fontSize: '18px',
          color: '#eaf3ff',
          align: 'center',
          wordWrap: { width: 820 },
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay + 1);

    this.add
      .text(GAME.WIDTH - 24, 28, 'Continue [ENTER]', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#ffd166',
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.overlay + 1)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.finish());

    sound.playHappyEndingMelody();

    const onEnter = () => this.finish();
    this.input.keyboard?.on('keydown-ENTER', onEnter);
    this.input.keyboard?.on('keydown-SPACE', onEnter);
    const timer = this.time.delayedCall(ENDING_DURATION_MS, () => this.finish());

    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-ENTER', onEnter);
      this.input.keyboard?.off('keydown-SPACE', onEnter);
      timer.remove();
      sound.stopMusic();
    });
  }

  private showDiamondTransfer(x: number, y: number, count: number): void {
    const shown = Math.max(1, count);
    for (let i = 0; i < shown; i++) {
      const gem = this.add
        .image(x + 48, y + 10, TEX.diamond)
        .setDepth(DEPTH.effects);
      this.tweens.add({
        targets: gem,
        x: x + (i - (shown - 1) / 2) * 20,
        y: y - 16,
        duration: 600,
        delay: i * 160,
        ease: 'Back.easeOut',
      });
    }
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    sound.stopMusic();
    this.scene.start(SCENES.RESULT, this.result);
  }
}
