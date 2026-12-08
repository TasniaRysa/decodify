
import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import {
  buildReactionContext,
  reactionPools,
  reactionThrottle,
} from '@/ai/reactions';
import type { CharacterVoice } from '@/ai/lines';
import {
  coachName,
  deathLog,
  hintCoach,
  shouldOfferHint,
  type DeathCause,
  type HintContext,
} from '@/ai/hints';
import type { Checkpoint } from '@/entities/Checkpoint';
import type { Coin } from '@/entities/Coin';
import type { Diamond } from '@/entities/Diamond';
import type { Enemy } from '@/entities/Enemy';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { EnemyProjectile } from '@/entities/Projectile';
import type { SpaceRock } from '@/entities/SpaceRock';
import type { Spring } from '@/entities/Spring';
import { DragonFlyby } from '@/entities/DragonFlyby';
import { DragonBoss } from '@/entities/bosses/DragonBoss';
import { VolcanoMan } from '@/entities/bosses/VolcanoMan';
import { getLevel, nextLevel } from '@/levels/worlds';
import { CheckpointSystem } from '@/systems/CheckpointSystem';
import { TOTAL_DIAMONDS, abilitiesForLevel } from '@/systems/EconomySystem';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { sound } from '@/systems/SoundManager';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, ReactionEventKind, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  diamonds: Phaser.Physics.Arcade.Group;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
  rocks: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  bosses: Phaser.Physics.Arcade.Group;
  projectiles: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
  /** Restarts and respawns skip the "how to clear this level" pop-up. */
  skipBriefing?: boolean;
}

