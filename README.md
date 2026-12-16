# Fire Fox vs Ice Wolf: Frozen Siege

A keyboard-controlled arcade ball shooter built with Phaser 3, TypeScript, and Vite. Aim from the shrine and fire volleys at descending crystals. Fire orbs bounce off the arena walls, damage ice crystals, and can collect golden volley power-ups.

## Run locally

```sh
npm install
npm run dev
```

## Controls

- **Arrow keys:** move the aiming point.
- **Space:** fire a volley at the aiming point.
- **Enter:** start, resume, or play again.
- **P:** pause or resume.
- **R:** restart the current run.

The game intentionally uses no sound effects, mouse controls, or touch controls.

## Checks and production build

```sh
npm run check
npm run build
```

## GitHub Pages

The `Deploy to GitHub Pages` workflow builds the game and publishes it whenever changes are pushed to `main`. In the repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. The first successful workflow run publishes the game.
