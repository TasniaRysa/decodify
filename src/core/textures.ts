import Phaser from 'phaser';
import { seededRandom } from '@/utils/math';

/**
 * Procedural canvas-generated pixel/cartoon art.
 * Zero external image assets or licensing questions.
 */

export const TEX = {
  hero: 'hero',
  walker: 'walker',
  purpleDragon: 'purple-dragon',
  redDragon: 'red-dragon',
  voidDrone: 'void-drone',
  dragonBoss: 'dragon-boss',
  volcanoMan: 'volcano-man',
  fireball: 'fireball',
  volcanoBall: 'volcano-ball',
  spaceRock: 'space-rock',
  diamond: 'diamond',
  checkpointOff: 'checkpoint-off',
  checkpointOn: 'checkpoint-on',
  npc: 'npc',
  npcVillager: 'npc-villager',
  npcCrew: 'npc-crew',
  npcOldMan: 'npc-old-man',
  topDragon: 'top-dragon',
  swordSlash: 'sword-slash',
  sword: 'sword',
  gravityGun: 'gravity-gun',
  rocket: 'rocket',
  coin: 'coin',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
  tileVillageTop: 'tile-village-top',
  tileVillageDirt: 'tile-village-dirt',
  tileVillageOneway: 'tile-village-oneway',
  tileSpaceTop: 'tile-space-top',
  tileSpaceDirt: 'tile-space-dirt',
  tileSpaceOneway: 'tile-space-oneway',
} as const;

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/* ------------------------------------------------------------------ tiles */

function drawDirt(ctx: Ctx): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  ctx.fillRect(0, 22, 32, 10);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 10 + Math.floor(rand() * 20), 3, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 16), 2, 2);
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);
  ctx.fillStyle = '#4fae56';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#6fd272';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.fillRect(0, 9, 32, 2);
  ctx.fillStyle = '#4fae56';
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillRect(x, 9, 3, 3);
    ctx.fillRect(x + 1, 12, 1, 2);
  }
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#e8ab63';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, 12, 32, 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(6, 14, 3, 4);
  ctx.fillRect(23, 14, 3, 4);
}

