import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { registerAnimations } from '@/core/animations';
import { createBackground } from '@/core/background';
import { createGameTextures } from '@/core/textures';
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

    this.add
      .text(centerX, 146, 'DECODIFY', {
        fontFamily: GAME.FONT,
        fontSize: '72px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b2430',
        strokeThickness: 10,
      })
      .setOrigin(0.5)
      .setShadow(0, 6, '#00000066', 12);

    this.add
      .text(centerX, 210, 'Ashes of the Village · Journey Beyond the Stars', {
        fontFamily: GAME.FONT,
        fontSize: '19px',
        color: '#ffe8d6',
      })
      .setOrigin(0.5);

    const hero = this.add.sprite(centerX, 298, PLAYER_SPEC.texture, 0).setScale(3.2);
    hero.play('player-run');
    this.tweens.add({
      targets: hero,
      y: 282,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.add
      .text(centerX, 390, 'Press ENTER or tap to begin', {
        fontFamily: GAME.FONT,
        fontSize: '24px',
        color: '#ffd166',
      })
      .setOrigin(0.5)
      .setShadow(0, 3, '#00000066', 6);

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
