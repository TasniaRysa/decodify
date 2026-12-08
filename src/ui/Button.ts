import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';

export interface ButtonOptions {
  width?: number;
  height?: number;
  primary?: boolean;
  onClick: () => void;
}

/**
 * A small labelled button used by the menus. Box + text in a container, with
 * hover/press feedback. Nothing fancy — easy to restyle.
 */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private labelText: Phaser.GameObjects.Text;
  private normal: number;
  private hover: number;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, options: ButtonOptions) {
    super(scene, x, y);

    const width = options.width ?? 240;
    const height = options.height ?? 46;
    this.normal = options.primary ? 0x70432f : 0x1a2634;
    this.hover = options.primary ? 0x9b5b37 : 0x2b4053;

    this.bg = scene.add.rectangle(0, 0, width, height, this.normal, 1).setOrigin(0.5);
    this.bg.setStrokeStyle(1.5, options.primary ? 0xe8bd76 : 0x6c8496, options.primary ? 0.8 : 0.45);

    this.labelText = scene.add
      .text(0, 0, label, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: '#f4f8ff',
      })
      .setOrigin(0.5);

    this.add([this.bg, this.labelText]);
    this.setSize(width, height);
    this.setDepth(DEPTH.overlay);
    this.setInteractive({ useHandCursor: true });

    this.on('pointerover', () => {
      this.bg.setFillStyle(this.hover);
      this.bg.setStrokeStyle(2, 0xffdf9b, 0.96);
    });
    this.on('pointerout', () => {
      this.bg.setFillStyle(this.normal);
      this.bg.setStrokeStyle(1.5, options.primary ? 0xe8bd76 : 0x6c8496, options.primary ? 0.8 : 0.45);
    });
    this.on('pointerdown', () => {
      this.bg.setFillStyle(this.normal);
      options.onClick();
    });

    scene.add.existing(this);
  }

  setSelected(selected: boolean): void {
    this.bg.setFillStyle(selected ? this.hover : this.normal);
    this.bg.setStrokeStyle(selected ? 3 : 2, 0xffffff, selected ? 0.55 : 0.18);
  }
}