function drawVillageDirt(ctx: Ctx): void {
  ctx.fillStyle = '#3d2824';
  ctx.fillRect(0, 0, 32, 32);
  // cobblestone pattern
  ctx.fillStyle = '#523631';
  ctx.fillRect(1, 2, 14, 12);
  ctx.fillRect(17, 2, 14, 12);
  ctx.fillRect(0, 17, 8, 13);
  ctx.fillRect(10, 17, 13, 13);
  ctx.fillRect(25, 17, 7, 13);
  // faint glowing ember crack
  ctx.fillStyle = '#e85d2a';
  ctx.fillRect(14, 14, 4, 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawVillageTop(ctx: Ctx): void {
  drawVillageDirt(ctx);
  ctx.fillStyle = '#6e4234';
  ctx.fillRect(0, 0, 32, 8);
  ctx.fillStyle = '#9c5a44';
  ctx.fillRect(0, 0, 32, 3);
  // ash / ember flecks
  ctx.fillStyle = '#ff7b3b';
  ctx.fillRect(5, 2, 3, 2);
  ctx.fillRect(21, 3, 4, 2);
}

function drawVillageOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#734427';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#9e623c';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = '#2d160b';
  ctx.fillRect(5, 14, 4, 5);
  ctx.fillRect(23, 14, 4, 5);
}

function drawSpaceDirt(ctx: Ctx): void {
  ctx.fillStyle = '#23284d';
  ctx.fillRect(0, 0, 32, 32);
  const rand = seededRandom(19);
  ctx.fillStyle = '#181c38';
  for (let i = 0; i < 6; i++) {
    circle(ctx, 4 + rand() * 24, 6 + rand() * 22, 2 + rand() * 2.5);
    ctx.fill();
  }
  ctx.fillStyle = '#404882';
  ctx.fillRect(4, 10, 4, 2);
  ctx.fillRect(19, 22, 5, 2);
  ctx.strokeStyle = 'rgba(100, 223, 223, 0.22)';
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawSpaceTop(ctx: Ctx): void {
  drawSpaceDirt(ctx);
  ctx.fillStyle = '#465394';
  ctx.fillRect(0, 0, 32, 7);
  ctx.fillStyle = '#64dfdf';
  ctx.fillRect(0, 0, 32, 2);
}

function drawSpaceOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#364173';
  ctx.fillRect(0, 6, 32, 7);
  ctx.fillStyle = '#64dfdf';
  ctx.fillRect(0, 6, 32, 2);
  ctx.fillStyle = '#7ef2d0';
  ctx.fillRect(4, 10, 4, 2);
  ctx.fillRect(14, 10, 4, 2);
  ctx.fillRect(24, 10, 4, 2);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#3d4450';
  ctx.fillRect(2, 26, 28, 5);
  ctx.fillStyle = '#d8dee9';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 11);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(3, 27, 26, 5);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  ctx.fillStyle = '#ef476f';
  rounded(ctx, 4, 11, 24, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#ff7a99';
  ctx.fillRect(6, 11, 20, 3);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#8b5e34';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#c98a4b';
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(2, 17, 92, 3);
  ctx.fillStyle = '#472d16';
  [10, 48, 86].forEach((x) => {
    circle(ctx, x, 11, 2);
    ctx.fill();
  });
}

/* ------------------------------------------------------------------- items */

function drawCoin(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  circle(ctx, 12, 12, 10);
  ctx.fillStyle = '#c98a12';
  ctx.fill();
  circle(ctx, 12, 12, 8);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  circle(ctx, 12, 12, 5);
  ctx.fillStyle = '#f2b632';
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(9, 8, 3, Math.PI * 0.9, Math.PI * 1.7);
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#b8790a';
  ctx.fillRect(11, 7, 2, 10);
}

function drawDiamond(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.moveTo(12, 2);
  ctx.lineTo(22, 9);
  ctx.lineTo(12, 22);
  ctx.lineTo(2, 9);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#7dd3fc';
  ctx.beginPath();
  ctx.moveTo(12, 2);
  ctx.lineTo(17, 9);
  ctx.lineTo(12, 20);
  ctx.lineTo(7, 9);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.moveTo(12, 3);
  ctx.lineTo(15, 8);
  ctx.lineTo(12, 11);
  ctx.lineTo(9, 8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(2, 9);
  ctx.lineTo(22, 9);
  ctx.stroke();
}

function drawCheckpoint(ctx: Ctx, active: boolean): void {
  ctx.clearRect(0, 0, 32, 48);
  // pole
  ctx.fillStyle = active ? '#ffe066' : '#8d99ae';
  ctx.fillRect(14, 6, 4, 42);
  circle(ctx, 16, 6, 4);
  ctx.fillStyle = active ? '#ffd166' : '#adb5bd';
  ctx.fill();
  // flag
  ctx.fillStyle = active ? '#2ec4b6' : '#6c757d';
  ctx.beginPath();
  ctx.moveTo(18, 9);
  ctx.lineTo(31, 16);
  ctx.lineTo(18, 24);
  ctx.closePath();
  ctx.fill();
  if (active) {
    ctx.fillStyle = '#cbf3f0';
    ctx.fillRect(19, 12, 5, 4);
  }
}

function drawGoal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 96);
  ctx.fillStyle = '#b9c2cc';
  ctx.fillRect(13, 6, 6, 90);
  ctx.fillStyle = '#e8eef4';
  ctx.fillRect(13, 6, 2, 90);
  circle(ctx, 16, 6, 4);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  ctx.fillStyle = '#06d6a0';
  ctx.beginPath();
  ctx.moveTo(19, 10);
  ctx.lineTo(31, 18);
  ctx.lineTo(19, 26);
  ctx.closePath();
  ctx.fill();
}

/* ------------------------------------------------------------------- NPCs */

