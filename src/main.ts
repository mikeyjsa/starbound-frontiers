import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { MainMenuScene } from './scenes/MainMenuScene';
import { SpaceScene } from './scenes/SpaceScene';
import { StationScene } from './scenes/StationScene';
import { SurfaceScene } from './scenes/SurfaceScene';
import { Save } from './systems/SaveManager';
import { Missions } from './systems/MissionManager';
import { Inv } from './systems/InventoryManager';
import { Upgrades } from './systems/UpgradeManager';
import { Galaxy } from './systems/GalaxyManager';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#05070d',
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
  render: { antialias: true },
  scene: [BootScene, MainMenuScene, SpaceScene, StationScene, SurfaceScene],
});

// don't lose progress on tab close / reload mid-flight
window.addEventListener('beforeunload', () => {
  const space = game.scene.getScene('Space') as SpaceScene | null;
  if (space?.scene.isActive() || space?.scene.isPaused()) {
    space.player?.syncToSave();
    Save.save();
  }
});

// debug handle (mirrors bliksim's __BLIKSIM convention)
(window as any).__SF = { game, Save, Missions, Inv, Upgrades, Galaxy };
