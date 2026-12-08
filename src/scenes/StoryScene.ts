import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { TEX } from '@/core/textures';
import { sound } from '@/systems/SoundManager';
import { Button } from '@/ui/Button';

const STORY = {
  mission: {
    title: 'YOUR MISSION',
    text: 'The dragons burned your village and took your family. Fight your way through, defeat the dragons, and find a way to bring your family home.',
  },
  dragons: {
    title: 'THE SKIES ARE SAFE',
    text: 'Every dragon has been defeated. They can never attack the world again. But your family is still gone...',
  },
  timeline: {
    title: 'ONE LAST CHANCE',
    text: 'Complete World 2 with all 5 diamonds, and you can change the timeline and bring your family back.',
  },
  reunion: {
    title: 'HOME AGAIN',
    text: 'The timeline has changed. The fire never took them. At last, you are back with your family.',
  },
} as const;

export interface StoryData {
  beat: keyof typeof STORY;
  /** Scene to start after Continue, and the data to hand it. */
  next: string;
  nextData?: object;
}

const GROUND_Y = 340;

/** A short story textbox with a Continue button, shown between existing scenes. */
export class StoryScene extends Phaser.Scene {
  private done = false;

  constructor() {
    super(SCENES.STORY);
  }

  create({ beat, next, nextData }: StoryData): void {
    this.done = false;
    const cx = GAME.WIDTH / 2;

    if (beat === 'dragons' || beat === 'reunion') {
      createBackground(this, resolveTheme('meadow'), GAME.WIDTH);
      this.add.rectangle(0, GROUND_Y, GAME.WIDTH, GAME.HEIGHT - GROUND_Y, 0x4fae56).setOrigin(0);
      if (beat === 'dragons') this.showFallenDragons();
      else this.showReunion();
    } else {
      this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x10172a).setOrigin(0);
      this.add.sprite(cx, 220, TEX.hero, 0).setScale(5).setDepth(DEPTH.player);
    }

    this.add
      .rectangle(cx, 440, 820, 172, 0x111a2b, 0.96)
      .setStrokeStyle(3, 0xffd166, 0.9)
      .setDepth(DEPTH.overlay);

    const line = (y: number, value: string, size: string, color: string) =>
      this.add
        .text(cx, y, value, {
          fontFamily: GAME.FONT,
          fontSize: size,
          color,
          align: 'center',
          wordWrap: { width: 760 },
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay + 1);

    line(378, STORY[beat].title, '22px', '#ffd166');
    line(425, STORY[beat].text, '18px', '#eaf3ff');

    new Button(this, cx, 490, 'Continue', {
      primary: true,
      onClick: () => this.proceed(next, nextData),
    }).setDepth(DEPTH.overlay + 1);

    // Ignore a held or just-pressed Enter so the box is not skipped by accident.
    const openedAt = this.time.now;
    const onEnter = (event: KeyboardEvent) => {
      if (!event.repeat && this.time.now - openedAt >= 400) this.proceed(next, nextData);
    };
    this.input.keyboard?.on('keydown-ENTER', onEnter);
    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-ENTER', onEnter);
      sound.stopMusic();
    });
  }

  private showFallenDragons(): void {
    const dragon = (x: number, texture: string, scale: number) =>
      this.add
        .image(x, GROUND_Y, texture, 0)
        .setOrigin(0.5, 0)
        .setScale(scale)
        .setFlipY(true)
        .setTint(0x8a8a99);
    dragon(250, TEX.redDragon, 2).setY(GROUND_Y - 60);
    dragon(480, TEX.dragonBoss, 1.8).setY(GROUND_Y - 105);
    dragon(720, TEX.purpleDragon, 2).setY(GROUND_Y - 60);
    this.add.sprite(860, GROUND_Y, TEX.hero, 0).setOrigin(0.5, 1).setScale(2.5).setFlipX(true);
  }

  /** The burnt timeline fades away to reveal the family waiting. */
  private showReunion(): void {
    const family: Array<[number, string, number]> = [
      [520, TEX.npc, 3],
      [600, TEX.npcVillager, 3],
      [670, TEX.npcVillager, 2.2],
    ];
    for (const [x, texture, scale] of family) {
      this.add.image(x, GROUND_Y, texture).setOrigin(0.5, 1).setScale(scale).setFlipX(true);
    }

    const hero = this.add.sprite(220, GROUND_Y, TEX.hero, 0).setOrigin(0.5, 1).setScale(3);
    hero.setDepth(DEPTH.player);

    const oldTimeline = this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x2a0f14)
      .setOrigin(0)
      .setDepth(DEPTH.effects - 15);
    this.tweens.add({
      targets: oldTimeline,
      alpha: 0,
      delay: 500,
      duration: 1500,
      onStart: () => this.cameras.main.flash(600, 255, 255, 255),
    });

    hero.play('player-run');
    this.tweens.add({
      targets: hero,
      x: 450,
      delay: 2000,
      duration: 1600,
      onComplete: () => hero.play('player-idle'),
    });

    sound.playHappyEndingMelody();
  }

  private proceed(next: string, nextData?: object): void {
    if (this.done) return;
    this.done = true;
    this.scene.start(next, nextData);
  }
}
