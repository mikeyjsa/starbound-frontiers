import Phaser from 'phaser';
import { $, show, hide } from '../ui/dom';
import { Save } from '../systems/SaveManager';
import { Upgrades } from '../systems/UpgradeManager';

export class MainMenuScene extends Phaser.Scene {
  private stars0!: Phaser.GameObjects.TileSprite;
  private stars1!: Phaser.GameObjects.TileSprite;

  constructor() { super('Menu'); }

  create() {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#05070d');

    // drifting starfield behind the DOM menu
    this.add.image(width * 0.75, height * 0.3, 'nebula').setScale(3.4).setTint(0x1c4a5e).setAlpha(0.8);
    this.add.image(width * 0.2, height * 0.85, 'nebula').setScale(2.8).setTint(0x3d2c5e).setAlpha(0.7);
    this.stars0 = this.add.tileSprite(0, 0, width, height, 'stars0').setOrigin(0);
    this.stars1 = this.add.tileSprite(0, 0, width, height, 'stars1').setOrigin(0);

    // a lone ship drifting through the title screen
    const hd = this.textures.exists('ship_hd');
    const ship = this.add.image(-80, height * 0.62, hd ? 'ship_hd' : 'ship')
      .setScale(hd ? 0.38 : 1.4).setAlpha(0.9);
    this.tweens.add({
      targets: ship, x: width + 120, y: height * 0.55,
      duration: 26000, repeat: -1,
      onRepeat: () => ship.setY(height * (0.3 + Math.random() * 0.5)),
    });

    show('#menu');
    const btnContinue = $('#btn-continue') as HTMLButtonElement;
    btnContinue.style.display = Save.hasSave() ? '' : 'none';

    const start = () => {
      hide('#menu');
      Upgrades.markDirty();
      this.scene.start('Space');
    };

    btnContinue.onclick = () => {
      Save.load();
      start();
    };
    ($('#btn-new') as HTMLButtonElement).onclick = () => {
      Save.reset();
      start();
    };

    // manual save slots
    const slotBox = $('#menu-slots');
    const slots = Save.slots().filter(s => s.exists);
    slotBox.innerHTML = slots.length === 0 ? '' : '<div class="menu-slots-label">SHIP\'S LOG</div>' +
      slots.map(s => {
        const d = new Date(s.savedAt!);
        return `<button class="btn small" data-slot="${s.slot}">
          SLOT ${s.slot} — ${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          · ${(s.system ?? 'zerath').toUpperCase()}</button>`;
      }).join('');
    slotBox.querySelectorAll<HTMLButtonElement>('button[data-slot]').forEach(btn => {
      btn.onclick = () => {
        if (Save.loadSlot(Number(btn.dataset.slot))) start();
      };
    });

    this.scale.on('resize', (gs: Phaser.Structs.Size) => {
      this.stars0?.setSize(gs.width, gs.height);
      this.stars1?.setSize(gs.width, gs.height);
    });
  }

  update(_t: number, dtMs: number) {
    const dt = dtMs / 1000;
    this.stars0.tilePositionX += 6 * dt;
    this.stars1.tilePositionX += 14 * dt;
  }
}
