import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TEX } from '@/core/textures';
import { sound } from '@/systems/SoundManager';

const ANCIENT_FONT = '"MedievalSharp", "Uncial Antiqua", Papyrus, "Palatino Linotype", "Book Antiqua", Georgia, serif';
const INTRO_DURATION_MS = 18000;
const STORY_CAPTIONS = [
  { atMs: 0, text: 'Once, our quiet village shone with laughter and warm hearthlight...' },
  { atMs: 4200, text: 'Then dragons filled the sky, raining fire until our homes turned to ash.' },
  { atMs: 9200, text: 'Her family was lost in the ruins. Through falling tears, the girl vowed to restore them all.' },
];

type Ctx = CanvasRenderingContext2D;
const K = {
  dragonBody: 'intro-dragon-body',
  dragonWing: 'intro-dragon-wing',
  dragonRed: 'intro-dragon-body-red',
  houseA: 'intro-house-a',
  houseB: 'intro-house-b',
  houseC: 'intro-house-c',
  flame: 'intro-flame',
  glow: 'intro-glow',
} as const;

function canvasTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h);
  if (!t) return;
  const c = t.getContext();
  c.imageSmoothingEnabled = true;
  draw(c);
  t.refresh();
}

function outline(c: Ctx, w = 3): void { c.lineWidth = w; c.lineJoin = 'round'; c.strokeStyle = '#2a0f14'; c.stroke(); }

/** Cartoon dragon body (faces right), 160x90. Wings are a separate texture so they can flap. */
function drawDragonBody(c: Ctx, base: string, light: string, dark: string): void {
  // tail
  c.beginPath(); c.moveTo(48, 46); c.quadraticCurveTo(20, 50, 8, 74); c.quadraticCurveTo(24, 66, 40, 64);
  c.quadraticCurveTo(52, 62, 62, 58); c.closePath(); c.fillStyle = base; c.fill(); outline(c);
  // tail spike
  c.beginPath(); c.moveTo(8, 74); c.lineTo(0, 66); c.lineTo(14, 66); c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); outline(c, 2);
  // hind leg
  c.beginPath(); c.ellipse(62, 66, 9, 12, 0.2, 0, Math.PI * 2); c.fillStyle = dark; c.fill(); outline(c, 2);
  // body
  c.beginPath(); c.ellipse(80, 50, 40, 22, -0.1, 0, Math.PI * 2); c.fillStyle = base; c.fill(); outline(c);
  // belly
  c.beginPath(); c.ellipse(84, 58, 30, 12, -0.1, 0, Math.PI); c.fillStyle = light; c.fill();
  c.strokeStyle = 'rgba(42,15,20,.25)'; c.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(66 + i * 9, 56); c.lineTo(66 + i * 9, 68); c.stroke(); }
  // neck
  c.beginPath(); c.moveTo(100, 40); c.quadraticCurveTo(122, 34, 126, 20); c.lineTo(140, 26); c.quadraticCurveTo(130, 58, 104, 66); c.closePath();
  c.fillStyle = base; c.fill(); outline(c);
  // head
  c.beginPath(); c.ellipse(138, 22, 17, 13, 0.1, 0, Math.PI * 2); c.fillStyle = base; c.fill(); outline(c);
  // snout
  c.beginPath(); c.ellipse(150, 27, 10, 7, 0.1, 0, Math.PI * 2); c.fillStyle = light; c.fill(); outline(c, 2);
  // nostril + open mouth hint
  c.fillStyle = '#2a0f14'; c.beginPath(); c.arc(154, 24, 1.5, 0, 7); c.fill();
  c.beginPath(); c.moveTo(142, 31); c.quadraticCurveTo(150, 36, 158, 30); c.strokeStyle = '#2a0f14'; c.lineWidth = 2; c.stroke();
  // teeth
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(147, 31); c.lineTo(149, 35); c.lineTo(151, 32); c.fill();
  // horns
  c.fillStyle = '#ffe9a8';
  c.beginPath(); c.moveTo(130, 11); c.lineTo(122, -2); c.lineTo(138, 8); c.closePath(); c.fill(); outline(c, 2);
  c.beginPath(); c.moveTo(138, 10); c.lineTo(134, -3); c.lineTo(145, 9); c.closePath(); c.fill(); outline(c, 2);
  // eye: big angry cartoon eye
  c.fillStyle = '#fff7c2'; c.beginPath(); c.ellipse(141, 19, 5.5, 5, 0, 0, 7); c.fill(); outline(c, 1.5);
  c.fillStyle = '#c1121f'; c.beginPath(); c.arc(143, 19.5, 2.8, 0, 7); c.fill();
  c.fillStyle = '#111'; c.beginPath(); c.arc(143.5, 19.5, 1.4, 0, 7); c.fill();
  c.strokeStyle = '#2a0f14'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(135, 12); c.lineTo(146, 16); c.stroke();
  // back spikes
  c.fillStyle = '#ffd23f';
  for (let i = 0; i < 5; i++) {
    const x = 56 + i * 11, y = 30 + Math.abs(i - 2) * 2;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5, y - 11); c.lineTo(x + 10, y + 1); c.closePath(); c.fill(); outline(c, 1.5);
  }
  // front leg
  c.beginPath(); c.ellipse(98, 68, 8, 11, -0.15, 0, Math.PI * 2); c.fillStyle = dark; c.fill(); outline(c, 2);
  // body highlight
  c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.ellipse(78, 40, 22, 6, -0.1, 0, 7); c.fill();
}