function drawHumanNpc(
  ctx: Ctx,
  shirt: string,
  hair: string,
  hat?: string,
  beard = false,
): void {
  ctx.clearRect(0, 0, 32, 32);
  const skin = '#ffd6b8';
  const ink = '#241a12';

  // shoes
  ctx.fillStyle = '#3b2820';
  rounded(ctx, 10, 27, 5, 4, 2);
  ctx.fill();
  rounded(ctx, 17, 27, 5, 4, 2);
  ctx.fill();

  // tunic / coat
  ctx.fillStyle = shirt;
  rounded(ctx, 9, 17, 14, 11, 3);
  ctx.fill();

  // head
  ctx.fillStyle = skin;
  circle(ctx, 16, 11, 6);
  ctx.fill();

  // hair or helmet
  ctx.fillStyle = hat ?? hair;
  ctx.beginPath();
  ctx.arc(16, 9.5, 6.2, Math.PI, 0);
  ctx.fill();

  if (hat) {
    // space visor rim
    ctx.fillStyle = '#64dfdf';
    rounded(ctx, 11, 9, 10, 5, 2);
    ctx.fill();
  } else {
    ctx.fillStyle = ink;
    circle(ctx, 14, 11.5, 1.1);
    ctx.fill();
    circle(ctx, 18, 11.5, 1.1);
    ctx.fill();
  }

  if (beard) {
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.moveTo(11, 13);
    ctx.lineTo(21, 13);
    ctx.lineTo(16, 21);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(36, 26, 18, 0.5)';
  ctx.lineWidth = 1;
  circle(ctx, 16, 11, 6);
  ctx.stroke();
}

/* ---------------------------------------------------------------- enemies */

function drawDragonSprite(
  ctx: Ctx,
  bodyColor: string,
  bellyColor: string,
  wingColor: string,
  flameCrest: boolean,
): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, wingUp: boolean, stride: number) => {
    // tail
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(ox + 22, 22);
    ctx.lineTo(ox + 30, 17);
    ctx.lineTo(ox + 24, 26);
    ctx.closePath();
    ctx.fill();

    // wing
    ctx.fillStyle = wingColor;
    ctx.beginPath();
    ctx.moveTo(ox + 15, 16);
    ctx.lineTo(ox + 26, wingUp ? 5 : 13);
    ctx.lineTo(ox + 23, 21);
    ctx.closePath();
    ctx.fill();

    // flame crest for Red Dragon
    if (flameCrest) {
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.moveTo(ox + 10, 8);
      ctx.lineTo(ox + 14, 1);
      ctx.lineTo(ox + 17, 7);
      ctx.lineTo(ox + 21, 2);
      ctx.lineTo(ox + 23, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(ox + 13, 4, 2, 4);
      ctx.fillRect(ox + 19, 5, 2, 4);
    }

    // body + head (faces left by default so flipX=true faces right)
    ctx.fillStyle = bodyColor;
    rounded(ctx, ox + 9, 14, 15, 13, 5);
    ctx.fill();
    rounded(ctx, ox + 4, 8, 13, 11, 4);
    ctx.fill();

    // belly
    ctx.fillStyle = bellyColor;
    rounded(ctx, ox + 10, 18, 9, 7, 3);
    ctx.fill();

    // horn
    ctx.fillStyle = '#f8f9fa';
    ctx.beginPath();
    ctx.moveTo(ox + 13, 8);
    ctx.lineTo(ox + 17, 3);
    ctx.lineTo(ox + 16, 9);
    ctx.closePath();
    ctx.fill();

    // fierce eye
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 8.5, 12, 2.3);
    ctx.fill();
    ctx.fillStyle = '#1b1b1e';
    circle(ctx, ox + 7.8, 12, 1.1);
    ctx.fill();

    // feet
    ctx.fillStyle = bodyColor;
    rounded(ctx, ox + 9 + stride, 26, 5, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 17 - stride, 26, 5, 4, 2);
    ctx.fill();
  };

  frame(0, true, 1);
  frame(32, false, -1);
}

