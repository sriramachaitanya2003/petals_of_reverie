# Petals of Reverie

An interactive frontend & WebGL motion showcase featuring six botanical studies staged inside a real-time **Three.js** depth scene — with sweeping 3D satin ribbons, curved tumbling petal physics, a radial bloom preloader, live ribbon tinting inside the interactive **Studio Lab**, and optional tactile **Earshot** audio.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite
- **3D & Motion:** Three.js (`CatmullRomCurve3` ribbons, instanced curved petal pools, depth-layered parallax, spring-back drag tilt)
- **Audio:** Optional opt-in foley cues generated with Earshot
- **Assets:** Transparent high-res botanical cutouts + preserved parametric Sculta `.glb` pipeline (`public/models/`)

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Live Deployment

Configured for GitHub Pages (`base: './'`) via `.github/workflows/deploy.yml`.
