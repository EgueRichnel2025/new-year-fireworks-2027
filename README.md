# Bonne Année 2027

A full-screen, interactive New Year fireworks experience built with HTML, CSS, Canvas 2D and JavaScript.

## The experience

- Visitors start in a winter garden: dark green grass, scattered snow drifts and four launch tubes connected by intertwined fuses.
- A hand holds one match. On desktop, visitors drag it with the mouse; on mobile, they drag it with a finger. Bringing it to the single ignition point lights the fuse network.
- Four ground launches fire in sequence. The camera rises with the launches and settles on the night skyline; the 00:15 finale countdown starts only after the camera reaches the sky.
- A single Cosmos palette: violet, magenta, electric blue and white. Aerial shells vary between peony, chrysanthemum, palm, willow, brocade, ring, crossette, spider, strobe and pistil.
- The finale launches two distinct shells (a chrysanthemum and a golden brocade). Their sparks form BONNE ANNÉE 2027, MEILLEURS VŒUX 2027, SANTÉ · BONHEUR · RÉUSSITE and PAIX · AMOUR · PROSPÉRITÉ. The final greeting is raised and given a stronger golden-white glow.
- Personal wishes can also be assembled from firework particles.
- Only three main actions: Mon vœu, Plein écran and Partager. Sound can be enabled separately.
- Native share on supported browsers, clipboard copy as a fallback, and a selectable link / WhatsApp fallback when clipboard access is blocked.

## Performance

- The city, smoke and letter glows use reusable off-screen sprites or cached layers.
- The particle letters animate only while they assemble; the finished greeting is then displayed from one pre-rendered canvas layer.
- The finale avoids per-particle trails, unnecessary crackles and water reflections while preserving detailed trails during the regular show.
- Canvas resolution is capped to keep the experience responsive across desktop and mobile hardware.

## Run locally

No build step or package installation is required.

```bash
python3 -m http.server 4174 --bind 0.0.0.0
```

Open http://localhost:4174/.

## Verify

The dependency-free test suite checks the winter-garden intro, match drag, synced camera transition, 15-second timer, dual-shell finale, cached lettering, Cosmos palette and sharing fallbacks.

```bash
node --test tests/site.test.mjs
```

## Files

- index.html — complete experience, styles, Canvas renderer and interactions.
- assets/images/city-night-background.webp — night skyline.
- assets/audio/ — music and firework sound effects.
- AUDIO-CREDITS.md — audio credits.
- tests/site.test.mjs — built-in Node smoke tests.
