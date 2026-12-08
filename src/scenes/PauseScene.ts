import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { hintCoach } from '@/ai/hints';
import { reactionThrottle } from '@/ai/reactions';
import { input } from '@/systems/InputManager';
import { sound } from '@/systems/SoundManager';
import { Button } from '@/ui/Button';

/** Pause overlay. Shows AI live vs built-in status and sound mute status. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? '1-1';
    input.clearTransient();

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05080d, 0.74)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(GAME.WIDTH / 2, 114, 'PAUSED', {
        fontFamily: GAME.FONT,
        fontSize: '52px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const statusLabel = reactionThrottle.isAiLive()
      ? 'Reactions: AI live'
      : 'Reactions: built-in lines';

    this.add
      .text(GAME.WIDTH / 2, 166, statusLabel, {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: reactionThrottle.isAiLive() ? '#7ef2d0' : '#ffe9a8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(
        GAME.WIDTH / 2,
        188,
        hintCoach.isAiLive()
          ? 'Coach tips: AI live (press H in game)'
          : 'Coach tips: built-in (press H in game)',
        {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: hintCoach.isAiLive() ? '#7ef2d0' : '#ffe9a8',
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    new Button(this, GAME.WIDTH / 2, 224, 'Resume', {
      primary: true,
      onClick: () => this.resume(),
    });
    new Button(this, GAME.WIDTH / 2, 282, 'Restart level (clears checkpoint)', {
      onClick: () => this.restart(),
    });
    new Button(this, GAME.WIDTH / 2, 340, 'Quit to level select', {
      onClick: () => this.quit(),
    });

    const muteBtn = this.add
      .text(
        GAME.WIDTH / 2,
        396,
        sound.isMuted() ? 'Sound: MUTED (press M)' : 'Sound: ON (press M)',
        {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: '#dbe7ff',
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        const muted = sound.toggleMute();
        muteBtn.setText(muted ? 'Sound: MUTED (press M)' : 'Sound: ON (press M)');
      });

    this.add
      .text(GAME.WIDTH / 2, 444, 'ESC / P resume   ·   R restart   ·   Q quit   ·   M mute', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#c9d6e8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const onResume = () => this.resume();
    const onRestart = () => this.restart();
    const onQuit = () => this.quit();
    const onMute = () => {
      muteBtn.setText(sound.isMuted() ? 'Sound: MUTED (press M)' : 'Sound: ON (press M)');
    };

    this.input.keyboard?.on('keydown-ESC', onResume);
    this.input.keyboard?.on('keydown-P', onResume);
    this.input.keyboard?.on('keydown-R', onRestart);
    this.input.keyboard?.on('keydown-Q', onQuit);
    this.input.keyboard?.on('keydown-M', onMute);

    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-ESC', onResume);
      this.input.keyboard?.off('keydown-P', onResume);
      this.input.keyboard?.off('keydown-R', onRestart);
      this.input.keyboard?.off('keydown-Q', onQuit);
      this.input.keyboard?.off('keydown-M', onMute);
    });
  }

  private resume(): void {
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId, skipBriefing: true });
  }

  private quit(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}
