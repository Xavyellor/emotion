# Andrei — Digital Peer (classroom prototype)

Web app that runs **face-api.js** entirely in the browser: webcam capture, expression inference every **500ms**, mapping to **Andrei** SVG poses, and a **learning-support** speech bubble after **3 seconds** of detected sad or confused affect (with dismiss and cooldown).

## Privacy

Video and inference run **locally** in Chromium/Safari/Firefox. This prototype does **not** send camera frames, tensors, or expression scores to any server. Models load from your dev server or static host (`/models`).

## Setup

```bash
npm install
npm run dev
```

Open the printed local URL and click **Start camera & detection**.

## Models

Weight files live in [`public/models/`](public/models/) (Tiny Face Detector + Face Expression Net). They were pulled from the [face-api.js weights](https://github.com/justadudewhohacks/face-api.js/tree/master/weights) repository. If you clone without those binaries, download the same files into `public/models/`.

## Character art

SVGs are served from [`public/assets/images/characters/andrei/`](public/assets/images/characters/andrei/) (URL path `/assets/images/characters/andrei/`).

## Stack

- Vite + TypeScript
- [face-api.js](https://github.com/justadudewhohacks/face-api.js)

## Scripts

| Command        | Action              |
| -------------- | ------------------- |
| `npm run dev`  | Dev server          |
| `npm run build`| Typecheck + production build |
| `npm run preview` | Preview production build |
