import { registerEntity } from '@/core/Registry';
import { TEX } from '@/core/textures';
import { Checkpoint } from '@/entities/Checkpoint';
import { Coin } from '@/entities/Coin';
import { Diamond } from '@/entities/Diamond';
import { Goal } from '@/entities/Goal';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { SpaceRock } from '@/entities/SpaceRock';
import { DragonBoss } from '@/entities/bosses/DragonBoss';
import { VolcanoMan } from '@/entities/bosses/VolcanoMan';
import { PurpleDragon } from '@/entities/enemies/PurpleDragon';
import { RedDragon } from '@/entities/enemies/RedDragon';
import { VoidDrone } from '@/entities/enemies/VoidDrone';
import { Walker } from '@/entities/enemies/Walker';

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y, Boolean(spec.locked)));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
    voice: 'villager',
  });
});

/* ----------------------------------------------------- Decodify entities */

registerEntity('checkpoint', (scene, spec) => {
  return new Checkpoint(
    scene,
    spec.x,
    spec.y,
    typeof spec.id === 'string' ? spec.id : undefined,
  );
});

registerEntity('diamond', (scene, spec) => new Diamond(scene, spec.x, spec.y));

registerEntity('spaceRock', (scene, spec) => new SpaceRock(scene, spec.x, spec.y));

registerEntity('enemy.purpleDragon', (scene, spec) => new PurpleDragon(scene, spec.x, spec.y));

registerEntity('enemy.redDragon', (scene, spec) => new RedDragon(scene, spec.x, spec.y));

registerEntity('enemy.voidDrone', (scene, spec) => new VoidDrone(scene, spec.x, spec.y));

registerEntity('boss.dragon', (scene, spec) => new DragonBoss(scene, spec.x, spec.y));

registerEntity('boss.volcanoMan', (scene, spec) => new VolcanoMan(scene, spec.x, spec.y));

registerEntity('npc.villager', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Villager'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    texture: typeof spec.texture === 'string' ? spec.texture : TEX.npcVillager,
    voice: 'villager',
  });
});

registerEntity('npc.crew', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Crew'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    texture: typeof spec.texture === 'string' ? spec.texture : TEX.npcCrew,
    voice: 'crew',
  });
});

registerEntity('npc.oldMan', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Elder'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    texture: typeof spec.texture === 'string' ? spec.texture : TEX.npcOldMan,
    voice: 'oldMan',
  });
});
