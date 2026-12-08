import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { registerAnimations } from '@/core/animations';
import { createBackground } from '@/core/background';
import { createGameTextures, TEX } from '@/core/textures';
import { PLAYER_SPEC } from '@/content/player';
import { save } from '@/systems/SaveManager';
import { sound } from '@/systems/SoundManager';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    // All textures are procedurally generated on canvas in BootScene.
  }

  create(): void {
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private footer!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    const theme = resolveTheme('village');
    createBackground(this, theme, GAME.WIDTH, 'village');

    const centerX = GAME.WIDTH / 2;

    this.add.rectangle(centerX, 270, 840, 390, 0x0b1019, 0.64).setStrokeStyle(1, 0xd7aa68, 0.36);
    const ornament = this.add.graphics().setDepth(1);
    ornament.lineStyle(2, 0xe8bd76, 0.62);
    ornament.lineBetween(170, 91, 790, 91);
    ornament.lineBetween(170, 465, 790, 465);
    ornament.fillStyle(0xe8bd76, 0.9);
    ornament.fillPoints([{ x: 480, y: 85 }, { x: 487, y: 91 }, { x: 480, y: 97 }, { x: 473, y: 91 }], true);
    ornament.fillPoints([{ x: 480, y: 459 }, { x: 487, y: 465 }, { x: 480, y: 471 }, { x: 473, y: 465 }], true);

    const dragon = this.add.sprite(-70, 112, TEX.redDragon).setScale(2.4).setAlpha(0.78).setDepth(0);
    dragon.play('red-dragon-fly');
    this.tweens.add({ targets: dragon, x: GAME.WIDTH + 90, y: 95, duration: 11500, repeat: -1, yoyo: true, ease: 'Sine.easeInOut', onYoyo: () => dragon.setFlipX(true), onRepeat: () => dragon.setFlipX(false) });

    this.add.text(centerX, 112, 'A STORY OF ASH & STARS', {
      fontFamily: 'MedievalSharp, Georgia, serif', fontSize: '13px', color: '#dfbb83', letterSpacing: 4,
    }).setOrigin(0.5);

    this.add
      .text(centerX, 158, 'DECODIFY', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '72px',
        fontStyle: 'bold',
        color: '#f3dfbf',
        stroke: '#211619',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setShadow(0, 7, '#000000aa', 14);

    this.add
      .text(centerX, 210, 'Ashes of the Village · Journey Beyond the Stars', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#d5c6b6',
        letterSpacing: 1,
      })
      .setOrigin(0.5);

    this.add.ellipse(centerX, 334, 132, 20, 0xffa348, 0.18);
    this.add.image(centerX, 335, TEX.diamond).setScale(1.2).setAlpha(0.75);
    const hero = this.add.sprite(centerX, 298, PLAYER_SPEC.texture, 0).setScale(3.5).setDepth(2);
    hero.play('player-run');
    this.tweens.add({
      targets: hero,
      y: 282,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const startButton = this.add.rectangle(centerX, 393, 300, 48, 0x563224, 0.94)
      .setStrokeStyle(2, 0xe8bd76, 0.85)
      .setInteractive({ useHandCursor: true });
    startButton.on('pointerover', () => startButton.setFillStyle(0x75452e));
    startButton.on('pointerout', () => startButton.setFillStyle(0x563224));
    this.add.text(centerX, 393, 'BEGIN YOUR JOURNEY', {
      fontFamily: 'MedievalSharp, Georgia, serif', fontSize: '19px', color: '#fff0d2', letterSpacing: 2,
    }).setOrigin(0.5).setShadow(0, 2, '#170d0b', 5);

    this.add
      .text(
        centerX,
        444,
        'A/D move · SPACE jump · X/J sword · C/K gravity gun · M mute · ~ tuning',
        {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: '#dbe7ff',
        },
      )
      .setOrigin(0.5);

    this.footer = this.add
      .text(centerX, GAME.HEIGHT - 28, 'Decodify   ·   Press R twice to reset saved progress', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#c9d6e8',
      })
      .setOrigin(0.5);

    const onEnter = () => this.play();
    const onReset = () => this.resetProgress();

    this.input.keyboard?.on('keydown-ENTER', onEnter);
    this.input.keyboard?.on('keydown-SPACE', onEnter);
    this.input.once('pointerdown', onEnter);
    this.input.keyboard?.on('keydown-R', onReset);

    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-ENTER', onEnter);
      this.input.keyboard?.off('keydown-SPACE', onEnter);
      this.input.keyboard?.off('keydown-R', onReset);
    });
  }

  private play(): void {
    sound.unlock();
    this.scene.start(SCENES.INTRO);
  }

  private resetProgress(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.footer.setText('Press R again to erase saved progress').setColor('#ffb4b4');
      this.time.delayedCall(2500, () => {
        if (!this.scene.isActive()) return;
        this.resetArmed = false;
        this.footer
          .setText('Decodify   ·   Press R twice to reset saved progress')
          .setColor('#c9d6e8');
      });
      return;
    }

    save.reset();
    this.resetArmed = false;
    this.footer.setText('Progress erased.').setColor('#b7f0c8');
  }
}