/** One wing, drawn with its shoulder at the bottom-centre so it can flap by scaling Y. 150x100 */
function drawDragonWing(c: Ctx, membrane: string, bone: string): void {
  c.beginPath(); c.moveTo(75, 96);
  c.quadraticCurveTo(40, 70, 4, 8); c.quadraticCurveTo(30, 28, 44, 24);
  c.quadraticCurveTo(54, 42, 70, 36); c.quadraticCurveTo(84, 48, 96, 34);
  c.quadraticCurveTo(110, 40, 118, 22); c.quadraticCurveTo(128, 46, 146, 44);
  c.quadraticCurveTo(112, 84, 75, 96); c.closePath();
  c.fillStyle = membrane; c.fill(); outline(c);
  c.strokeStyle = bone; c.lineWidth = 3; c.lineCap = 'round';
  for (const [x, y] of [[4, 8], [44, 24], [70, 36], [96, 34], [118, 22]]) { c.beginPath(); c.moveTo(75, 96); c.quadraticCurveTo((75 + x) / 2, (96 + y) / 2 + 8, x, y); c.stroke(); }
}

/** A cottage with plank walls, a shingled roof, door, windows and chimney. 150x150 */
function drawHouse(c: Ctx, wall: string, roof: string, roofDark: string, wide: boolean): void {
  const w = wide ? 130 : 108;
  const x0 = (150 - w) / 2;
  // wall
  c.fillStyle = wall; c.fillRect(x0, 66, w, 78);
  c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 2;
  for (let y = 80; y < 144; y += 14) { c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + w, y); c.stroke(); }
  c.strokeStyle = '#2a1510'; c.lineWidth = 3; c.strokeRect(x0, 66, w, 78);
  // timber frame
  c.fillStyle = '#4a2a1a'; c.fillRect(x0, 66, 7, 78); c.fillRect(x0 + w - 7, 66, 7, 78);
  // chimney
  c.fillStyle = '#6b5a54'; c.fillRect(x0 + w - 32, 20, 16, 40); c.strokeRect(x0 + w - 32, 20, 16, 40);
  c.fillStyle = '#3d312e'; c.fillRect(x0 + w - 35, 15, 22, 8);
  // roof
  c.beginPath(); c.moveTo(x0 - 12, 70); c.lineTo(75, 8); c.lineTo(x0 + w + 12, 70); c.closePath();
  c.fillStyle = roof; c.fill(); outline(c, 3);
  c.save(); c.clip();
  c.strokeStyle = roofDark; c.lineWidth = 2;
  for (let y = 22; y < 72; y += 9) { c.beginPath(); c.moveTo(0, y); c.lineTo(150, y); c.stroke(); }
  c.restore();
  // door
  c.fillStyle = '#5a3320'; c.beginPath(); c.moveTo(66, 144); c.lineTo(66, 108); c.arc(75, 108, 9, Math.PI, 0); c.lineTo(84, 144); c.closePath(); c.fill(); outline(c, 2);
  c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(80, 126, 1.8, 0, 7); c.fill();
  // windows, glowing orange from fire inside
  for (const wx of [x0 + 16, x0 + w - 38]) {
    const g = c.createLinearGradient(0, 90, 0, 112); g.addColorStop(0, '#fff0a0'); g.addColorStop(1, '#ff8a2a');
    c.fillStyle = g; c.fillRect(wx, 88, 22, 24); c.strokeStyle = '#2a1510'; c.lineWidth = 3; c.strokeRect(wx, 88, 22, 24);
    c.beginPath(); c.moveTo(wx + 11, 88); c.lineTo(wx + 11, 112); c.moveTo(wx, 100); c.lineTo(wx + 22, 100); c.lineWidth = 2; c.stroke();
  }
}

