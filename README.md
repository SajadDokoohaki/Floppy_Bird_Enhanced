# Floppy Bird 3D — Gothic Horror Arcade

A real-time 3D gothic horror Floppy Bird game built with **Three.js**, **Matter.js** rigid-body physics, and exportable **React Native** (`react-native-game-engine` + `matter-js`) mobile source code. Includes a togglable **First-Person** raven camera (`V`), **Super-Bird God Mode** (`G`) that smashes through obstacles, live physics tuning, and multi-layered 3D fog.

## GitHub Pages Deployment (Play Live in Browser)

This project includes `.github/workflows/deploy.yml` and relative asset paths (`base: './'` in `vite.config.ts`), so it works on any GitHub repository URL (`https://<username>.github.io/<repo-name>/`).

1. Push all files (including `.github/workflows/deploy.yml`) to the `main` or `master` branch of your GitHub repository.
2. On GitHub, open your repository and go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Wait for the **Deploy Floppy Bird to GitHub Pages** workflow in the **Actions** tab to finish — your live playable URL will appear in **Settings → Pages** and at the top of the deploy job.

## Local Development

```bash
npm install --legacy-peer-deps
npm run dev
```