export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  /** True while the pre-level instruction pop-up is open (the game is paused). */
  briefingOpen = false;

  private finished = false;
  private dying = false;
  /** Bumped on every create() so late AI tips from an old run are ignored. */
  private runToken = 0;
  private nextManualHintAt = 0;
  private tuning?: TuningPanel;
  private checkpointSystem = new CheckpointSystem();
  private startPos = { x: 64, y: 300 };
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  // Dragon flyby: only one appearance per run in Levels 1-1 and 1-2.
  private dragonFlybyTriggered = false;

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.dragonFlybyTriggered = false;
    this.platformPrev.clear();
    this.checkpointSystem.clear();
    gameState.startLevel(def.id);
    deathLog.startLevel(def.id);
    this.runToken += 1;
    this.nextManualHintAt = 0;
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE, def.theme);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      diamonds: this.physics.add.group({ allowGravity: false }),
      checkpoints: this.physics.add.staticGroup(),
      rocks: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      bosses: this.physics.add.group(),
      projectiles: this.physics.add.group({ allowGravity: false }),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    this.startPos = this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, this.startPos.x, this.startPos.y);

    this.setupCamera();
    this.setupCollisions();

    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      diamonds: gameState.diamonds,
      score: gameState.score,
    });
    bus.emit('boss:health', { visible: false, name: '', units: 0, maxUnits: 1 });

    this.bindKeys();
    this.triggerAiRefresh('level:start');

    // Show the "how to clear this level" pop-up before the player can move.
    this.briefingOpen = false;
    if (!data.skipBriefing) {
      this.briefingOpen = true;
      this.scene.launch(SCENES.BRIEFING, { levelId: def.id });
      this.scene.bringToTop(SCENES.BRIEFING);
      this.scene.pause();
    }

    this.events.once('shutdown', () => {
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
      this.input.keyboard?.removeAllListeners();
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    this.physics.world.gravity.y = TUNING.gravity;
    if (this.finished || this.dying) return;

    gameState.tickTime(delta);
    this.player.update(time, delta);
    this.carryRiders();

    // Trigger the one-time dragon flyby at 50% progress in Levels 1-1 and 1-2.
    this.checkDragonFlybyProgress();

    if (this.player.y > this.level.heightPx + 120) {
      this.triggerReaction('player:pit', this.player.x, this.player.y);
      this.respawnPlayer('pit');
    }
  }

  /**
   * Checks the player's horizontal progress through the level.
   * The dragon appears once when the player reaches the halfway point.
   */
  private checkDragonFlybyProgress(): void {
    if (this.dragonFlybyTriggered) return;

    if (this.levelDef.id !== '1-1' && this.levelDef.id !== '1-2') return;

    const levelEndX = this.level.widthPx;
    const halfwayX = this.startPos.x + (levelEndX - this.startPos.x) * 0.5;

    if (this.player.x < halfwayX) return;

    this.dragonFlybyTriggered = true;
    this.triggerDragonFlyby();
  }

  /**
   * Creates the visual flyby and displays the dragon's tantrum dialogue
   * through the existing HUD speech bubble.
   */
  private triggerDragonFlyby(): void {
    new DragonFlyby(this);

    bus.emit('topdragon:speak', {
      line: "YOU THINK YOU CAN JUST WALK AWAY?! THIS VILLAGE IS MINE!",
      mood: 'taunt',
    });
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.collider(this.groups.bosses, this.level.solids);
    this.physics.add.collider(this.groups.bosses, this.level.oneways);

    this.physics.add.collider(this.groups.rocks, this.level.solids, (rockObj) => {
      const rock = rockObj as SpaceRock;
      if (rock.isThrown()) {
        this.burstEffect(rock.x, rock.y, 0x94a3b8, 6);
        rock.shatter();
      }
    });

    this.physics.add.collider(this.groups.projectiles, this.level.solids, (projObj) => {
      const proj = projObj as EnemyProjectile;
      if (proj.active) {
        this.burstEffect(proj.x, proj.y, 0xff7b3b, 4);
        proj.destroy();
      }
    });

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.diamonds, (_p, object) => {
      this.handleDiamond(object as Diamond);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      this.handleCheckpoint(object as Checkpoint);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.bosses, (_p, object) => {
      this.handleBossTouch(object as DragonBoss | VolcanoMan);
    });

    this.physics.add.overlap(this.player, this.groups.projectiles, (_p, object) => {
      this.handleProjectileHit(object as EnemyProjectile);
    });

    this.physics.add.overlap(this.groups.rocks, this.groups.enemies, (rockObj, enemyObj) => {
      this.handleRockHitsEnemy(rockObj as SpaceRock, enemyObj as Enemy);
    });

    this.physics.add.overlap(this.groups.rocks, this.groups.bosses, (rockObj, bossObj) => {
      this.handleRockHitsBoss(rockObj as SpaceRock, bossObj as DragonBoss | VolcanoMan);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.triggerReaction('player:death', this.player.x, this.player.y);
      this.respawnPlayer('spikes');
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        if (!this.level.goal?.locked) this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    // Test shortcut: unlock only the next level without completing this one.
    this.input.keyboard?.on('keydown-U', () => {
      const next = nextLevel(this.levelDef.id);
      if (!next) {
        bus.emit('toast', { text: 'This is the final level.' });
        return;
      }
      save.unlock(next.id);
      bus.emit('toast', { text: `TEST UNLOCK: ${next.id} is now unlocked. Return to Level Select to play it.` });
    });

    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished && !this.briefingOpen) {
        this.checkpointSystem.clear();
        this.scene.restart({ levelId: this.levelDef.id, skipBriefing: true });
      }
    });
    this.input.keyboard?.on('keydown-H', () => {
      if (this.finished || this.dying || this.briefingOpen) return;
      if (this.time.now < this.nextManualHintAt) return;
      this.nextManualHintAt = this.time.now + 3000;
      this.offerHint(deathLog.topCause() ?? 'unknown');
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- combat & tools */

  resolveSwordSwing(px: number, py: number, halfW: number, halfH: number, time: number): void {
    for (const child of [...this.groups.enemies.getChildren()]) {
      const enemy = child as Enemy;
      if (!enemy.alive || !enemy.swordVulnerable) continue;
      if (Math.abs(enemy.x - px) <= halfW && Math.abs(enemy.y - py) <= halfH) {
        const killed = enemy.damage(1);
        sound.playHit();
        this.burstEffect(enemy.x, enemy.y, 0xff9f1c, 8);
        if (killed) {
          gameState.addScore(enemy.points);
          this.cameras.main.shake(70, 0.0035);
          this.triggerReaction('enemy:killed', enemy.x, enemy.y);
        }
      }
    }

    for (const child of [...this.groups.bosses.getChildren()]) {
      if (child instanceof DragonBoss && child.alive) {
        if (Math.abs(child.x - px) <= halfW + 24 && Math.abs(child.y - py) <= halfH + 20) {
          if (child.takeSwordHit(px, time)) {
            this.burstEffect(child.x, child.y, 0xffd166, 12);
            this.cameras.main.shake(110, 0.006);
            this.triggerReaction('boss:hit', child.x, child.y);
          }
        }
      }
    }
  }

  findNearestReadyRock(px: number, py: number, maxDistance: number): SpaceRock | null {
    let best: SpaceRock | null = null;
    let bestDist = maxDistance;
    for (const child of this.groups.rocks.getChildren()) {
      const rock = child as SpaceRock;
      if (!rock.isReady()) continue;
      const d = Phaser.Math.Distance.Between(px, py, rock.x, rock.y);
      if (d <= bestDist) {
        bestDist = d;
        best = rock;
      }
    }
    return best;
  }

  unlockBossGoal(): void {
    this.level.goal?.setLocked(false);
    if (this.level.goal) {
      this.burstEffect(this.level.goal.x, this.level.goal.y - 40, 0x7ef2d0, 22);
    }
  }

  /* ------------------------------------------------------- interactions */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    gameState.addCoin();
    sound.playCoin();
    this.burstEffect(coin.x, coin.y, 0xffd166, 6);
  }

  private handleDiamond(diamond: Diamond): void {
    if (!diamond.collect()) return;
    const isNew = gameState.collectDiamond(this.levelDef.id);
    sound.playDiamond();
    this.burstEffect(diamond.x, diamond.y, 0x7dd3fc, 16);
    bus.emit('toast', {
      text: isNew
        ? `Diamond found! (${gameState.diamonds}/${TOTAL_DIAMONDS})`
        : `Diamond sparkling! (${gameState.diamonds}/${TOTAL_DIAMONDS})`,
    });
    this.triggerReaction('diamond:collected', diamond.x, diamond.y);
  }

  private handleCheckpoint(cp: Checkpoint): void {
    if (!cp.activate()) return;
    this.checkpointSystem.activate(cp.cpId, cp.x, cp.y - 20);
    sound.playCheckpointChime();
    this.burstEffect(cp.x, cp.y - 24, 0x2ec4b6, 10);
    bus.emit('toast', { text: 'Checkpoint activated!' });
    this.triggerReaction('checkpoint:crossed', cp.x, cp.y);
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;
    const stomping =
      enemy.stompable && player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (stomping) {
      enemy.kill();
      player.bounce();
      sound.playHit();
      gameState.addScore(enemy.points);
      this.burstEffect(enemy.x, enemy.y, 0x9a6cff, 8);
      this.cameras.main.shake(70, 0.0035);
      this.triggerReaction('enemy:killed', enemy.x, enemy.y);
      return;
    }

    this.hurtPlayerFrom(enemy.x, 'enemy');
  }

  private handleBossTouch(boss: DragonBoss | VolcanoMan): void {
    if (!boss.alive) return;
    this.hurtPlayerFrom(boss.x, 'boss');
  }

  private handleProjectileHit(proj: EnemyProjectile): void {
    if (!proj.active || this.player.dead) return;
    const kind = proj.kind;
    const px = proj.x;
    proj.destroy();

    if (this.player.isInvulnerable(this.time.now)) return;

    if (kind === 'fire') {
      const res = gameState.hitByFire();
      this.burstEffect(this.player.x, this.player.y, 0xff7b3b, 6);
      if (res.heartLost) {
        sound.playHurt();
        this.player.hurt(px, this.time.now);
        this.cameras.main.shake(120, 0.006);
        this.triggerReaction('player:damaged', this.player.x, this.player.y);
        if (!res.alive) this.respawnPlayer('fire');
      } else {
        bus.emit('toast', { text: `Singed by dragon fire! (${gameState.fireHits}/3)` });
      }
      return;
    }

    this.hurtPlayerFrom(px, 'projectile');
  }

  private handleRockHitsEnemy(rock: SpaceRock, enemy: Enemy): void {
    if (!rock.isThrown() || !enemy.alive || !enemy.rockVulnerable) return;
    rock.shatter();
    sound.playHit();
    this.burstEffect(enemy.x, enemy.y, 0x64dfdf, 10);
    const killed = enemy.damage(1);
    if (killed) {
      gameState.addScore(enemy.points);
      this.cameras.main.shake(80, 0.004);
      this.triggerReaction('enemy:killed', enemy.x, enemy.y);
    }
  }

  private handleRockHitsBoss(rock: SpaceRock, boss: DragonBoss | VolcanoMan): void {
    if (!rock.isThrown() || !boss.alive) return;
    if (boss instanceof VolcanoMan) {
      rock.shatter();
      boss.takeRockHit(this.time.now);
      this.burstEffect(boss.x, boss.y, 0xff9f1c, 12);
      this.triggerReaction('boss:hit', boss.x, boss.y);
    }
  }

  private hurtPlayerFrom(sourceX: number, cause: DeathCause = 'unknown'): void {
    if (!this.player.hurt(sourceX, this.time.now)) return;
    sound.playHurt();
    this.burstEffect(this.player.x, this.player.y, 0xff6b6b, 6);
    this.cameras.main.shake(120, 0.006);

    const alive = gameState.loseLife();
    this.triggerReaction('player:damaged', this.player.x, this.player.y);
    if (!alive) {
      this.triggerReaction('player:death', this.player.x, this.player.y);
      this.respawnPlayer(cause);
    }
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    sound.playSpring();
    this.burstEffect(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /* ------------------------------------------------------------- respawn & state */

  /**
   * Checkpoint respawn (no game-over screen, so the game never softlocks).
   * Resets player hearts to 3, fire counter to 0, adds 1 death, and resets
   * active boss health.
   */
  private respawnPlayer(cause: DeathCause = 'unknown'): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    sound.playHurt();
    this.player.kill();
    gameState.recordRespawn();
    deathLog.record(this.levelDef.id, cause);
    this.cameras.main.shake(140, 0.009);

    // AI Coach: after repeated deaths, give a tip about how the player keeps dying.
    if (shouldOfferHint(gameState.levelDeaths)) this.offerHint(cause);

    // Trigger AI refresh after every 3rd death in the same level
    if (gameState.levelDeaths > 0 && gameState.levelDeaths % 3 === 0) {
      this.triggerAiRefresh('player:death');
    }

    this.time.delayedCall(620, () => {
      if (!this.scene.isActive() || this.finished) return;

      // Clear active projectiles
      for (const p of [...this.groups.projectiles.getChildren()]) {
        (p as EnemyProjectile).destroy();
      }
      // Reset boss health & position on respawn
      for (const b of this.groups.bosses.getChildren()) {
        if (b instanceof DragonBoss || b instanceof VolcanoMan) b.resetBoss();
      }

      const pt = this.checkpointSystem.getRespawnPoint(this.startPos);
      this.player.dead = false;
      this.player.setAlpha(1);
      this.player.clearInvulnerability();
      this.player.body.checkCollision.none = false;
      this.player.body.setAllowGravity(true);
      this.player.body.reset(pt.x, pt.y);
      this.player.play('player-idle');
      this.dying = false;
      this.burstEffect(pt.x, pt.y, 0x7ef2d0, 8);
    });
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    sound.playLevelComplete();
    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
    });

    const next = nextLevel(this.levelDef.id);
    // Level 2-1 is unlocked by buying the rocket in RocketShopScene (unless U already unlocked it)
    if (next && next.id !== '2-1') {
      save.unlock(next.id);
    }

    this.triggerReaction('level:complete', this.player.x, this.player.y);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.burstEffect(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(650, () => this.finishRun());
  }

  private finishRun(): void {
    const result: RunResult = {
      outcome: 'complete',
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: gameState.lives,
      timeMs: gameState.runTimeMs,
      deaths: gameState.deaths,
      diamonds: gameState.diamonds,
      perfectRestore: gameState.diamonds >= TOTAL_DIAMONDS,
    };

    this.scene.stop(SCENES.HUD);

    // Level 5 (2-2) immediately plays the Ending cutscene, then Result screen
    if (this.levelDef.id === '2-2') {
      this.scene.start(SCENES.ENDING, result);
      return;
    }

    // Clearing World 1 plays its ending scene before the results.
    if (this.levelDef.id === '1-3') {
      this.scene.start(SCENES.STORY, { beat: 'dragons', next: SCENES.RESULT, nextData: result });
      return;
    }

    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying || this.briefingOpen) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* ------------------------------------------------ reactions & AI */

  private triggerReaction(kind: ReactionEventKind, x: number, y: number): void {
    const isGood =
      kind === 'enemy:killed' ||
      kind === 'boss:hit' ||
      kind === 'diamond:collected' ||
      kind === 'checkpoint:crossed' ||
      kind === 'level:complete';

    const mood = isGood ? 'cheer' : 'boo';
    const allScreen = kind === 'level:complete';

    for (const child of this.groups.npcs.getChildren()) {
      const npc = child as Npc;
      if (allScreen || Phaser.Math.Distance.Between(x, y, npc.x, npc.y) < 360) {
        npc.react(mood, this.time.now, allScreen);
      }
    }

    if (kind === 'diamond:collected') {
      bus.emit('topdragon:speak', {
        line: reactionPools.nextTopDragonLine('grumble'),
        mood: 'grumble',
      });
    } else if (!isGood) {
      bus.emit('topdragon:speak', {
        line: reactionPools.nextTopDragonLine('taunt'),
        mood: 'taunt',
      });
    }
  }

  /**
   * AI Coach: show a tip tailored to why the player keeps dying.
   * Fire-and-forget. A hand-written tip appears if the model is slow or offline.
   */
  private offerHint(cause: DeathCause): void {
    const expectedLevelId = this.levelDef.id;
    const token = this.runToken;
    const world = this.levelDef.world;
    const abilities = abilitiesForLevel(expectedLevelId);

    const ctx: HintContext = {
      levelId: expectedLevelId,
      levelName: this.levelDef.name,
      world,
      abilities: { sword: abilities.sword, gravityGun: abilities.gravityGun },
      levelHint: this.levelDef.hint,
      cause,
      levelDeaths: gameState.levelDeaths,
      causeCount: deathLog.count(cause),
      hearts: gameState.lives,
    };

    void hintCoach.getHint(ctx, Date.now()).then((result) => {
      // Give the respawn animation a moment before the tip appears.
      this.time.delayedCall(700, () => {
        if (!this.scene.isActive() || this.runToken !== token || this.finished) return;
        if (this.levelDef?.id !== expectedLevelId) return;
        bus.emit('toast', { text: `${coachName(world)}: ${result.text}` });
      });
    });
  }

  private triggerAiRefresh(lastEvent: ReactionEventKind | 'level:start'): void {
    const expectedLevelId = this.levelDef.id;
    const isSpace = this.levelDef.world === 2;
    const npcVoice: CharacterVoice = isSpace ? 'crew' : 'villager';
    const context = buildReactionContext({
      levelId: expectedLevelId,
      levelDeaths: gameState.levelDeaths,
      totalDeaths: gameState.deaths,
      hearts: gameState.lives,
      diamonds: gameState.diamonds,
      coins: gameState.coins,
      elapsedMs: gameState.runTimeMs,
      lastEvent,
    });

    const nowMs = Date.now();
    // Fire-and-forget: never awaited in the game loop
    void reactionThrottle
      .requestPool(nowMs, npcVoice, lastEvent === 'player:death' ? 'boo' : 'cheer', context)
      .then((lines) => {
        if (!lines || !this.scene.isActive() || this.levelDef?.id !== expectedLevelId) return;
        const mood = lastEvent === 'player:death' ? 'boo' : 'cheer';
        for (const child of this.groups.npcs.getChildren()) {
          (child as Npc).setLines(lines, mood);
        }
        // Also refresh top dragon taunt pool when live
        reactionPools.setTopDragonLines('taunt', lines.map((l) => `Dragon: ${l}`).slice(0, 4));
      });
  }

  /* -------------------------------------------------------- platform ride */

  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  burstEffect(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