function drawFlame(c: Ctx): void {
  const lick = (cx: number, base: number, h: number, w: number, col: string) => {
    c.beginPath(); c.moveTo(cx - w, base);
    c.bezierCurveTo(cx - w * 1.2, base - h * 0.4, cx - w * 0.2, base - h * 0.6, cx, base - h);
    c.bezierCurveTo(cx + w * 0.1, base - h * 0.55, cx + w * 1.3, base - h * 0.5, cx + w, base);
    c.closePath(); c.fillStyle = col; c.fill();
  };
  lick(32, 94, 88, 26, '#d7260b'); lick(14, 94, 56, 14, '#e8430c'); lick(50, 94, 62, 14, '#e8430c');
  lick(32, 94, 70, 20, '#ff7a12'); lick(32, 94, 50, 14, '#ffb703'); lick(32, 94, 28, 8, '#fff6a8');
}

function drawGlow(c: Ctx): void {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,200,90,1)'); g.addColorStop(0.35, 'rgba(255,120,30,.55)'); g.addColorStop(1, 'rgba(255,60,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
}

/** Illustrated prologue: dragons attack a village, the girl watches her home burn. */
export class IntroScene extends Phaser.Scene {
  private skipped = false;
  private captionText!: Phaser.GameObjects.Text;
  private autoTimer?: Phaser.Time.TimerEvent;
  private emberTimer?: Phaser.Time.TimerEvent;
  private tearTimer?: Phaser.Time.TimerEvent;
  private breathTimer?: Phaser.Time.TimerEvent;
  private dragons: Phaser.GameObjects.Container[] = [];
  /** Screen-space UI that must not zoom with the camera. */
  private ui: Array<{ o: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject; x: number; y: number; sx: number; sy: number }> = [];

  private pin<T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.ScrollFactor>(o: T): T {
    o.setScrollFactor(0);
    this.ui.push({ o, x: o.x, y: o.y, sx: o.scaleX, sy: o.scaleY });
    return o;
  }

  override update(): void {
    const z = this.cameras.main.zoom;
    const cx = GAME.WIDTH / 2, cy = GAME.HEIGHT / 2;
    for (const u of this.ui) {
      const t = u.o as unknown as Phaser.GameObjects.Components.Transform;
      t.setPosition(cx + (u.x - cx) / z, cy + (u.y - cy) / z);
      t.setScale(u.sx / z, u.sy / z);
    }
  }

  constructor() { super(SCENES.INTRO); }

