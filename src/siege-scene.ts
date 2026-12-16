import Phaser from "phaser";

const WIDTH = 450;
const HEIGHT = 800;
const LAUNCH_X = WIDTH / 2;
const LAUNCH_Y = 706;
const MAX_PROJECTILES = 48;
const MAX_PARTICLES = 150;
const MAX_CRYSTALS = 55;
const COLUMNS = 6;

type GameState = "menu" | "playing" | "paused" | "gameover";

interface Projectile {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  trail: number;
}

interface Crystal {
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  hue: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: number;
  size: number;
}

interface Pickup {
  active: boolean;
  x: number;
  y: number;
  phase: number;
}

export class SiegeScene extends Phaser.Scene {
  private background!: Phaser.GameObjects.Graphics;
  private drawLayer!: Phaser.GameObjects.Graphics;
  private status: GameState = "menu";
  private score = 0;
  private highScore = 0;
  private wave = 1;
  private combo = 0;
  private volleySize = 4;
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private crystals: Crystal[] = [];
  private pickups: Pickup[] = [];
  private crystalLabels: Phaser.GameObjects.Text[] = [];
  private scoreLabel!: Phaser.GameObjects.Text;
  private waveLabel!: Phaser.GameObjects.Text;
  private bestLabel!: Phaser.GameObjects.Text;
  private volleyLabel!: Phaser.GameObjects.Text;
  private promptLabel!: Phaser.GameObjects.Text;
  private titleLabel!: Phaser.GameObjects.Text;
  private buttonLabel!: Phaser.GameObjects.Text;
  private pauseLabel!: Phaser.GameObjects.Text;
  private aiming = false;
  private aimX = LAUNCH_X;
  private aimY = 280;
  private volleyActive = false;
  private shotsRemaining = 0;
  private launchDelay = 0;
  private particleCursor = 0;

  constructor() {
    super("siege");
  }

  preload(): void {
    this.load.image("backdrop", "assets/frozen-siege-bg.png");
  }

