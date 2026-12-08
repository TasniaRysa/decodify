import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { sound } from '@/systems/SoundManager';

const INTRO_DURATION_MS = 16000;
const STORY_CAPTIONS = [
  { atMs: 0, text: 'Once, our quiet village shone with laughter and warm hearthlight...' },
  { atMs: 3900, text: 'Then dragons filled the sky, raining fire until our homes turned to ash.' },
  { atMs: 8400, text: 'Her family was lost in the ruins. Through falling tears, the girl vowed to restore them all.' },
];

/** A restrained, hand-built illustrated prologue. All gameplay scenes remain untouched. */
export class IntroScene extends Phaser.Scene {
  private skipped = false;
  private captionText!: Phaser.GameObjects.Text;
  private autoTimer?: Phaser.Time.TimerEvent;
  private emberTimer?: Phaser.Time.TimerEvent;
  private tearTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super(SCENES.INTRO);
  }

  create(): void {
    this.skipped = false;
    sound.unlock();
    this.buildKingdom();
    this.buildGirl(486, 423);
    this.addVillagers();
    this.buildAtmosphere();
    this.buildCinematicFrame();
    this.runShots();

    this.captionText = this.add.text(GAME.WIDTH / 2, GAME.HEIGHT - 51, STORY_CAPTIONS[0].text, {
      fontFamily: 'Georgia, serif', fontSize: '17px', color: '#f2e9dc', align: 'center',
      wordWrap: { width: 820 }, stroke: '#130f10', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(DEPTH.overlay + 2);

    for (const beat of STORY_CAPTIONS.slice(1)) {
      this.time.delayedCall(beat.atMs, () => {
        if (!this.skipped && this.scene.isActive()) {
          this.captionText.setAlpha(0).setText(beat.text);
          this.tweens.add({ targets: this.captionText, alpha: 1, duration: 850 });
        }
      });
    }

    sound.playSadIntroMelody();
    sound.narrateStory(STORY_CAPTIONS.map((c) => c.text));
    const onSkip = () => this.finish();
    this.input.keyboard?.on('keydown-ENTER', onSkip);
    this.input.keyboard?.on('keydown-SPACE', onSkip);
    this.input.on('pointerdown', onSkip);
    this.autoTimer = this.time.delayedCall(INTRO_DURATION_MS, () => this.finish());
    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-ENTER', onSkip);
      this.input.keyboard?.off('keydown-SPACE', onSkip);
      this.input.off('pointerdown', onSkip);
      this.autoTimer?.remove();
      this.emberTimer?.remove();
      this.tearTimer?.remove();
      sound.stopMusic();
      sound.stopNarration();
    });
  }

  private buildKingdom(): void {
    const g = this.add.graphics().setDepth(DEPTH.background);
    // Night sky and distant ridgelines.
    g.fillGradientStyle(0x090e19, 0x090e19, 0x332027, 0x332027, 1);
    g.fillRect(0, 0, GAME.WIDTH, GAME.HEIGHT);
    g.fillStyle(0xc47743, 0.13); g.fillEllipse(520, 346, 780, 260);
    g.fillStyle(0x111821, 1);
    g.fillPoints([{ x: 0, y: 343 }, { x: 105, y: 263 }, { x: 210, y: 329 }, { x: 325, y: 245 }, { x: 440, y: 340 }, { x: 600, y: 250 }, { x: 760, y: 330 }, { x: 880, y: 267 }, { x: 960, y: 321 }, { x: 960, y: 460 }, { x: 0, y: 460 }], true);
    // Dense village silhouette, with a few ember-lit windows.
    const houses = [
      [8, 320, 136, 120], [142, 300, 110, 140], [256, 328, 140, 112],
      [398, 282, 128, 158], [533, 316, 118, 124], [655, 292, 137, 148], [797, 324, 160, 116],
    ];
    for (const [x, y, w, h] of houses) this.house(g, x, y, w, h);
    // Bell tower and broken battlements on the old keep.
    g.fillStyle(0x17181c, 1); g.fillRect(727, 189, 42, 132);
    g.fillPoints([{ x: 720, y: 191 }, { x: 748, y: 151 }, { x: 777, y: 191 }], true);
    g.fillStyle(0xeda968, 0.7); g.fillRect(741, 209, 14, 24);
    // Painted, wing-flapping dragons circle above the village throughout the shot.
    this.spawnDragon(170, 158, 1.05, 5000, 670);
    this.spawnDragon(690, 111, 0.73, 6100, 250);
    this.spawnDragon(900, 222, 0.52, 4600, 1250);
    // Falling roofline and collapsed beams establish foreground depth.
    g.fillStyle(0x100d0f, 1); g.fillPoints([{ x: 0, y: 440 }, { x: 142, y: 394 }, { x: 235, y: 444 }, { x: 331, y: 408 }, { x: 475, y: 454 }, { x: 607, y: 416 }, { x: 766, y: 450 }, { x: 960, y: 400 }, { x: 960, y: 540 }, { x: 0, y: 540 }], true);
    g.lineStyle(8, 0x211515, 1); g.lineBetween(65, 473, 206, 434); g.lineBetween(214, 470, 305, 435); g.lineBetween(688, 465, 810, 429);
    // Firelight pools softly along the street.
    g.fillStyle(0x9f4e29, 0.19); g.fillEllipse(500, 492, 660, 122);
    g.fillStyle(0x301b1b, 0.9); g.fillRect(0, 486, 960, 54);
    this.drawFlames(85, 390, 0.8); this.drawFlames(315, 401, 0.56);
    this.drawFlames(688, 381, 1.04); this.drawFlames(842, 415, 0.7);
    // The cottage immediately behind her catches and holds the eye as the camera closes in.
    this.drawFlames(426, 249, 0.72); this.drawFlames(480, 229, 1.0); this.drawFlames(527, 251, 0.78);
  }

  private house(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number): void {
    g.fillStyle(0x191519, 1); g.fillRect(x, y, w, h);
    g.fillStyle(0x100e13, 1);
    g.fillPoints([{ x: x - 10, y }, { x: x + w * 0.48, y: y - h * 0.37 }, { x: x + w + 10, y }, { x: x + w, y: y + 12 }, { x, y: y + 12 }], true);
    g.fillStyle(0xb9643b, 0.53);
    for (const wx of [x + w * 0.22, x + w * 0.69]) {
      g.fillRect(wx, y + h * 0.43, 9, 17);
      g.fillStyle(0xffbd79, 0.5); g.fillRect(wx + 3, y + h * 0.46, 3, 11); g.fillStyle(0xb9643b, 0.53);
    }
  }

  private spawnDragon(startX: number, y: number, scale: number, duration: number, delay: number): void {
    const dragon = this.add.container(startX, y).setDepth(DEPTH.hills + 2).setScale(scale);
    const wings = this.add.graphics();
    wings.fillStyle(0x17141a, 0.98);
    wings.fillPoints([{ x: -7, y: 0 }, { x: -20, y: -19 }, { x: -45, y: -39 }, { x: -38, y: -12 }, { x: -58, y: 3 }, { x: -27, y: 8 }, { x: -10, y: 18 }], true);
    wings.fillPoints([{ x: 7, y: 0 }, { x: 20, y: -19 }, { x: 45, y: -39 }, { x: 38, y: -12 }, { x: 58, y: 3 }, { x: 27, y: 8 }, { x: 10, y: 18 }], true);
    const body = this.add.graphics();
    body.fillStyle(0x21181d, 1);
    body.fillEllipse(0, 8, 39, 17);
    body.fillPoints([{ x: 13, y: 7 }, { x: 24, y: -1 }, { x: 42, y: -5 }, { x: 35, y: 2 }, { x: 25, y: 5 }], true);
    body.fillCircle(24, -3, 2.7);
    body.fillStyle(0xffad69, 0.94); body.fillCircle(26, -4, 1.25);
    body.fillStyle(0x21181d, 1);
    body.fillPoints([{ x: -16, y: 9 }, { x: -28, y: 13 }, { x: -43, y: 9 }, { x: -28, y: 17 }, { x: -12, y: 13 }], true);
    body.fillPoints([{ x: -7, y: 12 }, { x: -12, y: 27 }, { x: -2, y: 18 }], true);
    body.fillPoints([{ x: 8, y: 12 }, { x: 12, y: 25 }, { x: 17, y: 12 }], true);
    dragon.add([wings, body]);
    this.tweens.add({ targets: dragon, x: startX > 480 ? -90 : 1040, duration, delay, repeat: -1, yoyo: true, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: wings, scaleY: 0.58, duration: 310, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: dragon, y: y + 7, duration: 720, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: delay + 120 });
  }

  private addVillagers(): void {
    // Small, non-graphic figures give the village life and danger without gore.
    for (const [x, y, endX, duration, delay] of [
      [185, 455, 70, 3900, 150], [325, 466, 210, 4400, 1200],
      [685, 454, 845, 4100, 600], [834, 468, 920, 3600, 1900],
    ]) {
      const person = this.add.graphics().setDepth(DEPTH.npcs);
      person.fillStyle(0x100f13, 0.96); person.fillEllipse(x, y, 18, 5);
      person.fillStyle(0x211b20, 1); person.fillCircle(x, y - 22, 5);
      person.fillPoints([{ x: x - 5, y: y - 19 }, { x: x + 5, y: y - 19 }, { x: x + 8, y: y - 5 }, { x: x - 8, y: y - 5 }], true);
      person.lineStyle(3, 0x211b20, 1); person.lineBetween(x - 3, y - 8, x - 8, y - 1); person.lineBetween(x + 3, y - 8, x + 8, y - 2);
      person.lineStyle(2, 0x211b20, 1); person.lineBetween(x - 4, y - 16, x - 10, y - 13); person.lineBetween(x + 4, y - 16, x + 9, y - 20);
      this.tweens.add({ targets: person, x: endX - x, duration, delay, repeat: -1, yoyo: true, ease: 'Sine.easeInOut' });
    }
  }

  private drawFlames(x: number, y: number, scale: number): void {
    const fire = this.add.graphics().setDepth(DEPTH.hills + 2);
    fire.fillStyle(0x9d3827, 0.7); fire.fillEllipse(x, y + 13, 68 * scale, 19 * scale);
    fire.fillStyle(0xd8733e, 0.9);
    fire.fillPoints([{ x: x - 15 * scale, y: y + 15 * scale }, { x: x - 11 * scale, y: y - 13 * scale }, { x: x, y: y - 31 * scale }, { x: x + 2 * scale, y: y - 4 * scale }, { x: x + 14 * scale, y: y - 20 * scale }, { x: x + 17 * scale, y: y + 15 * scale }], true);
    fire.fillStyle(0xf5b273, 0.78); fire.fillPoints([{ x: x - 6 * scale, y: y + 12 * scale }, { x: x, y: y - 9 * scale }, { x: x + 8 * scale, y: y + 12 * scale }], true);
    this.tweens.add({ targets: fire, alpha: 0.56, duration: 460 + Math.random() * 300, yoyo: true, repeat: -1 });
  }

  private buildGirl(x: number, y: number): void {
    // A single designed silhouette and face, kept still against the moving light.
    const g = this.add.graphics().setDepth(DEPTH.player + 2);
    g.fillStyle(0x0b0a10, 0.42); g.fillEllipse(x + 3, y + 6, 82, 15);
    // Hair mass behind the shoulders.
    g.fillStyle(0x24151b, 1); g.fillEllipse(x, y - 66, 43, 57); g.fillRect(x - 23, y - 72, 46, 77);
    g.fillPoints([{ x: x - 17, y: y - 70 }, { x: x - 33, y: y - 56 }, { x: x - 27, y: y - 9 }, { x: x - 18, y: y - 2 }], true);
    g.fillPoints([{ x: x + 17, y: y - 70 }, { x: x + 31, y: y - 57 }, { x: x + 26, y: y - 6 }, { x: x + 15, y: y - 2 }], true);
    // Dress, with folded hem and a light-catching seam.
    g.fillStyle(0x7d354c, 1); g.fillPoints([{ x: x - 13, y: y - 29 }, { x: x + 13, y: y - 29 }, { x: x + 33, y: y + 1 }, { x: x - 31, y: y + 1 }], true);
    g.fillStyle(0xb65c70, 0.92); g.fillPoints([{ x: x - 10, y: y - 27 }, { x: x + 8, y: y - 27 }, { x: x + 23, y: y - 1 }, { x: x - 21, y: y - 1 }], true);
    g.lineStyle(1, 0xd68b92, 0.56); g.lineBetween(x - 7, y - 25, x - 2, y - 2);
    // Neck and face, shaded toward the fire on frame-right.
    g.fillStyle(0x9c6457, 1); g.fillRect(x - 5, y - 39, 10, 14);
    g.fillStyle(0xb9826d, 1); g.fillEllipse(x + 1, y - 59, 26, 32);
    g.fillStyle(0xd7a083, 0.52); g.fillEllipse(x + 7, y - 59, 9, 25);
    // Hairline, lowered gaze, and a fine tear highlight.
    g.fillStyle(0x24151b, 1); g.fillEllipse(x - 2, y - 71, 29, 17);
    g.fillPoints([{ x: x - 14, y: y - 65 }, { x: x - 12, y: y - 79 }, { x: x + 1, y: y - 75 }, { x: x + 9, y: y - 64 }, { x: x - 2, y: y - 68 }], true);
    g.lineStyle(1.4, 0x32242a, 0.9); g.lineBetween(x - 7, y - 57, x - 2, y - 56); g.lineBetween(x + 3, y - 57, x + 7, y - 58);
    g.fillStyle(0xedd9ca, 0.78); g.fillEllipse(x - 8, y - 55, 2.6, 4.5);
    g.lineStyle(1, 0x80514d, 0.8); g.lineBetween(x - 2, y - 48, x + 3, y - 48);
    g.fillStyle(0x26151c, 1); g.fillEllipse(x, y - 44, 30, 9);
    // Shoulders and loose strands catch the cool night rim light.
    g.lineStyle(1, 0x5f3b43, 0.7); g.lineBetween(x - 19, y - 54, x - 22, y - 15); g.lineBetween(x + 19, y - 53, x + 23, y - 15);
    this.tweens.add({ targets: g, x: 1.5, duration: 2100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // A single tear gathers, then traces her cheek during the close-up.
    this.tearTimer = this.time.delayedCall(8250, () => {
      const tear = this.add.ellipse(x - 8, y - 54, 2.4, 3.4, 0xb8d8dc, 0).setDepth(DEPTH.player + 4);
      this.tweens.add({ targets: tear, alpha: 0.88, scaleX: 1.35, scaleY: 1.35, duration: 750, yoyo: true, hold: 650, onComplete: () => {
        if (!tear.active) return;
        this.tweens.add({ targets: tear, x: x - 6, y: y - 38, alpha: 0.35, duration: 1150, ease: 'Sine.easeIn', onComplete: () => tear.destroy() });
      }});
    });
  }

  private buildAtmosphere(): void {
    const haze = this.add.graphics().setDepth(DEPTH.effects);
    haze.fillStyle(0x9b5140, 0.09); haze.fillEllipse(470, 386, 770, 155);
    haze.fillStyle(0x151922, 0.23); haze.fillEllipse(800, 335, 480, 130);
    this.emberTimer = this.time.addEvent({ delay: 115, loop: true, callback: () => {
      if (this.skipped) return;
      const x = 25 + Math.random() * 910;
      const ember = this.add.circle(x, 447 + Math.random() * 55, 0.8 + Math.random() * 1.5, 0xe8a06c, 0.82).setDepth(DEPTH.effects + 1);
      this.tweens.add({ targets: ember, x: x + (Math.random() - 0.5) * 72, y: 155 + Math.random() * 190, alpha: 0, duration: 2600 + Math.random() * 1800, onComplete: () => ember.destroy() });
    }});
  }

  private buildCinematicFrame(): void {
    this.add.rectangle(0, 0, GAME.WIDTH, 44, 0x05070a, 0.91).setOrigin(0).setDepth(DEPTH.overlay);
    this.add.rectangle(0, GAME.HEIGHT - 86, GAME.WIDTH, 86, 0x05070a, 0.94).setOrigin(0).setDepth(DEPTH.overlay);
    this.add.text(28, 22, 'DECODIFY  /  PROLOGUE', { fontFamily: 'Georgia, serif', fontSize: '11px', color: '#c8b6a6', letterSpacing: 2 }).setOrigin(0, 0.5).setDepth(DEPTH.overlay + 1);
    const skip = this.add.text(GAME.WIDTH - 28, 22, 'SKIP  ·  ENTER', { fontFamily: GAME.MONO, fontSize: '11px', color: '#dacaba' }).setOrigin(1, 0.5).setDepth(DEPTH.overlay + 1).setInteractive({ useHandCursor: true });
    skip.on('pointerdown', () => this.finish());
    const grade = this.add.rectangle(0, 44, GAME.WIDTH, GAME.HEIGHT - 130, 0x24111a, 0.12).setOrigin(0).setDepth(DEPTH.overlay);
    grade.setBlendMode(Phaser.BlendModes.MULTIPLY);
  }

  private runShots(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, GAME.WIDTH, GAME.HEIGHT);
    cam.setZoom(1.03);
    cam.centerOn(480, 245);
    this.time.delayedCall(0, () => this.tweens.add({ targets: cam, zoom: 1.15, scrollY: 32, duration: 3600, ease: 'Sine.easeInOut' }));
    this.time.delayedCall(3700, () => this.tweens.add({ targets: cam, zoom: 1.34, scrollX: 30, scrollY: 124, duration: 3900, ease: 'Sine.easeInOut' }));
    this.time.delayedCall(7900, () => this.tweens.add({ targets: cam, zoom: 1.66, scrollX: 187, scrollY: 174, duration: 3100, ease: 'Sine.easeInOut' }));
    this.time.delayedCall(11100, () => this.tweens.add({ targets: cam, zoom: 1.03, scrollX: 0, scrollY: 0, duration: 2500, ease: 'Sine.easeInOut' }));
    this.time.delayedCall(13200, () => {
      if (this.skipped) return;
      this.captionText?.setAlpha(0);
      const title = this.add.text(480, 274, 'DECODIFY', { fontFamily: 'Georgia, serif', fontSize: '44px', color: '#ead9c5', letterSpacing: 9, stroke: '#160f13', strokeThickness: 5 }).setOrigin(0.5).setAlpha(0).setDepth(DEPTH.overlay + 3);
      this.tweens.add({ targets: title, alpha: 1, duration: 1500 });
      this.cameras.main.fadeOut(2300, 4, 5, 8);
    });
  }

  private finish(): void {
    if (this.skipped) return;
    this.skipped = true;
    sound.stopMusic();
    sound.stopNarration();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
