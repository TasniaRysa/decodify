import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { TOTAL_DIAMONDS, endingForDiamonds, missingDiamondLevels } from '@/systems/EconomySystem';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { RunResult } from '@/types';

function formatTime(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = (totalSec % 60).toFixed(1).padStart(4, '0');
  return `${mins}:${secs}`;
}

/**
 * End-of-level / completion screen:
 * - Shows run time, death count, diamonds out of 5, and coins.
 * - Earns a "Perfect Restore" badge when 5 / 5 diamonds are collected.
 * - Routes Level 1-3 completion into RocketShopScene.
 */
export class ResultScene extends Phaser.Scene {
  result!: RunResult;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const diamonds = data.diamonds ?? save.diamondCount();
    const deaths = data.deaths ?? gameState.deaths;
    const timeMs = data.timeMs ?? gameState.runTimeMs;
    const perfectRestore = diamonds >= TOTAL_DIAMONDS;
    const finalLevel = data.levelId === '2-2';
    const questIncomplete = finalLevel && endingForDiamonds(diamonds) === 'incomplete';
    const missing = missingDiamondLevels(save.collectedDiamondLevels());

    if (data.levelId === '2-2') {
      save.recordBestRun({ timeMs, deaths, diamonds });
    }

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x10251c, 0.94)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    this.add
      .text(
        GAME.WIDTH / 2,
        88,
        questIncomplete
          ? 'ALL LEVELS CLEARED'
          : finalLevel
            ? 'VICTORY — VILLAGE RESTORED'
            : 'LEVEL COMPLETE',
        {
          fontFamily: GAME.FONT,
          fontSize: '44px',
          fontStyle: 'bold',
          color: questIncomplete ? '#ffb4a8' : '#b7f0c8',
          stroke: '#0b1220',
          strokeThickness: 8,
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 138, level?.name ?? data.levelId, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: '#eaf3ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    if (perfectRestore) {
      this.add
        .text(GAME.WIDTH / 2, 174, '★ PERFECT RESTORE BADGE (5/5 DIAMONDS) ★', {
          fontFamily: GAME.MONO,
          fontSize: '15px',
          color: '#ffd166',
          backgroundColor: '#1f2d40',
          padding: { x: 12, y: 5 },
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (questIncomplete) {
      this.add
        .text(
          GAME.WIDTH / 2,
          174,
          `QUEST INCOMPLETE: ${diamonds}/${TOTAL_DIAMONDS} diamonds. Missing: ${missing.join(', ')}`,
          {
            fontFamily: GAME.MONO,
            fontSize: '15px',
            color: '#ffd166',
            backgroundColor: '#2a1215',
            padding: { x: 12, y: 5 },
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    } else if (!finalLevel && !save.hasDiamond(data.levelId)) {
      this.add
        .text(GAME.WIDTH / 2, 174, 'Diamond missed here. You need all 5 to restore the village.', {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: '#ffd166',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    const lines = [
      `Run time          ${formatTime(timeMs)}`,
      `Deaths            ${deaths}`,
      `Diamonds          ${diamonds} / ${TOTAL_DIAMONDS}`,
      `Wallet coins      ${save.walletCoins()}`,
      `Score             ${data.score}`,
    ];

    this.add
      .text(GAME.WIDTH / 2, 206, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '17px',
        color: '#dbe7ff',
        align: 'left',
        lineSpacing: 8,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    const isShopStep = data.levelId === '1-3';

    if (isShopStep) {
      new Button(this, GAME.WIDTH / 2, 392, 'Visit Rocket Shop (30 coins)', {
        primary: true,
        onClick: () => this.openRocketShop(),
      });
      new Button(this, GAME.WIDTH / 2, 450, 'Retry Dragon Boss', {
        onClick: () => this.retry(),
      });
    } else if (next) {
      new Button(this, GAME.WIDTH / 2, 392, `Next: ${next.name}`, {
        primary: true,
        onClick: () => this.startNext(next.id),
      });
      new Button(this, GAME.WIDTH / 2, 450, 'Retry this level', {
        onClick: () => this.retry(),
      });
    } else {
      new Button(this, GAME.WIDTH / 2, 392, 'Back to Level Select', {
        primary: true,
        onClick: () => this.toSelect(),
      });
      new Button(this, GAME.WIDTH / 2, 450, 'Replay this level', {
        onClick: () => this.retry(),
      });
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 24,
        isShopStep
          ? 'ENTER  rocket shop      R  retry      ESC  level select'
          : next
            ? 'ENTER  next      R  retry      ESC  level select'
            : 'ENTER / ESC  level select      R  retry',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#c9d6e8' },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const onEnter = () => {
      if (isShopStep) this.openRocketShop();
      else if (next) this.startNext(next.id);
      else this.toSelect();
    };
    const onEsc = () => this.toSelect();
    const onRetry = () => this.retry();

    this.input.keyboard?.on('keydown-ENTER', onEnter);
    this.input.keyboard?.on('keydown-ESC', onEsc);
    this.input.keyboard?.on('keydown-R', onRetry);

    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-ENTER', onEnter);
      this.input.keyboard?.off('keydown-ESC', onEsc);
      this.input.keyboard?.off('keydown-R', onRetry);
    });
  }

  private openRocketShop(): void {
    this.scene.start(SCENES.ROCKET_SHOP);
  }

  private startNext(levelId: string): void {
    gameState.startLevel(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    gameState.startLevel(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