  create(): void {
    this.skipped = false;
    this.dragons = [];
    this.ui = [];
    sound.unlock();
    this.makeTextures();
    this.buildKingdom();
    this.addVillagers();
    this.buildGirl(486, 452);
    this.buildAtmosphere();
    this.buildCinematicFrame();
    this.runShots();

    this.captionText = this.add.text(GAME.WIDTH / 2, GAME.HEIGHT - 40, STORY_CAPTIONS[0].text, {
      fontFamily: ANCIENT_FONT, fontSize: '22px', color: '#f6e3b4', align: 'center',
      wordWrap: { width: 820 }, stroke: '#1a0c08', strokeThickness: 5,
      shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: 6, fill: true, stroke: true },
    }).setOrigin(0.5).setDepth(DEPTH.overlay + 2);
    this.pin(this.captionText);

    for (const beat of STORY_CAPTIONS.slice(1)) {
      this.time.delayedCall(beat.atMs, () => {
        if (!this.skipped && this.scene.isActive()) {
          this.captionText.setAlpha(0).setText(beat.text);
          this.tweens.add({ targets: this.captionText, alpha: 1, duration: 850 });
        }
      });
    }

    // Re-apply once the web font is ready so the caption never sticks on the fallback.
    document.fonts?.load('22px "MedievalSharp"').then(() => {
      if (this.captionText?.active) this.captionText.setFontFamily(ANCIENT_FONT);
    }).catch(() => undefined);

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
      this.breathTimer?.remove();
      sound.stopMusic();
      sound.stopNarration();
    });
  }

  private makeTextures(): void {
    canvasTex(this, K.dragonBody, 160, 90, (c) => drawDragonBody(c, '#7b3fe4', '#d9b8ff', '#5a28b0'));
    canvasTex(this, K.dragonRed, 160, 90, (c) => drawDragonBody(c, '#e03131', '#ffc9a8', '#a61e1e'));
    canvasTex(this, K.dragonWing, 150, 100, (c) => drawDragonWing(c, '#e8590c', '#7a1f0a'));
    canvasTex(this, K.houseA, 150, 150, (c) => drawHouse(c, '#c58a55', '#a8322d', '#7d2220', true));
    canvasTex(this, K.houseB, 150, 150, (c) => drawHouse(c, '#b9a07a', '#4f6fa8', '#375078', false));
    canvasTex(this, K.houseC, 150, 150, (c) => drawHouse(c, '#d8b48a', '#7a4a2e', '#563320', true));
    canvasTex(this, K.flame, 64, 100, drawFlame);
    canvasTex(this, K.glow, 128, 128, drawGlow);
  }

  private buildKingdom(): void {
    const g = this.add.graphics().setDepth(DEPTH.background);
    // Fiery dusk sky
    g.fillGradientStyle(0x1b1033, 0x1b1033, 0xe2572b, 0xe2572b, 1);
    g.fillRect(0, 0, GAME.WIDTH, 380);
    g.fillStyle(0xffa63d, 0.25); g.fillEllipse(480, 330, 1000, 240);
    // smoke clouds
    for (const [x, y, w] of [[120, 90, 260], [420, 60, 300], [760, 100, 280], [600, 170, 240], [220, 190, 220]]) {
      g.fillStyle(0x2a1c2c, 0.55); g.fillEllipse(x, y, w, 56); g.fillEllipse(x + 40, y - 18, w * 0.6, 44);
    }
    // far hills
    g.fillStyle(0x3a1d33, 1);
    g.fillPoints([{ x: 0, y: 350 }, { x: 120, y: 290 }, { x: 260, y: 345 }, { x: 420, y: 280 }, { x: 590, y: 345 }, { x: 760, y: 290 }, { x: 960, y: 340 }, { x: 960, y: 470 }, { x: 0, y: 470 }], true);
    // ground
    g.fillStyle(0x4a2a26, 1); g.fillRect(0, 440, GAME.WIDTH, 100);
    g.fillStyle(0x6e3f32, 1); g.fillRect(0, 440, GAME.WIDTH, 8);
    g.fillStyle(0x3a201e, 1);
    for (let x = 0; x < GAME.WIDTH; x += 48) g.fillRect(x + 6, 470 + ((x / 48) % 3) * 14, 28, 6);

    // Real houses, all burning. [texture, x, scale, flame count]
    const houses: Array<[string, number, number]> = [
      [K.houseB, 70, 1.15], [K.houseC, 250, 1.0], [K.houseA, 740, 1.2], [K.houseB, 890, 0.95],
    ];
    for (const [key, x, s] of houses) this.burningHouse(key, x, s);
    // the girl's own home, big and centre, directly behind her
    this.burningHouse(K.houseA, 486, 1.9, true);
    // far houses
    for (const [key, x, s] of [[K.houseC, 395, 0.62], [K.houseB, 600, 0.6]] as Array<[string, number, number]>) {
      this.add.image(x, 440, key).setOrigin(0.5, 1).setScale(s).setDepth(DEPTH.hills + 1).setTint(0xcc9988);
    }

    // Dragons circling and breathing fire
    this.spawnDragon(150, 130, 0.85, 5200, 0, false);
    this.spawnDragon(720, 90, 0.7, 6200, 400, true);
    this.spawnDragon(880, 200, 0.55, 4800, 900, false);
    this.spawnDragon(380, 210, 0.6, 5600, 1500, true);
    this.breathTimer = this.time.addEvent({ delay: 1100, loop: true, callback: () => this.breathe() });
  }

  private burningHouse(key: string, x: number, scale: number, hero = false): void {
    const h = 150 * scale;
    const img = this.add.image(x, 446, key).setOrigin(0.5, 1).setScale(scale).setDepth(DEPTH.hills + 2);
    img.setTint(hero ? 0xffd2b0 : 0xffe0c8);
    const glow = this.add.image(x, 446 - h * 0.5, K.glow).setScale(scale * 3.4).setDepth(DEPTH.hills + 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.7);
    this.tweens.add({ targets: glow, alpha: 0.4, scale: scale * 3.0, duration: 420 + Math.random() * 300, yoyo: true, repeat: -1 });
    const spots: Array<[number, number, number]> = [
      [-0.34, 0.62, 0.8], [0.0, 0.95, 1.15], [0.34, 0.66, 0.85], [0.18, 0.18, 0.55], [-0.12, 0.35, 0.6],
    ];
    for (const [fx, fy, fs] of spots) this.flame(x + fx * 130 * scale, 446 - h * (1 - fy) + h * 0.06, scale * fs * 1.1);
    if (hero) {
      this.flame(x - 60 * scale, 446, scale * 0.9); this.flame(x + 62 * scale, 446, scale * 0.9);
    }
  }

  private flame(x: number, y: number, scale: number): void {
    const f = this.add.image(x, y, K.flame).setOrigin(0.5, 0.9).setScale(scale * 0.9).setDepth(DEPTH.hills + 3).setBlendMode(Phaser.BlendModes.ADD);
    const d = 280 + Math.random() * 220;
    this.tweens.add({ targets: f, scaleY: scale * (1.15 + Math.random() * 0.2), scaleX: scale * 0.78, alpha: 0.82, duration: d, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 300 });
    this.tweens.add({ targets: f, angle: { from: -4, to: 4 }, duration: d * 1.7, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private spawnDragon(startX: number, y: number, scale: number, duration: number, delay: number, red: boolean): void {
    const dragon = this.add.container(startX, y).setDepth(DEPTH.hills + 6).setScale(scale);
    const wingBack = this.add.image(78, 36, K.dragonWing).setOrigin(0.5, 0.96).setScale(0.85).setTint(0xaa5a40);
    const body = this.add.image(0, 0, red ? K.dragonRed : K.dragonBody).setOrigin(0.5);
    const wingFront = this.add.image(92, 38, K.dragonWing).setOrigin(0.5, 0.96).setScale(1.0);
    // image origin center for body is 80,45 -> offset wings relative to centre
    wingBack.setPosition(-4, -6); wingFront.setPosition(10, -4);
    dragon.add([wingBack, body, wingFront]);
    dragon.setData('mouth', { x: 78, y: -20 });
    this.dragons.push(dragon);
    const goingLeft = startX > 480;
    dragon.setScale(goingLeft ? -scale : scale, scale);
    this.tweens.add({
      targets: dragon, x: goingLeft ? -120 : 1080, duration, delay, repeat: -1, yoyo: true, ease: 'Sine.easeInOut',
      onYoyo: () => dragon.setScale(-dragon.scaleX, dragon.scaleY),
      onRepeat: () => dragon.setScale(-dragon.scaleX, dragon.scaleY),
    });
    this.tweens.add({ targets: [wingBack, wingFront], scaleY: { from: 1.0, to: -0.25 }, duration: 340, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: dragon, y: y + 14, duration: 760, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: delay + 100 });
  }

  /** A dragon spits a bright jet of fire down toward the village. */
  private breathe(): void {
    if (this.skipped || this.dragons.length === 0) return;
    const d = Phaser.Utils.Array.GetRandom(this.dragons);
    if (d.x < 40 || d.x > 920) return;
    const dir = d.scaleX < 0 ? -1 : 1;
    const mx = d.x + dir * 78 * Math.abs(d.scaleX);
    const my = d.y - 12 * Math.abs(d.scaleY);
    for (let i = 0; i < 9; i++) {
      const f = this.add.image(mx, my, K.flame).setScale(0.35 + Math.random() * 0.25).setDepth(DEPTH.hills + 7).setBlendMode(Phaser.BlendModes.ADD).setOrigin(0.5);
      this.tweens.add({
        targets: f, x: mx + dir * (60 + Math.random() * 80), y: my + 110 + Math.random() * 170, scale: 0.12, alpha: 0,
        duration: 650 + Math.random() * 350, delay: i * 45, ease: 'Quad.easeOut', onComplete: () => f.destroy(),
      });
    }
  }

  private addVillagers(): void {
    // NPCs reuse the game's real NPC sprites: panicking villagers run between burning houses.
    const keys = [TEX.npcVillager, TEX.npc, TEX.npcOldMan, TEX.npcVillager, TEX.npcCrew];
    const runs: Array<[number, number, number, number, number]> = [
      [170, 470, 60, 1900, 0], [330, 485, 230, 1700, 300], [700, 470, 860, 2000, 150],
      [820, 490, 640, 1600, 600], [250, 500, 120, 2100, 900],
    ];
    runs.forEach(([x, y, endX, duration, delay], i) => {
      const npc = this.add.image(x, y, keys[i % keys.length]).setOrigin(0.5, 1).setScale(2.2).setDepth(DEPTH.npcs);
      npc.setFlipX(endX < x);
      this.tweens.add({
        targets: npc, x: endX, duration, delay, repeat: -1, yoyo: true, ease: 'Sine.easeInOut',
        onYoyo: () => npc.setFlipX(!npc.flipX), onRepeat: () => npc.setFlipX(!npc.flipX),
      });
      this.tweens.add({ targets: npc, y: y - 7, duration: 170, yoyo: true, repeat: -1, delay });
    });
  }

  private buildGirl(x: number, y: number): void {
    // The same hero sprite the player controls in the levels, scaled up for the close-up.
    const scale = 5;
    this.add.ellipse(x, y + 2, 90, 16, 0x000000, 0.35).setDepth(DEPTH.player + 1);
    const girl = this.add.sprite(x, y, TEX.hero, 0).setOrigin(0.5, 1).setScale(scale).setDepth(DEPTH.player + 2);
    // she faces the burning house behind her; keep a gentle breathing motion
    this.tweens.add({ targets: girl, scaleY: scale * 1.025, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // Tear drops: a few in sequence during the close-up.
    const faceX = x + 2, faceY = y - 20 * scale;
    this.tearTimer = this.time.delayedCall(9000, () => {
      for (let i = 0; i < 5; i++) {
        this.time.delayedCall(i * 1000, () => {
          if (this.skipped) return;
          const tear = this.add.ellipse(faceX + (i % 2 ? 6 : -2), faceY, 6, 9, 0xbfe6ff, 0.95).setDepth(DEPTH.player + 4);
          tear.setStrokeStyle(1, 0xffffff, 0.9);
          this.tweens.add({ targets: tear, y: faceY + 38 + i * 4, alpha: 0, scaleY: 1.5, duration: 1100, ease: 'Quad.easeIn', onComplete: () => tear.destroy() });
        });
      }
    });
  }

  private buildAtmosphere(): void {
    const haze = this.add.graphics().setDepth(DEPTH.effects);
    haze.fillStyle(0xff7a2a, 0.08); haze.fillRect(0, 0, GAME.WIDTH, GAME.HEIGHT);
    this.emberTimer = this.time.addEvent({ delay: 60, loop: true, callback: () => {
      if (this.skipped) return;
      const x = 25 + Math.random() * 910;
      const ember = this.add.circle(x, 440 + Math.random() * 60, 1 + Math.random() * 2.2, Phaser.Math.RND.pick([0xffd23f, 0xff8a2a, 0xff5a1f]), 1).setDepth(DEPTH.effects + 1).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: ember, x: x + (Math.random() - 0.5) * 120, y: 80 + Math.random() * 250, alpha: 0, duration: 2200 + Math.random() * 1800, onComplete: () => ember.destroy() });
    }});
  }

  private buildCinematicFrame(): void {
    this.pin(this.add.text(28, 22, 'DECODIFY  /  PROLOGUE', { fontFamily: ANCIENT_FONT, fontSize: '11px', color: '#c8b6a6', letterSpacing: 2 }).setOrigin(0, 0.5).setDepth(DEPTH.overlay + 1));
    const skip = this.pin(this.add.text(GAME.WIDTH - 28, 22, 'SKIP  ·  ENTER', { fontFamily: GAME.MONO, fontSize: '11px', color: '#dacaba' }).setOrigin(1, 0.5).setDepth(DEPTH.overlay + 1).setInteractive({ useHandCursor: true }));
    skip.on('pointerdown', () => this.finish());
  }

  private runShots(): void {
    const cam = this.cameras.main;
    cam.setZoom(1.0);
    cam.setScroll(0, 0);
    // Camera scroll is measured from the view centre (480, 270) in Phaser, so scroll = target - centre.
    // 1) wide: dragons over the burning village
    this.time.delayedCall(0, () => this.tweens.add({ targets: cam, zoom: 1.1, duration: 4000, ease: 'Sine.easeInOut' }));
    // 2) drift down to the girl standing in front of her burning home
    this.time.delayedCall(4200, () => this.tweens.add({ targets: cam, zoom: 1.5, scrollX: 6, scrollY: 62, duration: 4000, ease: 'Sine.easeInOut' }));
    // 3) slow zoom into her face while the tears fall
    this.time.delayedCall(8600, () => this.tweens.add({ targets: cam, zoom: 3.2, scrollX: 8, scrollY: 74, duration: 5000, ease: 'Sine.easeInOut' }));
    // 4) pull back and show the title
    this.time.delayedCall(14000, () => this.tweens.add({ targets: cam, zoom: 1.0, scrollX: 0, scrollY: 0, duration: 1800, ease: 'Sine.easeInOut' }));
    this.time.delayedCall(14600, () => {
      if (this.skipped) return;
      this.captionText?.setAlpha(0);
      const title = this.add.text(480, 270, 'DECODIFY', { fontFamily: ANCIENT_FONT, fontSize: '44px', color: '#ffe9c5', letterSpacing: 9, stroke: '#160f13', strokeThickness: 5 }).setOrigin(0.5).setAlpha(0).setDepth(DEPTH.overlay + 3);
      this.pin(title);
      this.tweens.add({ targets: title, alpha: 1, duration: 1200 });
      this.cameras.main.fadeOut(2800, 4, 5, 8);
    });
  }

  private finish(): void {
    if (this.skipped) return;
    this.skipped = true;
    sound.stopMusic();
    sound.stopNarration();
    this.scene.start(SCENES.STORY, { beat: 'mission', next: SCENES.LEVEL_SELECT });
  }
}
