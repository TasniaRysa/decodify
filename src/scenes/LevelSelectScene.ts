import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { TEX } from '@/core/textures';
import { WORLDS, type World } from '@/levels/worlds';
import { TOTAL_DIAMONDS } from '@/systems/EconomySystem';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { sound } from '@/systems/SoundManager';
import type { LevelDef } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
}

/**
 * Level select: fits World 1 (3 cards) and World 2 (2 cards) cleanly on screen.
 * Preserves the U judge shortcut calling `save.unlockAll(...)`.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    this.cards = [];
    this.selected = 0;

    const theme = resolveTheme('dusk');
    createBackground(this, theme, GAME.WIDTH);

    this.add.rectangle(GAME.WIDTH / 2, 62, 800, 88, 0x0c111a, 0.66).setStrokeStyle(1, 0xe8bd76, 0.32);

    this.add
      .text(GAME.WIDTH / 2, 42, 'Choose a Level', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '36px',
        fontStyle: 'bold',
        stroke: '#1b2430',
        color: '#f3dfbf',
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    this.add
      .text(
        GAME.WIDTH / 2,
        76,
        `Coins: ${save.walletCoins()}   ·   Diamonds: ${save.diamondCount()}/${TOTAL_DIAMONDS}   ·   Beat a stage to unlock the next`,
        {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: '#ffe9a8',
        },
      )
      .setOrigin(0.5);

    WORLDS.forEach((world, worldIndex) => {
      const labelY = 110 + worldIndex * 182;
      const rowY = labelY + 84;

      this.add
        .text(GAME.WIDTH / 2, labelY, world.name, {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '17px',
          color: worldIndex === 0 ? '#ffbf83' : '#7ce1e2',
        })
        .setOrigin(0.5);

      const accent = worldIndex === 0 ? 0xd9784b : 0x64dfdf;
      const divider = this.add.graphics();
      divider.lineStyle(1, accent, 0.45);
      divider.lineBetween(112, labelY + 2, 302, labelY + 2);
      divider.lineBetween(658, labelY + 2, 848, labelY + 2);

      world.levels.forEach((level, localIndex) => {
        this.createCard(world, level, localIndex, rowY);
      });
    });

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 28,
        '← → ↑ ↓ select   ENTER play   1-5 quick play   U unlock all   M mute   ESC title',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#dbe7ff' },
      )
      .setOrigin(0.5);

    this.select(0);

    const onLeft = () => this.move(-1);
    const onRight = () => this.move(1);
    const onUp = () => this.move(-3);
    const onDown = () => this.move(3);
    const onStart = () => this.startSelected();
    const onUnlock = () => {
      save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
      this.scene.restart();
    };
    const onEsc = () => this.scene.start(SCENES.TITLE);
    const onDigit = (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
    };

    this.input.keyboard?.on('keydown-LEFT', onLeft);
    this.input.keyboard?.on('keydown-RIGHT', onRight);
    this.input.keyboard?.on('keydown-UP', onUp);
    this.input.keyboard?.on('keydown-DOWN', onDown);
    this.input.keyboard?.on('keydown-ENTER', onStart);
    this.input.keyboard?.on('keydown-SPACE', onStart);
    this.input.keyboard?.on('keydown-U', onUnlock);
    this.input.keyboard?.on('keydown-ESC', onEsc);
    this.input.keyboard?.on('keydown', onDigit);

    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-LEFT', onLeft);
      this.input.keyboard?.off('keydown-RIGHT', onRight);
      this.input.keyboard?.off('keydown-UP', onUp);
      this.input.keyboard?.off('keydown-DOWN', onDown);
      this.input.keyboard?.off('keydown-ENTER', onStart);
      this.input.keyboard?.off('keydown-SPACE', onStart);
      this.input.keyboard?.off('keydown-U', onUnlock);
      this.input.keyboard?.off('keydown-ESC', onEsc);
      this.input.keyboard?.off('keydown', onDigit);
    });
  }

  private createCard(world: World, level: LevelDef, localIndex: number, y: number): void {
    const unlocked = save.isUnlocked(level.id);
    const width = 236;
    const height = 132;
    const gap = 28;
    const total = world.levels.length * width + (world.levels.length - 1) * gap;
    const x = GAME.WIDTH / 2 - total / 2 + width / 2 + localIndex * (width + gap);

    const frame = this.add.rectangle(0, 0, width, height, world.id === 2 ? 0x111d29 : 0x251a1c, 0.96).setOrigin(0.5);
    frame.setStrokeStyle(2, world.id === 2 ? 0x64dfdf : 0xd9784b, 0.42);
    const innerFrame = this.add.rectangle(0, 0, width - 8, height - 8, 0x000000, 0).setOrigin(0.5).setStrokeStyle(1, 0xffffff, 0.12);

    const hasDiamond = save.hasDiamond(level.id);
    const number = this.add
      .text(0, -height / 2 + 8, `${level.id}${hasDiamond ? '   ♦' : ''}`, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: hasDiamond ? '#7dd3fc' : '#9fb4cc',
      })
      .setOrigin(0.5, 0);

    const artKey = this.levelArt(level.id);
    const preview = this.add.sprite(0, -29, artKey, 0)
      .setScale(level.id === '1-3' || level.id === '2-2' ? 0.55 : 1.1)
      .setAlpha(unlocked ? 0.96 : 0.4);
    if (!unlocked) preview.setTint(0x8793a2);

    const name = this.add
      .text(0, 2, level.name, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: unlocked ? '#ffffff' : '#7d8ea6',
        align: 'center',
        wordWrap: { width: width - 24 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const stats = this.add
      .text(0, 24, best ? `best ${best.coins} coins · ${best.score} pts` : 'not played yet', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#b9c9dd',
        align: 'center',
      })
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 11, unlocked ? 'ENTER' : 'LOCKED', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: unlocked ? '#7ef2d0' : '#c98a8a',
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [frame, innerFrame, number, preview, name, stats, badge]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, locked: !unlocked });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = ((index % this.cards.length) + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      const accent = card.level.world === 2 ? 0x64dfdf : 0xd9784b;
      card.frame.setStrokeStyle(active ? 3 : 2, active ? 0xffd166 : accent, active ? 0.98 : 0.48);
      card.frame.setFillStyle(active ? 0x243343 : card.level.world === 2 ? 0x111d29 : 0x251a1c, 0.97);
    });
  }

  private move(delta: number): void {
    this.select(this.selected + delta);
  }

  private levelArt(levelId: string): string {
    switch (levelId) {
      case '1-1': return TEX.hero;
      case '1-2': return TEX.redDragon;
      case '1-3': return TEX.dragonBoss;
      case '2-1': return TEX.voidDrone;
      case '2-2': return TEX.volcanoMan;
      default: return TEX.hero;
    }
  }

  private startSelected(): void {
    sound.unlock();
    const card = this.cards[this.selected];
    if (!card) return;

    if (card.locked) {
      this.cameras.main.shake(120, 0.004);
      return;
    }

    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}
