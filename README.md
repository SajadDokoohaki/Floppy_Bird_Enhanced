# Floppy Bird

**[Play Live on GitHub Pages](https://sajaddokoohaki.github.io/Floppy-Bird/)**

A mobile-first Floppy Bird arcade game powered by the **Matter.js** rigid-body physics engine, with live physics tuning and exportable **React Native** (`react-native-game-engine` + `matter-js`) mobile source code.

## GitHub Pages Deployment

This repository includes an automated GitHub Actions deployment workflow (`.github/workflows/deploy.yml`) and relative asset configuration (`base: './'` in `vite.config.ts`).

1. Open your repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Push changes to `main` to build and deploy automatically to `https://sajaddokoohaki.github.io/Floppy-Bird/`.

## Local Development

```bash
npm install
npm run dev
```
