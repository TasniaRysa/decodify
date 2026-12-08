import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { getAuthoredPool, type CharacterVoice } from '@/ai/lines';
import { pickFallbackLine } from '@/ai/reactions';
import type { GameScene } from '@/scenes/GameScene';

export interface NpcOptions {
  name: string;
  lines: string[];
  texture?: string;
  voice?: CharacterVoice;
}

const REACTION_COOLDOWN_MS = 4000;

/**
 * Friendly NPC with speech bubbles, 4-second reaction cooldown for cheers/boos,
 * and `setLines` support for Living Reactions AI updates.
 */
export class Npc extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly npcName: string;
  readonly voice: CharacterVoice;
  private lines: string[];
  private cheerPool: string[];
  private booPool: string[];
  private lineIndex = 0;
  private cheerIndex = 0;
  private booIndex = 0;
  private nextTalkAt = 0;
  private nextReactAt = 0;
  private bubble?: Phaser.GameObjects.Text;
  private label: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number, options: NpcOptions) {
    super(scene, x, y, options.texture ?? TEX.npc);
    this.npcName = options.name;
    this.voice = options.voice ?? 'villager';
    this.lines =
      options.lines.length > 0 ? options.lines : getAuthoredPool(this.voice, 'cheer');
    this.cheerPool = getAuthoredPool(this.voice, 'cheer');
    this.booPool = getAuthoredPool(this.voice, 'boo');

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.npcs);
    this.body.setSize(26, 28);
    this.body.setOffset(3, 4);
    scene.groups.npcs.add(this);

    this.label = scene.add
      .text(x, y + 19, this.npcName, {
        fontFamily: GAME.FONT,
        fontSize: '11px',
        color: '#dbe7ff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.npcs);

    this.once('destroy', () => {
      this.label.destroy();
      this.bubble?.destroy();
    });
  }

  /**
   * Replace reaction lines (used by the optional AI Living Reactions layer).
   */
  setLines(lines: string[], mood?: 'cheer' | 'boo'): void {
    if (lines.length === 0) return;
    if (mood === 'cheer') {
      this.cheerPool = [...lines];
      this.cheerIndex = 0;
    } else if (mood === 'boo') {
      this.booPool = [...lines];
      this.booIndex = 0;
    } else {
      this.lines = [...lines];
      this.cheerPool = [...lines];
      this.lineIndex = 0;
      this.cheerIndex = 0;
    }
  }

  /** Show the next walk-by dialogue line. */
  talk(time: number): void {
    if (time < this.nextTalkAt) return;
    this.nextTalkAt = time + 1600;

    const line = this.lines[this.lineIndex % this.lines.length] ?? '...';
    this.lineIndex += 1;
    this.showBubble(line, '#f4f8ff');
  }

  /** Cheer or boo on gameplay events (4 second cooldown per NPC). */
  react(mood: 'cheer' | 'boo', time: number, force = false): boolean {
    if (!this.active || !this.scene) return false;
    if (!force && time < this.nextReactAt) return false;
    this.nextReactAt = time + REACTION_COOLDOWN_MS;

    const pool = mood === 'cheer' ? this.cheerPool : this.booPool;
    const idx = mood === 'cheer' ? this.cheerIndex++ : this.booIndex++;
    const line = pickFallbackLine(pool, this.voice, mood, idx);
    this.showBubble(line, mood === 'cheer' ? '#d8f3dc' : '#ffe5ec');
    return true;
  }

  private showBubble(line: string, bg: string): void {
    if (!this.scene) return;
    this.bubble?.destroy();

    const bubble = this.scene.add
      .text(this.x, this.y - 24, line, {
        fontFamily: GAME.FONT,
        fontSize: '12px',
        color: '#0d1117',
        backgroundColor: bg,
        padding: { x: 8, y: 6 },
        align: 'center',
        wordWrap: { width: 190 },
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.npcs + 2)
      .setAlpha(0);

    this.bubble = bubble;

    this.scene.tweens.add({
      targets: bubble,
      alpha: 1,
      y: bubble.y - 6,
      duration: 140,
      ease: 'Back.easeOut',
    });

    this.scene.time.delayedCall(3400, () => {
      if (this.bubble !== bubble || !this.scene) return;
      this.scene.tweens.add({
        targets: bubble,
        alpha: 0,
        duration: 200,
        onComplete: () => {
          if (this.bubble === bubble) this.bubble = undefined;
          bubble.destroy();
        },
      });
    });
  }
}