/** One 32x32 frame of the green serpent. Its head faces left. */
function pxCircle(ctx: Ctx, cx: number, cy: number, r: number, color: string): void {
  ctx.fillStyle = color;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

function pxRect(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function paintDragonFrame(g: Ctx, frame: number): void {
  const OUTLINE = '#17120f';
  const GREEN = '#3fa34d';
  const LIGHT = '#79d150';
  const DARK = '#2b7a3a';
  const GOLD = '#f2c94c';
  const phase = frame === 0 ? 0 : 0.9;

  const pts: { x: number; y: number; r: number }[] = [];
  const N = 36;

  for (let i = 0; i <= N; i++) {
    const t = i / N;
    pts.push({
      x: 30 - 19 * t,
      y: 22 + 3.5 * Math.sin(t * Math.PI * 2.2 + phase) - 9 * t ** 3,
      r: 1.6 + 2.4 * t,
    });
  }

  for (const p of pts) pxCircle(g, p.x, p.y, p.r + 1, OUTLINE);
  for (const p of pts) pxCircle(g, p.x, p.y, p.r, GREEN);
  for (const p of pts) pxCircle(g, p.x, p.y - p.r * 0.35, p.r * 0.5, LIGHT);

  pts.forEach((p, i) => {
    if (i % 3 === 0) {
      pxRect(g, Math.round(p.x), Math.round(p.y + p.r * 0.55), 2, 1, GOLD);
    }
    if (i % 5 === 2) {
      pxRect(g, Math.round(p.x), Math.round(p.y - 1), 1, 1, DARK);
    }
  });

  const bob = frame === 0 ? 0 : 1;
  pts.forEach((p, i) => {
    if (i > N * 0.62 && i % 3 === 0) {
      pxRect(g, Math.round(p.x), Math.round(p.y - p.r) - 2 + bob, 1, 3, OUTLINE);
      pxRect(g, Math.round(p.x), Math.round(p.y - p.r) - 1 + bob, 1, 2, GOLD);
    }
  });

  const mouth = frame === 0 ? 3 : 2;
  pxRect(g, 3, 7, 11, 7, OUTLINE);
  pxRect(g, 0, 8, 6, 6 + mouth, OUTLINE);
  pxRect(g, 4, 8, 9, 5, GREEN);
  pxRect(g, 1, 9, 5, 3, GREEN);
  pxRect(g, 5, 8, 6, 1, LIGHT);
  pxRect(g, 1, 12, 6, mouth, '#e0405a');
  pxRect(g, 2, 12 + mouth, 6, 2, GREEN);
  pxRect(g, 2, 12 + mouth, 6, 1, OUTLINE);
  pxRect(g, 1, 12, 1, 1, '#ffffff');
  pxRect(g, 4, 12, 1, 1, '#ffffff');
  pxRect(g, 3, 12 + mouth - 1, 1, 1, '#ffffff');
  pxRect(g, 2, 9, 1, 1, OUTLINE);
  pxRect(g, 7, 9, 2, 2, '#f08a24');
  pxRect(g, 7, 9, 1, 1, OUTLINE);
  pxRect(g, 10, 4 + bob, 2, 4, OUTLINE);
  pxRect(g, 10, 5 + bob, 1, 3, GOLD);
  pxRect(g, 13, 6 + bob, 2, 3, OUTLINE);
  pxRect(g, 13, 7 + bob, 1, 2, GOLD);
}

/** Two 32x32 frames, arranged horizontally. */
function drawGreenSerpentSprite(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  ctx.imageSmoothingEnabled = false;

  for (let frame = 0; frame < 2; frame++) {
    ctx.save();
    ctx.translate(frame * 32, 0);
    paintDragonFrame(ctx, frame);
    ctx.restore();
  }
}


function drawVoidDrone(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, bob: number) => {
    // thruster glow
    ctx.fillStyle = '#64dfdf';
    ctx.beginPath();
    ctx.moveTo(ox + 11, 24 + bob);
    ctx.lineTo(ox + 16, 31);
    ctx.lineTo(ox + 21, 24 + bob);
    ctx.closePath();
    ctx.fill();

    // wings/fins
    ctx.fillStyle = '#5a189a';
    ctx.beginPath();
    ctx.moveTo(ox + 3, 14 + bob);
    ctx.lineTo(ox + 10, 10 + bob);
    ctx.lineTo(ox + 10, 20 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ox + 29, 14 + bob);
    ctx.lineTo(ox + 22, 10 + bob);
    ctx.lineTo(ox + 22, 20 + bob);
    ctx.closePath();
    ctx.fill();

    // hull
    ctx.fillStyle = '#240046';
    rounded(ctx, ox + 8, 7 + bob, 16, 17, 7);
    ctx.fill();
    ctx.strokeStyle = '#9d4edd';
    ctx.lineWidth = 1.5;
    rounded(ctx, ox + 8, 7 + bob, 16, 17, 7);
    ctx.stroke();

    // glowing eye
    ctx.fillStyle = '#ff006e';
    circle(ctx, ox + 16, 15 + bob, 4);
    ctx.fill();
    ctx.fillStyle = '#ffbe0b';
    circle(ctx, ox + 16, 15 + bob, 1.8);
    ctx.fill();
  };
  frame(0, 0);
  frame(32, -2);
}

function drawDragonBoss(ctx: Ctx): void {
  ctx.clearRect(0, 0, 128, 64);
  const frame = (ox: number, wingY: number) => {
    // huge wings
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(ox + 30, 30);
    ctx.lineTo(ox + 58, wingY);
    ctx.lineTo(ox + 54, 42);
    ctx.closePath();
    ctx.fill();

    // body
    ctx.fillStyle = '#b91c1c';
    rounded(ctx, ox + 18, 24, 32, 30, 10);
    ctx.fill();

    // belly armor
    ctx.fillStyle = '#fbbf24';
    rounded(ctx, ox + 20, 32, 18, 18, 6);
    ctx.fill();

    // head & snout
    ctx.fillStyle = '#dc2626';
    rounded(ctx, ox + 6, 12, 28, 22, 7);
    ctx.fill();

    // horns
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(ox + 22, 12);
    ctx.lineTo(ox + 32, 2);
    ctx.lineTo(ox + 28, 14);
    ctx.closePath();
    ctx.fill();

    // glowing yellow eye
    ctx.fillStyle = '#fef08a';
    circle(ctx, ox + 15, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#111827';
    circle(ctx, ox + 14, 20, 1.8);
    ctx.fill();

    // fangs
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 8, 32, 3, 4);
    ctx.fillRect(ox + 15, 32, 3, 4);

    // claws
    ctx.fillStyle = '#991b1b';
    rounded(ctx, ox + 18, 52, 10, 8, 3);
    ctx.fill();
    rounded(ctx, ox + 36, 52, 10, 8, 3);
    ctx.fill();
  };
  frame(0, 6);
  frame(64, 16);
}

function drawVolcanoMan(ctx: Ctx): void {
  ctx.clearRect(0, 0, 128, 64);
  const frame = (ox: number, glow: boolean) => {
    // volcano crown / erupting top
    ctx.fillStyle = glow ? '#ffbe0b' : '#fb5607';
    ctx.beginPath();
    ctx.moveTo(ox + 20, 16);
    ctx.lineTo(ox + 27, 3);
    ctx.lineTo(ox + 33, 12);
    ctx.lineTo(ox + 38, 2);
    ctx.lineTo(ox + 44, 16);
    ctx.closePath();
    ctx.fill();

    // rocky torso
    ctx.fillStyle = '#4a3531';
    rounded(ctx, ox + 14, 15, 36, 38, 9);
    ctx.fill();

    // magma cracks
    ctx.strokeStyle = glow ? '#ff9f1c' : '#ff5400';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ox + 22, 34);
    ctx.lineTo(ox + 32, 41);
    ctx.lineTo(ox + 42, 36);
    ctx.stroke();

    // fiery eyes
    ctx.fillStyle = '#ffbe0b';
    rounded(ctx, ox + 20, 23, 8, 5, 2);
    ctx.fill();
    rounded(ctx, ox + 36, 23, 8, 5, 2);
    ctx.fill();

    // fists
    ctx.fillStyle = '#5c403a';
    rounded(ctx, ox + 4, 28, 11, 14, 4);
    ctx.fill();
    rounded(ctx, ox + 49, 28, 11, 14, 4);
    ctx.fill();

    // legs
    ctx.fillStyle = '#362623';
    rounded(ctx, ox + 18, 52, 10, 9, 3);
    ctx.fill();
    rounded(ctx, ox + 36, 52, 10, 9, 3);
    ctx.fill();
  };
  frame(0, true);
  frame(64, false);
}

