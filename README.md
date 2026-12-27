# Cosmos 2027 — interactive winter fireworks

A standalone, full-screen New Year 2027 experience built with HTML, CSS and Canvas 2D. No framework, build step, API key or third-party image hotlink is required.

## Visual direction

The ground scene now uses locally stored photographs instead of drawn grass blades and snow patches: a snow-covered field in the distance, frost-covered wild grass in the foreground, a photographed human hand holding a lit match, and a photographed cylindrical firework tube. The foreground photograph is softly masked into the field so the transition has no rectangular seam. Falling snow animates from the first frame.

The match can be dragged with a mouse or touch input to the shared fuse. The ignition travels across the ground, launches the four tubes in sequence and raises the camera toward the night sky. The fifteen-second countdown begins only when the sky view is reached. The finale preserves the two-shell sequence and the four New Year messages.

## Run locally

```bash
python3 -m http.server 4174 --bind 0.0.0.0
```

Open `http://localhost:4174/` on the same computer. The page can also be hosted as a static site.

## Tests

```bash
node --test tests/site.test.mjs
```

## Image provenance

All photographic assets are stored locally. Authors, source pages and applicable image licenses are listed in [IMAGE-CREDITS.md](IMAGE-CREDITS.md).
