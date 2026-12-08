import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { reactionPools } from '@/ai/reactions';
import { getLevel } from '@/levels/worlds';
import { TOTAL_DIAMONDS, abilitiesForLevel } from '@/systems/EconomySystem';
import { gameState } from '@/systems/GameState';
import { sound } from '@/systems/SoundManager';
import { TouchControls } from '@/ui/TouchControls';

const TOP_DRAGON_BAD_COOLDOWN_MS = 6000;
const TOP_DRAGON_IDLE_MS = 20000;

/**
 * Heads-up display:
 * - Hearts (3), Wallet Coins, Diamonds (x/5), Ability badge, Mute state
 * - Boss Health Bar (visible only during boss fight)
 * - Top Dragon sitting in the HUD corner (never hit, never covers gameplay,
 *   taunts on bad events max once per 6s, grumbles on diamond pickup, idle taunt every 20s)
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private diamondsText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private muteText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;

  private bossBarBg!: Phaser.GameObjects.Rectangle;
  private bossBarFill!: Phaser.GameObjects.Rectangle;
  private bossBarLabel!: Phaser.GameObjects.Text;

  private dragonBubble!: Phaser.GameObjects.Text;
  private nextBadTauntAt = 0;
  private idleTimer?: Phaser.Time.TimerEvent;

  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);
    const abilities = abilitiesForLevel(this.levelId);
    this.nextBadTauntAt = 0;

    // Top bar
    this.add
      .rectangle(0, 0, GAME.WIDTH, 50, 0x0b1220, 0.56)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.rectangle(0, 49, GAME.WIDTH, 1, 0xe8bd76, 0.42).setScrollFactor(0).setDepth(DEPTH.hud - 1);
    this.add.rectangle(88, 25, 152, 34, 0x151d28, 0.86).setStrokeStyle(1, 0xffffff, 0.12).setScrollFactor(0).setDepth(DEPTH.hud - 1);
    this.add.rectangle(244, 25, 132, 34, 0x151d28, 0.86).setStrokeStyle(1, 0x64dfdf, 0.22).setScrollFactor(0).setDepth(DEPTH.hud - 1);
    this.add.rectangle(847, 25, 76, 34, 0x151d28, 0.86).setStrokeStyle(1, 0xef718d, 0.22).setScrollFactor(0).setDepth(DEPTH.hud - 1);

    // Coins
    this.add.image(26, 25, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);
    this.coinsText = this.add
      .text(44, 25, '', { fontFamily: GAME.FONT, fontSize: '17px', color: '#ffe9a8' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    // Diamonds out of 5
    this.add.image(108, 25, TEX.diamond).setScale(0.85).setScrollFactor(0).setDepth(DEPTH.hud);
    this.diamondsText = this.add
      .text(124, 25, '', { fontFamily: GAME.MONO, fontSize: '14px', color: '#7dd3fc' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    // Ability badge
    const abilityStr = abilities.gravityGun
      ? '[C/K] Gravity Gun'
      : abilities.sword
        ? '[X/J] Sword'
        : '[SPACE] Jump';
    this.add
      .text(182, 25, abilityStr, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#b7f0c8',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    // Level title center
    this.add
      .text(GAME.WIDTH / 2, 16, level?.name ?? '', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '17px',
        color: '#f3dfbf',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    // Top Dragon sitting in the HUD right-center corner (cannot be hit, never covers gameplay)
    this.add.image(GAME.WIDTH - 220, 25, TEX.topDragon).setScale(0.95).setDepth(DEPTH.hud);
    this.dragonBubble = this.add
      .text(GAME.WIDTH - 244, 54, '', {
        fontFamily: GAME.FONT,
        fontSize: '11px',
        color: '#fff1e6',
        backgroundColor: '#3b0d14dd',
        padding: { x: 8, y: 4 },
        wordWrap: { width: 220 },
      })
      .setOrigin(1, 0)
      .setDepth(DEPTH.hud + 1)
      .setAlpha(0);

    // Hearts
    this.livesText = this.add
      .text(GAME.WIDTH - 96, 25, '', { fontFamily: GAME.FONT, fontSize: '20px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    // Mute indicator
    this.muteText = this.add
      .text(GAME.WIDTH - 56, 25, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#dbe7ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => sound.toggleMute());

    // Pause button
    this.add
      .text(GAME.WIDTH - 22, 25, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    // Boss health bar (hidden unless boss fight active)
    this.bossBarBg = this.add
      .rectangle(GAME.WIDTH / 2, 66, 300, 18, 0x11151e, 0.94)
      .setStrokeStyle(1.5, 0xe8bd76, 0.65)
      .setDepth(DEPTH.hud)
      .setVisible(false);
    this.bossBarFill = this.add
      .rectangle(GAME.WIDTH / 2 - 148, 66, 296, 12, 0xef6a4c, 1)
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud + 1)
      .setVisible(false);
    this.bossBarLabel = this.add
      .text(GAME.WIDTH / 2, 54, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#ffe5bc',
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.hud + 1)
      .setVisible(false);

    // Toast hint at bottom
    this.toast = this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 68, '', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        color: '#ffffff',
        backgroundColor: '#0b1220cc',
        padding: { x: 14, y: 8 },
        align: 'center',
        wordWrap: { width: 640 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();
    this.refreshMute();

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('diamonds:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('mute:changed', () => this.refreshMute()),
      bus.on('boss:health', (payload) => this.updateBossBar(payload)),
      bus.on('topdragon:speak', ({ line, mood }) => this.showDragonBubble(line, mood)),
      bus.on('toast', ({ text }) => {
        if (text) this.showToast(text);
      }),
    );

    if (level?.hint) {
      this.time.delayedCall(350, () => this.showToast(level.hint ?? ''));
    }

    this.idleTimer = this.time.addEvent({
      delay: TOP_DRAGON_IDLE_MS,
      loop: true,
      callback: () => {
        this.showDragonBubble(reactionPools.nextTopDragonLine('idle'), 'idle');
      },
    });

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.idleTimer?.remove();
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.diamondsText.setText(`${gameState.diamonds}/${TOTAL_DIAMONDS}`);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
    this.livesText.setText(filled + empty);
  }

  private refreshMute(): void {
    this.muteText.setText(sound.isMuted() ? 'MUTE' : 'SFX');
    this.muteText.setColor(sound.isMuted() ? '#ffb4b4' : '#7ef2d0');
  }

  private updateBossBar(payload: {
    visible: boolean;
    name: string;
    units: number;
    maxUnits: number;
  }): void {
    this.bossBarBg.setVisible(payload.visible);
    this.bossBarFill.setVisible(payload.visible);
    this.bossBarLabel.setVisible(payload.visible);
    if (!payload.visible) return;

    const frac = Math.max(0, Math.min(1, payload.units / Math.max(1, payload.maxUnits)));
    this.bossBarFill.width = 296 * frac;
    this.bossBarLabel.setText(`${payload.name}  ${payload.units}/${payload.maxUnits}`);
  }

  private showDragonBubble(line: string, mood: 'taunt' | 'grumble' | 'idle'): void {
    const now = this.time.now;
    if (mood === 'taunt') {
      if (now < this.nextBadTauntAt) return;
      this.nextBadTauntAt = now + TOP_DRAGON_BAD_COOLDOWN_MS;
    }

    this.tweens.killTweensOf(this.dragonBubble);
    this.dragonBubble.setText(line).setAlpha(0);
    this.tweens.add({
      targets: this.dragonBubble,
      alpha: 1,
      duration: 160,
      onComplete: () => {
        this.time.delayedCall(3400, () => {
          if (!this.scene.isActive()) return;
          this.tweens.add({ targets: this.dragonBubble, alpha: 0, duration: 250 });
        });
      },
    });
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.time.delayedCall(4000, () => {
          if (!this.scene.isActive()) return;
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