function drawFireball(ctx: Ctx): void {
  ctx.clearRect(0, 0, 16, 16);
  circle(ctx, 8, 8, 7);
  ctx.fillStyle = '#ef4444';
  ctx.fill();
  circle(ctx, 8, 8, 4.5);
  ctx.fillStyle = '#f97316';
  ctx.fill();
  circle(ctx, 8, 8, 2.2);
  ctx.fillStyle = '#fef08a';
  ctx.fill();
}

function drawVolcanoBall(ctx: Ctx): void {
  ctx.clearRect(0, 0, 20, 20);
  circle(ctx, 10, 10, 9);
  ctx.fillStyle = '#4a2c2a';
  ctx.fill();
  circle(ctx, 10, 10, 6);
  ctx.fillStyle = '#ff5400';
  ctx.fill();
  circle(ctx, 9, 9, 3);
  ctx.fillStyle = '#ffbe0b';
  ctx.fill();
}

function drawSpaceRock(ctx: Ctx): void {
  ctx.clearRect(0, 0, 28, 28);
  ctx.fillStyle = '#5c677d';
  ctx.beginPath();
  ctx.moveTo(14, 2);
  ctx.lineTo(24, 7);
  ctx.lineTo(26, 18);
  ctx.lineTo(17, 26);
  ctx.lineTo(6, 24);
  ctx.lineTo(2, 13);
  ctx.lineTo(7, 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#64dfdf';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#33415c';
  circle(ctx, 10, 12, 3);
  ctx.fill();
  circle(ctx, 18, 17, 2.5);
  ctx.fill();
}

function drawTopDragon(ctx: Ctx): void {
  ctx.clearRect(0, 0, 36, 36);
  ctx.fillStyle = '#b91c1c';
  rounded(ctx, 4, 7, 28, 24, 9);
  ctx.fill();
  // horns
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.moveTo(9, 9);
  ctx.lineTo(6, 2);
  ctx.lineTo(13, 7);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(27, 9);
  ctx.lineTo(30, 2);
  ctx.lineTo(23, 7);
  ctx.closePath();
  ctx.fill();
  // eyes
  ctx.fillStyle = '#fef08a';
  circle(ctx, 13, 17, 3);
  ctx.fill();
  circle(ctx, 23, 17, 3);
  ctx.fill();
  ctx.fillStyle = '#111827';
  circle(ctx, 13, 17, 1.3);
  ctx.fill();
  circle(ctx, 23, 17, 1.3);
  ctx.fill();
  // grin
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(12, 24, 12, 3);
}

function drawSwordSlash(ctx: Ctx): void {
  ctx.clearRect(0, 0, 72, 28);
  // double-sided crescent slash (hits left and right at once!)
  ctx.strokeStyle = '#fff3b0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(18, 14, 14, Math.PI * 0.65, Math.PI * 1.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(54, 14, 14, -Math.PI * 0.35, Math.PI * 0.35);
  ctx.stroke();

  ctx.strokeStyle = '#ff8fab';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(20, 14, 10, Math.PI * 0.65, Math.PI * 1.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(52, 14, 10, -Math.PI * 0.35, Math.PI * 0.35);
  ctx.stroke();
}

/** Held sword, drawn pointing right. Hilt on the left, grip at x≈6. */
function drawSword(ctx: Ctx): void {
  ctx.clearRect(0, 0, 40, 16);
  // blade
  ctx.fillStyle = '#e8f1ff';
  ctx.beginPath();
  ctx.moveTo(12, 5);
  ctx.lineTo(34, 5);
  ctx.lineTo(39, 8);
  ctx.lineTo(34, 11);
  ctx.lineTo(12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9fb8d8';
  ctx.fillRect(12, 8, 22, 3);
  ctx.strokeStyle = '#2b1c17';
  ctx.lineWidth = 1;
  ctx.strokeRect(12.5, 5.5, 21, 5);
  // golden guard
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(9, 2, 4, 12);
  ctx.strokeRect(9.5, 2.5, 3, 11);
  // grip + pommel
  ctx.fillStyle = '#8b4513';
  ctx.fillRect(3, 6.5, 6, 3);
  ctx.fillStyle = '#ffd166';
  circle(ctx, 2.5, 8, 2.2);
  ctx.fill();
}

/** Held Gravity Gun, drawn pointing right. */
function drawGravityGun(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 18);
  ctx.strokeStyle = '#102a43';
  ctx.lineWidth = 1.5;
  // grip
  ctx.fillStyle = '#3b4a6b';
  rounded(ctx, 3, 9, 7, 8, 2);
  ctx.fill();
  ctx.stroke();
  // body
  ctx.fillStyle = '#5c6f9a';
  rounded(ctx, 2, 3, 20, 9, 3);
  ctx.fill();
  ctx.stroke();
  // energy core
  ctx.fillStyle = '#64dfdf';
  circle(ctx, 10, 7.5, 3);
  ctx.fill();
  ctx.fillStyle = '#e0ffff';
  circle(ctx, 9, 6.5, 1.1);
  ctx.fill();
  // barrel + glowing muzzle ring
  ctx.fillStyle = '#7a8cb8';
  rounded(ctx, 21, 5, 8, 5, 1.5);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#64dfdf';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(29, 7.5, 3.5, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
}

function drawRocket(ctx: Ctx): void {
  ctx.clearRect(0, 0, 48, 64);
  // fins
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(14, 38);
  ctx.lineTo(4, 54);
  ctx.lineTo(14, 50);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(34, 38);
  ctx.lineTo(44, 54);
  ctx.lineTo(34, 50);
  ctx.closePath();
  ctx.fill();

  // body
  ctx.fillStyle = '#f8f9fa';
  rounded(ctx, 13, 10, 22, 42, 10);
  ctx.fill();
  // nose cone
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(24, 2);
  ctx.lineTo(35, 16);
  ctx.lineTo(13, 16);
  ctx.closePath();
  ctx.fill();
  // window
  ctx.fillStyle = '#0ea5e9';
  circle(ctx, 24, 26, 6);
  ctx.fill();
  ctx.strokeStyle = '#adb5bd';
  ctx.lineWidth = 2;
  circle(ctx, 24, 26, 6);
  ctx.stroke();
  // flame
  ctx.fillStyle = '#ff9f1c';
  ctx.beginPath();
  ctx.moveTo(18, 52);
  ctx.lineTo(24, 63);
  ctx.lineTo(30, 52);
  ctx.closePath();
  ctx.fill();
}

/* ----------------------------------------------------- Girl Hero in Pink Dress */

function drawHero(ctx: Ctx): void {
  const ink = '#2b1c17';
  const skin = '#ffd6ba';
  const hair = '#5c3317';
  const hairHighlight = '#7a4522';
  const dress = '#ff69b4';
  const dressLight = '#ff99cc';
  const dressDark = '#d94892';
  const bow = '#ff3b8d';
  const shoe = '#6d1b4b';

  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const phase = isRun ? index - 1 : 0;
    const bob = isRun && phase % 2 === 1 ? 1 : 0;
    const hurt = index === 7;

    let footA = 27;
    let footB = 27;
    let offA = -4.5;
    let offB = 1.5;

    if (isRun) {
      const swing = [0, 2.5, 0, -2.5][phase] ?? 0;
      const lift = [0, 1.5, 0, 1.5][phase] ?? 0;
      offA = -4.5 + swing;
      offB = 1.5 - swing;
      footA = 27 - lift;
      footB = 27 - (1.5 - lift);
    } else if (index === 5) {
      footA = 25;
      footB = 25;
      offA = -4;
      offB = 1;
    } else if (index === 6) {
      offA = -5.5;
      offB = 2.5;
    } else if (hurt) {
      footA = 26;
      footB = 26;
      offA = -6;
      offB = 3;
    }

    // Back ponytail swaying behind her head
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(ox + 8.5, 10 + bob, 3.2, 5.2, 0.35, 0, Math.PI * 2);
    ctx.fill();
    // Hair ribbon bow
    ctx.fillStyle = bow;
    circle(ctx, ox + 10.5, 6.8 + bob, 2);
    ctx.fill();

    // Legs (skin) + cute shoes
    ctx.fillStyle = skin;
    ctx.fillRect(ox + 16 + offA + 0.5, 24 + bob, 2.5, footA - (23 + bob));
    ctx.fillRect(ox + 16 + offB + 0.5, 24 + bob, 2.5, footB - (23 + bob));

    ctx.fillStyle = shoe;
    rounded(ctx, ox + 15.5 + offA, footA, 4.5, 3.5, 1.5);
    ctx.fill();
    rounded(ctx, ox + 15.5 + offB, footB, 4.5, 3.5, 1.5);
    ctx.fill();

    // Cute flared pink dress
    ctx.fillStyle = dress;
    ctx.beginPath();
    ctx.moveTo(ox + 12, 16 + bob);
    ctx.lineTo(ox + 20, 16 + bob);
    ctx.lineTo(ox + 23.5, 25 + bob);
    ctx.lineTo(ox + 8.5, 25 + bob);
    ctx.closePath();
    ctx.fill();

    // Dress shadow hem & white collar trim
    ctx.fillStyle = dressDark;
    ctx.fillRect(ox + 9, 23 + bob, 14, 2);
    ctx.fillStyle = dressLight;
    ctx.fillRect(ox + 12, 17 + bob, 8, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 13.5, 15.5 + bob, 5, 1.5);

    // Human head
    ctx.fillStyle = skin;
    circle(ctx, ox + 16, 10.5 + bob, 5.8);
    ctx.fill();

    // Hair top + bangs
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(ox + 16, 9 + bob, 6, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.fillStyle = hairHighlight;
    ctx.fillRect(ox + 13, 4.5 + bob, 5, 1.5);

    // Rosy cheeks
    ctx.fillStyle = '#ff9ebb';
    circle(ctx, ox + 12.2, 12.2 + bob, 1.2);
    ctx.fill();
    circle(ctx, ox + 20, 12.2 + bob, 1.2);
    ctx.fill();

    // Expressive cartoon eyes
    if (hurt) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.3;
      [13.8, 19.2].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(ox + x - 1.3, 9.6 + bob);
        ctx.lineTo(ox + x + 1.3, 12.2 + bob);
        ctx.moveTo(ox + x + 1.3, 9.6 + bob);
        ctx.lineTo(ox + x - 1.3, 12.2 + bob);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = '#ffffff';
      circle(ctx, ox + 13.8, 10.6 + bob, 1.9);
      ctx.fill();
      circle(ctx, ox + 19.2, 10.6 + bob, 1.9);
      ctx.fill();
      ctx.fillStyle = ink;
      circle(ctx, ox + 14.3, 10.8 + bob, 1.1);
      ctx.fill();
      circle(ctx, ox + 19.7, 10.8 + bob, 1.1);
      ctx.fill();
    }

    // Arms with puffed pink sleeves
    ctx.fillStyle = dressLight;
    if (index === 5) {
      // Jump: arms up
      circle(ctx, ox + 10.5, 15.5 + bob, 2);
      ctx.fill();
      circle(ctx, ox + 21.5, 15.5 + bob, 2);
      ctx.fill();
      ctx.fillStyle = skin;
      rounded(ctx, ox + 8.5, 11.5 + bob, 2.5, 4.5, 1.2);
      ctx.fill();
      rounded(ctx, ox + 21, 11.5 + bob, 2.5, 4.5, 1.2);
      ctx.fill();
    } else {
      const armSwing = isRun ? ([0, 1.5, 0, -1.5][phase] ?? 0) : 0;
      circle(ctx, ox + 10.5, 17 + bob, 2);
      ctx.fill();
      circle(ctx, ox + 21.5, 17 + bob, 2);
      ctx.fill();
      ctx.fillStyle = skin;
      rounded(ctx, ox + 9, 17.5 + bob + armSwing, 2.4, 4.5, 1.2);
      ctx.fill();
      rounded(ctx, ox + 20.6, 17.5 + bob - armSwing, 2.4, 4.5, 1.2);
      ctx.fill();
    }

    // Subtle outline on head & dress
    ctx.strokeStyle = 'rgba(43, 28, 23, 0.45)';
    ctx.lineWidth = 0.8;
    circle(ctx, ox + 16, 10.5 + bob, 5.8);
    ctx.stroke();

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.tileVillageDirt, 32, 32, drawVillageDirt);
  makeCanvas(scene, TEX.tileVillageTop, 32, 32, drawVillageTop);
  makeCanvas(scene, TEX.tileVillageOneway, 32, 32, drawVillageOneway);
  makeCanvas(scene, TEX.tileSpaceDirt, 32, 32, drawSpaceDirt);
  makeCanvas(scene, TEX.tileSpaceTop, 32, 32, drawSpaceTop);
  makeCanvas(scene, TEX.tileSpaceOneway, 32, 32, drawSpaceOneway);

  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.diamond, 24, 24, drawDiamond);
  makeCanvas(scene, TEX.checkpointOff, 32, 48, (ctx) => drawCheckpoint(ctx, false));
  makeCanvas(scene, TEX.checkpointOn, 32, 48, (ctx) => drawCheckpoint(ctx, true));
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);

  makeCanvas(scene, TEX.npc, 32, 32, (ctx) => drawHumanNpc(ctx, '#4ea8de', '#6c4327'));
  makeCanvas(scene, TEX.npcVillager, 32, 32, (ctx) => drawHumanNpc(ctx, '#e07a5f', '#5c3317'));
  makeCanvas(scene, TEX.npcCrew, 32, 32, (ctx) =>
    drawHumanNpc(ctx, '#e2e8f0', '#334155', '#f8fafc'),
  );
  makeCanvas(scene, TEX.npcOldMan, 32, 32, (ctx) =>
    drawHumanNpc(ctx, '#81b29a', '#d1d5db', undefined, true),
  );

  makeCanvas(scene, TEX.topDragon, 36, 36, drawTopDragon);
  makeCanvas(scene, TEX.swordSlash, 72, 28, drawSwordSlash);
  makeCanvas(scene, TEX.sword, 40, 16, drawSword);
  makeCanvas(scene, TEX.gravityGun, 32, 18, drawGravityGun);
  makeCanvas(scene, TEX.rocket, 48, 64, drawRocket);
  makeCanvas(scene, TEX.fireball, 16, 16, drawFireball);
  makeCanvas(scene, TEX.volcanoBall, 20, 20, drawVolcanoBall);
  makeCanvas(scene, TEX.spaceRock, 28, 28, drawSpaceRock);

  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, drawHero);
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  makeCanvas(scene, TEX.walker, 64, 32, (ctx) =>
    drawGreenSerpentSprite(ctx),
  );
  addStripFrames(scene, TEX.walker, 2, 32);

  makeCanvas(scene, TEX.purpleDragon, 64, 32, (ctx) =>
    drawDragonSprite(ctx, '#8f5cf7', '#d8b4fe', '#6d28d9', false),
  );
  addStripFrames(scene, TEX.purpleDragon, 2, 32);

  makeCanvas(scene, TEX.redDragon, 64, 32, (ctx) =>
    drawGreenSerpentSprite(ctx),
  );
  addStripFrames(scene, TEX.redDragon, 2, 32);

  makeCanvas(scene, TEX.voidDrone, 64, 32, drawVoidDrone);
  addStripFrames(scene, TEX.voidDrone, 2, 32);

  makeCanvas(scene, TEX.dragonBoss, 128, 64, drawDragonBoss);
  addStripFrames(scene, TEX.dragonBoss, 2, 64);

  makeCanvas(scene, TEX.volcanoMan, 128, 64, drawVolcanoMan);
  addStripFrames(scene, TEX.volcanoMan, 2, 64);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}