  create(): void {
    this.projectiles = Array.from({ length: MAX_PROJECTILES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      trail: 0,
    }));
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      color: 0xffffff,
      size: 2,
    }));

    this.background = this.add.graphics().setDepth(0);
    this.drawFallbackBackground();
    this.add.image(WIDTH / 2, HEIGHT / 2, "backdrop")
      .setDisplaySize(WIDTH, HEIGHT)
      .setAlpha(0.34)
      .setDepth(1);
    this.drawLayer = this.add.graphics().setDepth(2);
    this.createHud();
    this.loadBestScore();
    this.setState("menu");

    this.input.keyboard?.addCapture([
      Phaser.Input.Keyboard.KeyCodes.SPACE,
      Phaser.Input.Keyboard.KeyCodes.LEFT,
      Phaser.Input.Keyboard.KeyCodes.RIGHT,
      Phaser.Input.Keyboard.KeyCodes.UP,
      Phaser.Input.Keyboard.KeyCodes.DOWN,
    ]);
    this.input.keyboard?.on("keydown-ENTER", this.onEnter, this);
    this.input.keyboard?.on("keydown-SPACE", this.onSpace, this);
    this.input.keyboard?.on("keydown-LEFT", () => this.moveAim(-1, 0), this);
    this.input.keyboard?.on("keydown-RIGHT", () => this.moveAim(1, 0), this);
    this.input.keyboard?.on("keydown-UP", () => this.moveAim(0, -1), this);
    this.input.keyboard?.on("keydown-DOWN", () => this.moveAim(0, 1), this);
    this.input.keyboard?.on("keydown-P", this.onPause, this);
    this.input.keyboard?.on("keydown-R", this.onRestart, this);
  }

  update(_time: number, delta: number): void {
    const elapsed = Math.min(delta, 34) / 1000;

    if (this.status === "playing") {
      this.updateProjectiles(elapsed);
      this.updateParticles(elapsed);
      this.updateVolley(elapsed);
      this.updatePickups(elapsed);
    } else {
      this.updateParticles(elapsed);
    }

    this.drawLayer.clear();
    this.drawCrystals();
    this.drawPickups();
    this.drawProjectiles();
    this.drawParticles();
    this.drawShrine();
    if (this.status === "playing" && this.aiming) this.drawTrajectory();
    this.drawControls();
  }

  private createHud(): void {
    const common = {
      fontFamily: "system-ui, sans-serif",
      color: "#fff2d6",
      stroke: "#10192a",
      strokeThickness: 4,
    };
    this.scoreLabel = this.add.text(22, 24, "", { ...common, fontSize: "18px", fontStyle: "bold" })
      .setDepth(4);
    this.waveLabel = this.add.text(WIDTH / 2, 26, "", { ...common, fontSize: "17px", fontStyle: "bold" })
      .setOrigin(0.5, 0)
      .setDepth(4);
    this.bestLabel = this.add.text(22, 51, "", { ...common, fontSize: "13px", color: "#d8eaff" })
      .setDepth(4);
    this.volleyLabel = this.add.text(WIDTH - 22, 52, "", { ...common, fontSize: "13px", color: "#ffd587" })
      .setOrigin(1, 0)
      .setDepth(4);
    this.promptLabel = this.add.text(WIDTH / 2, 752, "", {
      ...common,
      fontSize: "13px",
      color: "#e5f1ff",
      align: "center",
      wordWrap: { width: 390 },
    }).setOrigin(0.5).setDepth(4);
    this.titleLabel = this.add.text(WIDTH / 2, 170, "", {
      ...common,
      fontSize: "30px",
      fontStyle: "bold",
      align: "center",
      lineSpacing: 4,
    }).setOrigin(0.5).setDepth(5);
    this.buttonLabel = this.add.text(WIDTH / 2, 496, "", {
      ...common,
      fontSize: "18px",
      fontStyle: "bold",
      align: "center",
    }).setOrigin(0.5).setDepth(5);
    this.pauseLabel = this.add.text(WIDTH - 22, 28, "P: PAUSE", {
      ...common,
      fontSize: "12px",
      fontStyle: "bold",
    }).setOrigin(1, 0).setDepth(5);

    for (let i = 0; i < MAX_CRYSTALS; i++) {
      this.crystalLabels.push(this.add.text(0, 0, "", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "13px",
        fontStyle: "bold",
        color: "#f7fcff",
        stroke: "#174263",
        strokeThickness: 3,
      }).setOrigin(0.5).setDepth(4).setVisible(false));
    }
  }

  private drawFallbackBackground(): void {
    this.background.fillStyle(0x0b1930, 1).fillRect(0, 0, WIDTH, HEIGHT);
    this.background.fillStyle(0x163754, 0.55);
    this.background.fillPoints([
      new Phaser.Geom.Point(0, 230),
      new Phaser.Geom.Point(90, 165),
      new Phaser.Geom.Point(180, 238),
      new Phaser.Geom.Point(300, 150),
      new Phaser.Geom.Point(450, 238),
      new Phaser.Geom.Point(450, 800),
      new Phaser.Geom.Point(0, 800),
    ], true);
    this.background.fillStyle(0x132c47, 0.72);
    this.background.fillPoints([
      new Phaser.Geom.Point(0, 360),
      new Phaser.Geom.Point(110, 278),
      new Phaser.Geom.Point(220, 350),
      new Phaser.Geom.Point(350, 272),
      new Phaser.Geom.Point(450, 345),
      new Phaser.Geom.Point(450, 800),
      new Phaser.Geom.Point(0, 800),
    ], true);
    for (let i = 0; i < 38; i++) {
      const x = (i * 83 + 31) % WIDTH;
      const y = (i * 137 + 19) % 600;
      this.background.fillStyle(i % 3 === 0 ? 0x9ddfff : 0xffffff, i % 3 === 0 ? 0.55 : 0.3);
      this.background.fillCircle(x, y, i % 5 === 0 ? 1.8 : 1);
    }
    this.background.lineStyle(1, 0x91c9ef, 0.18).strokeRect(16, 94, WIDTH - 32, 616);
    this.background.lineStyle(3, 0x7abde6, 0.34).strokeRect(20, 98, WIDTH - 40, 608);
  }

  private setState(state: GameState): void {
    this.status = state;
    this.aiming = false;
    this.titleLabel.setVisible(state !== "playing");
    this.buttonLabel.setVisible(state !== "playing");
    this.pauseLabel.setVisible(state === "playing");
    this.promptLabel.setVisible(state === "playing");

    if (state === "menu") {
      this.titleLabel.setText("FIRE FOX\nVS ICE WOLF");
      this.titleLabel.setY(180);
      this.buttonLabel.setText("PRESS ENTER\nTO START");
      this.buttonLabel.setY(500);
      this.promptLabel.setText("ARROWS TO AIM  •  SPACE TO FIRE");
    } else if (state === "paused") {
      this.titleLabel.setText("SIEGE PAUSED");
      this.titleLabel.setY(330);
      this.buttonLabel.setText("P OR ENTER\nTO RESUME");
      this.buttonLabel.setY(430);
    } else if (state === "gameover") {
      this.titleLabel.setText("THE FORTRESS\nHAS FALLEN");
      this.titleLabel.setY(322);
      this.buttonLabel.setText("ENTER OR R\nTO PLAY AGAIN");
      this.buttonLabel.setY(456);
    }
  }

  private startGame(): void {
    this.score = 0;
    this.wave = 1;
    this.combo = 0;
    this.volleySize = 4;
    this.shotsRemaining = 0;
    this.volleyActive = false;
    this.launchDelay = 0;
    this.crystals.length = 0;
    this.pickups.length = 0;
    for (const projectile of this.projectiles) projectile.active = false;
    for (const particle of this.particles) particle.active = false;
    this.spawnWave();
    this.setState("playing");
    this.refreshHud();
  }

  private onEnter(): void {
    if (this.status === "menu" || this.status === "gameover") this.startGame();
    else if (this.status === "paused") this.setState("playing");
  }

  private onSpace(): void {
    if (this.status === "playing" && !this.volleyActive) this.fireVolley();
  }

  private moveAim(dx: number, dy: number): void {
    if (this.status !== "playing" || this.volleyActive) return;
    this.setAim(this.aimX + dx * 18, this.aimY + dy * 18);
    this.aiming = true;
  }

  private onPause(): void {
    if (this.status === "playing") this.setState("paused");
    else if (this.status === "paused") this.setState("playing");
  }

  private onRestart(): void {
    if (this.status !== "menu") this.startGame();
  }

  private setAim(x: number, y: number): void {
    this.aimX = Phaser.Math.Clamp(x, 12, WIDTH - 12);
    this.aimY = Phaser.Math.Clamp(y, 112, LAUNCH_Y - 206);
  }

  private fireVolley(): void {
    if (this.status !== "playing" || this.volleyActive) return;
    if (this.aimY >= LAUNCH_Y - 30) this.aimY = 280;
    this.volleyActive = true;
    this.shotsRemaining = this.volleySize;
    this.launchDelay = 0;
    this.aiming = false;
  }

  private updateVolley(delta: number): void {
    if (!this.volleyActive) return;
    this.launchDelay -= delta;
    if (this.shotsRemaining > 0 && this.launchDelay <= 0) {
      this.launchProjectile();
      this.shotsRemaining--;
      this.launchDelay = 0.11;
    }
    let activeProjectile = false;
    for (const projectile of this.projectiles) {
      if (projectile.active) {
        activeProjectile = true;
        break;
      }
    }
    if (this.shotsRemaining === 0 && !activeProjectile) {
      this.volleyActive = false;
      this.advanceWave();
    }
  }

  private launchProjectile(): void {
    const projectile = this.projectiles.find((item) => !item.active);
    if (!projectile) return;
    const spread = (this.volleySize - this.shotsRemaining - (this.volleySize - 1) / 2) * 0.022;
    const angle = Math.atan2(this.aimY - LAUNCH_Y, this.aimX - LAUNCH_X) + spread;
    const speed = 485;
    projectile.active = true;
    projectile.x = LAUNCH_X;
    projectile.y = LAUNCH_Y;
    projectile.vx = Math.cos(angle) * speed;
    projectile.vy = Math.sin(angle) * speed;
    projectile.trail = 0;
    this.burst(LAUNCH_X, LAUNCH_Y, 0xffa344, 5);
  }

  private updateProjectiles(delta: number): void {
    for (const projectile of this.projectiles) {
      if (!projectile.active) continue;
      projectile.x += projectile.vx * delta;
      projectile.y += projectile.vy * delta;
      projectile.trail -= delta;
      if (projectile.trail <= 0) {
        this.spawnParticle(projectile.x, projectile.y, 0xff9f3f, 0.34, 2.8);
        projectile.trail = 0.045;
      }

      if (projectile.x < 16 || projectile.x > WIDTH - 16) {
        projectile.x = Phaser.Math.Clamp(projectile.x, 16, WIDTH - 16);
        projectile.vx *= -1;
      }
      if (projectile.y < 108) {
        projectile.y = 108;
        projectile.vy = Math.abs(projectile.vy);
      }

      let consumed = false;
      for (let i = this.crystals.length - 1; i >= 0; i--) {
        const crystal = this.crystals[i];
        const dx = projectile.x - crystal.x;
        const dy = projectile.y - crystal.y;
        const radius = crystal.radius + 7;
        if (dx * dx + dy * dy >= radius * radius) continue;
        projectile.active = false;
        consumed = true;
        crystal.hp--;
        this.burst(projectile.x, projectile.y, 0x8be4ff, 12);
        if (crystal.hp <= 0) {
          this.crystals.splice(i, 1);
          this.combo++;
          this.score += 12 + Math.min(this.combo, 20) * 3;
          this.burst(crystal.x, crystal.y, 0xb9f3ff, 22);
          this.refreshHud();
          this.saveBestScore();
        } else {
          this.score += 2;
          this.refreshHud();
        }
        break;
      }
      if (consumed) continue;

      for (const pickup of this.pickups) {
        if (!pickup.active) continue;
        const dx = projectile.x - pickup.x;
        const dy = projectile.y - pickup.y;
        if (dx * dx + dy * dy > 26 * 26) continue;
        pickup.active = false;
        this.volleySize = Math.min(this.volleySize + 1, 14);
        this.score += 15;
        this.burst(pickup.x, pickup.y, 0xffdb70, 18);
        this.refreshHud();
        break;
      }

      if (projectile.y > HEIGHT + 10) projectile.active = false;
    }
  }

  private advanceWave(): void {
    this.wave++;
    this.combo = 0;
    for (const crystal of this.crystals) {
      crystal.y += 52;
      if (crystal.y + crystal.radius >= 630) {
        this.finishGame();
        return;
      }
    }
    this.spawnWave();
    this.refreshHud();
  }

  private spawnWave(): void {
    const slots = new Set<number>();
    const count = Math.min(4 + Math.floor(this.wave / 3), 6);
    while (slots.size < count) slots.add(Phaser.Math.Between(0, COLUMNS - 1));
    for (const column of slots) {
      if (this.crystals.length >= MAX_CRYSTALS) break;
      const difficulty = Math.floor((this.wave - 1) / 2);
      const hp = 1 + difficulty + (Math.random() < 0.32 ? 1 : 0);
      this.crystals.push({
        x: 44 + column * 72,
        y: 184 + Phaser.Math.Between(-12, 12),
        radius: 22,
        hp,
        maxHp: hp,
        hue: Phaser.Math.Between(0, 2),
      });
    }
    if (this.wave % 3 === 0) {
      this.pickups.push({
        active: true,
        x: Phaser.Math.Between(64, WIDTH - 64),
        y: 300,
        phase: 0,
      });
    }
  }

  private finishGame(): void {
    this.volleyActive = false;
    this.aiming = false;
    for (const projectile of this.projectiles) projectile.active = false;
    this.saveBestScore();
    this.setState("gameover");
    this.titleLabel.setText(`THE FORTRESS\nHAS FALLEN\n\nSCORE  ${this.score}`);
    this.titleLabel.setY(286);
    this.buttonLabel.setText("ENTER OR R\nTO PLAY AGAIN");
    this.buttonLabel.setY(480);
    this.refreshHud();
  }

  private updatePickups(delta: number): void {
    for (const pickup of this.pickups) {
      if (!pickup.active) continue;
      pickup.phase += delta * 2.5;
    }
  }

  private updateParticles(delta: number): void {
    for (const particle of this.particles) {
      if (!particle.active) continue;
      particle.life -= delta;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.vy += 44 * delta;
    }
  }

  private spawnParticle(x: number, y: number, color: number, life: number, size: number): void {
    const particle = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    particle.active = true;
    particle.x = x;
    particle.y = y;
    particle.vx = Phaser.Math.FloatBetween(-36, 36);
    particle.vy = Phaser.Math.FloatBetween(-52, 18);
    particle.life = life;
    particle.maxLife = life;
    particle.color = color;
    particle.size = size * Phaser.Math.FloatBetween(0.65, 1.25);
  }

  private burst(x: number, y: number, color: number, amount: number): void {
    for (let i = 0; i < amount; i++) this.spawnParticle(x, y, color, 0.3 + Math.random() * 0.45, 3.8);
  }

  private drawCrystals(): void {
    for (let i = 0; i < this.crystalLabels.length; i++) this.crystalLabels[i].setVisible(false);
    for (let i = 0; i < this.crystals.length; i++) {
      const crystal = this.crystals[i];
      const tint = crystal.hue === 0 ? 0x78d8ff : crystal.hue === 1 ? 0x8caeff : 0xb0f2ff;
      this.drawLayer.fillStyle(0x174466, 0.82).fillCircle(crystal.x, crystal.y + 3, crystal.radius + 3);
      this.drawLayer.fillStyle(tint, 0.92).fillCircle(crystal.x, crystal.y, crystal.radius);
      this.drawLayer.lineStyle(2, 0xe9fbff, 0.9).strokeCircle(crystal.x, crystal.y, crystal.radius);
      this.drawLayer.lineStyle(1.5, 0xe7fbff, 0.65);
      this.drawLayer.lineBetween(crystal.x, crystal.y - 15, crystal.x - 7, crystal.y + 3);
      this.drawLayer.lineBetween(crystal.x - 7, crystal.y + 3, crystal.x + 5, crystal.y + 13);
      this.drawLayer.lineBetween(crystal.x + 5, crystal.y + 13, crystal.x + 12, crystal.y - 4);
      const label = this.crystalLabels[i];
      label.setPosition(crystal.x, crystal.y + 1).setVisible(true);
      if (label.text !== String(crystal.hp)) label.setText(String(crystal.hp));
    }
  }

  private drawPickups(): void {
    for (const pickup of this.pickups) {
      if (!pickup.active) continue;
      const bob = Math.sin(pickup.phase) * 3;
      this.drawLayer.fillStyle(0xffcc48, 0.18).fillCircle(pickup.x, pickup.y + bob, 20);
      this.drawLayer.fillStyle(0xffde78, 1).fillCircle(pickup.x, pickup.y + bob, 10);
      this.drawLayer.lineStyle(2, 0xfff5c2, 0.9).strokeCircle(pickup.x, pickup.y + bob, 13);
      this.drawLayer.fillStyle(0xffffff, 0.9).fillCircle(pickup.x - 3, pickup.y + bob - 3, 2.5);
    }
  }

  private drawProjectiles(): void {
    for (const projectile of this.projectiles) {
      if (!projectile.active) continue;
      this.drawLayer.fillStyle(0xff752b, 0.18).fillCircle(projectile.x, projectile.y, 13);
      this.drawLayer.fillStyle(0xffa545, 0.65).fillCircle(projectile.x, projectile.y, 8);
      this.drawLayer.fillStyle(0xfff6cf, 1).fillCircle(projectile.x, projectile.y, 4.5);
    }
  }

  private drawParticles(): void {
    for (const particle of this.particles) {
      if (!particle.active) continue;
      this.drawLayer.fillStyle(particle.color, particle.life / particle.maxLife);
      this.drawLayer.fillCircle(particle.x, particle.y, particle.size);
    }
  }

  private drawShrine(): void {
    this.drawLayer.fillStyle(0x421f23, 0.88).fillRoundedRect(160, 718, 130, 44, 13);
    this.drawLayer.lineStyle(2, 0xffbf67, 0.78).strokeRoundedRect(160, 718, 130, 44, 13);
    this.drawLayer.fillStyle(0xff862e, 0.24).fillCircle(LAUNCH_X, LAUNCH_Y, 31);
    this.drawLayer.fillStyle(0xff8d37, 0.9).fillCircle(LAUNCH_X, LAUNCH_Y, 16);
    this.drawLayer.fillStyle(0xffe6a3, 1).fillCircle(LAUNCH_X, LAUNCH_Y, 8);
    this.drawLayer.fillStyle(0xfffbdf, 0.95).fillCircle(LAUNCH_X - 3, LAUNCH_Y - 4, 3);
  }

  private drawTrajectory(): void {
    let dx = this.aimX - LAUNCH_X;
    let dy = this.aimY - LAUNCH_Y;
    const length = Math.hypot(dx, dy) || 1;
    dx /= length;
    dy /= length;
    const norm = Math.hypot(dx, dy);
    dx /= norm;
    dy /= norm;
    let x = LAUNCH_X;
    let y = LAUNCH_Y;
    let vx = dx;
    let vy = dy;
    this.drawLayer.lineStyle(2, 0xffd783, 0.74);
    this.drawLayer.beginPath();
    this.drawLayer.moveTo(x, y);
    for (let i = 0; i < 11; i++) {
      x += vx * 58;
      y += vy * 58;
      if (x < 18 || x > WIDTH - 18) vx *= -1;
      if (y < 110) {
        y = 110;
        vy = Math.abs(vy);
      }
      this.drawLayer.lineTo(x, y);
      if (y > LAUNCH_Y - 22) break;
    }
    this.drawLayer.strokePath();
    this.drawLayer.fillStyle(0xffe5aa, 0.85).fillCircle(this.aimX, this.aimY, 4);
  }

  private drawControls(): void {
    if (this.status === "menu") {
      this.drawLayer.fillStyle(0x071226, 0.65).fillRoundedRect(70, 130, 310, 460, 28);
      this.drawLayer.lineStyle(1.5, 0xffd18a, 0.55).strokeRoundedRect(70, 130, 310, 460, 28);
      this.drawButton(225, 500);
      this.titleLabel.setVisible(true);
      this.buttonLabel.setVisible(true);
      this.promptLabel.setVisible(false);
      this.waveLabel.setVisible(false);
      this.volleyLabel.setVisible(false);
      this.bestLabel.setVisible(true);
      this.scoreLabel.setVisible(true);
      return;
    }
    this.waveLabel.setVisible(true);
    this.volleyLabel.setVisible(true);
    this.bestLabel.setVisible(true);
    this.scoreLabel.setVisible(true);
    this.promptLabel.setText(this.aiming
      ? "ARROWS: MOVE AIM  •  SPACE: FIRE  •  P: PAUSE"
      : "ARROWS: AIM  •  SPACE: FIRE  •  P: PAUSE");
    if (this.status === "paused" || this.status === "gameover") {
      this.drawLayer.fillStyle(0x050b16, 0.8).fillRect(0, 0, WIDTH, HEIGHT);
      this.drawLayer.fillStyle(0x101f35, 0.96).fillRoundedRect(54, 255, 342, 300, 26);
      this.drawLayer.lineStyle(2, this.status === "paused" ? 0x9bdcff : 0xffb071, 0.75)
        .strokeRoundedRect(54, 255, 342, 300, 26);
      this.drawButton(225, this.status === "paused" ? 430 : 480);
    }
  }

  private drawButton(x: number, y: number): void {
    this.drawLayer.fillStyle(0x9a4f26, 0.96).fillRoundedRect(x - 100, y - 28, 200, 56, 18);
    this.drawLayer.lineStyle(2, 0xffd18a, 0.9).strokeRoundedRect(x - 100, y - 28, 200, 56, 18);
  }

  private refreshHud(): void {
    this.scoreLabel.setText(`SCORE  ${this.score}`);
    this.waveLabel.setText(`WAVE ${this.wave}`);
    this.bestLabel.setText(`BEST  ${this.highScore}`);
    this.volleyLabel.setText(`FIRE ORBS  ${this.volleySize}`);
  }

  private loadBestScore(): void {
    try {
      this.highScore = Number(localStorage.getItem("frozen-siege-best") ?? 0) || 0;
    } catch (error) {
      console.warn("High score storage is unavailable.", error);
    }
    this.refreshHud();
  }

  private saveBestScore(): void {
    if (this.score <= this.highScore) return;
    this.highScore = this.score;
    this.refreshHud();
    try {
      localStorage.setItem("frozen-siege-best", String(this.highScore));
    } catch (error) {
      console.warn("Could not save the high score.", error);
    }
  }
}
