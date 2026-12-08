import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TEX } from '@/core/textures';
import { ROCKET_PRICE, canAffordRocket } from '@/systems/EconomySystem';
import { save } from '@/systems/SaveManager';
import { sound } from '@/systems/SoundManager';
import { Button } from '@/ui/Button';

/**
 * Dimensional Rocket Shop after defeating the Dragon Boss (Level 1-3).
 * - Rocket costs 30 coins.
 * - Buying deducts 30 coins, unlocks Level 2-1, and launches RocketTravelScene.
 * - If wallet < 30, tells the player how many more coins are needed and
 *   returns cleanly to Level Select (Levels 1-3 can be replayed for coins).
 */
export class RocketShopScene extends Phaser.Scene {
  constructor() {
    super(SCENES.ROCKET_SHOP);
  }

  create(): void {
    const wallet = save.walletCoins();
    const affordable = canAffordRocket(wallet);
    const needed = Math.max(0, ROCKET_PRICE - wallet);

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x10172a)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    this.add
      .text(GAME.WIDTH / 2, 72, 'DIMENSIONAL ROCKET SHOP', {
        fontFamily: GAME.FONT,
        fontSize: '40px',
        fontStyle: 'bold',
        color: '#ffd166',
        stroke: '#0b1220',
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const rocket = this.add
      .image(GAME.WIDTH / 2, 182, TEX.rocket)
      .setScale(2.1)
      .setDepth(DEPTH.overlay);
    this.tweens.add({
      targets: rocket,
      y: 172,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.add
      .text(
        GAME.WIDTH / 2,
        276,
        `Rocket Price: ${ROCKET_PRICE} coins     ·     Your Wallet: ${wallet} coins`,
        {
          fontFamily: GAME.MONO,
          fontSize: '18px',
          color: '#eaf3ff',
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    if (affordable) {
      this.add
        .text(
          GAME.WIDTH / 2,
          318,
          'You have enough coins! Launch into Outer Space (World 2) to face Volcano-man.',
          {
            fontFamily: GAME.FONT,
            fontSize: '17px',
            color: '#b7f0c8',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);

      new Button(this, GAME.WIDTH / 2, 390, `Buy Rocket (${ROCKET_PRICE} coins) & Launch`, {
        primary: true,
        onClick: () => this.purchase(),
      });
      new Button(this, GAME.WIDTH / 2, 448, 'Back to Level Select', {
        onClick: () => this.scene.start(SCENES.LEVEL_SELECT),
      });
    } else {
      this.add
        .text(
          GAME.WIDTH / 2,
          318,
          `You need ${needed} more coin${needed === 1 ? '' : 's'}! Replay Levels 1-1 to 1-3 to gather more.`,
          {
            fontFamily: GAME.FONT,
            fontSize: '17px',
            color: '#ffb4b4',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);

      new Button(this, GAME.WIDTH / 2, 398, 'Return to Level Select', {
        primary: true,
        onClick: () => this.scene.start(SCENES.LEVEL_SELECT),
      });
    }

    const onEnter = () => {
      if (affordable) this.purchase();
      else this.scene.start(SCENES.LEVEL_SELECT);
    };
    const onEsc = () => this.scene.start(SCENES.LEVEL_SELECT);

    this.input.keyboard?.on('keydown-ENTER', onEnter);
    this.input.keyboard?.on('keydown-ESC', onEsc);

    this.events.once('shutdown', () => {
      this.input.keyboard?.off('keydown-ENTER', onEnter);
      this.input.keyboard?.off('keydown-ESC', onEsc);
    });
  }

  private purchase(): void {
    const res = save.spendForRocket();
    if (!res.purchased) return;
    save.unlock('2-1');
    sound.playRocketLaunch();
    this.scene.start(SCENES.ROCKET_TRAVEL);
  }
}
