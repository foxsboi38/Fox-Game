import Phaser from "phaser";
import { SiegeScene } from "./siege-scene";
import "./style.css";

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 450,
  height: 800,
  backgroundColor: "#071226",
  antialias: true,
  powerPreference: "low-power",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    pixelArt: false,
    roundPixels: true,
  },
  scene: [SiegeScene],
});
