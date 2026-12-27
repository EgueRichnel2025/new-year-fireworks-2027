# Bonne Année 2027

A full-screen New Year fireworks experience built with HTML, CSS, Canvas 2D and JavaScript.

## What visitors see

- One fixed **Cosmos** palette: violet, magenta, electric blue and white.
- Automatic fireworks with faster launches and varied shells: peony, chrysanthemum, palm, willow, brocade, ring, crossette, spider, strobe and pistil.
- A **00:15** countdown to a one-time grand finale.
- The finale launches **two distinct shells** (a chrysanthemum and a golden brocade). Their sparks trace **clear, hollow letter outlines** for **BONNE ANNÉE 2027**, **MEILLEURS VŒUX 2027**, **SANTÉ · BONHEUR · RÉUSSITE** and **PAIX · AMOUR · PROSPÉRITÉ**. Letter spacing and spark size adapt to mobile screens, and the finale waits until every letter has finished forming and glowing before it moves on.
- Personal wishes that are also assembled from firework particles.
- Only three main actions: **Mon vœu**, **Plein écran** and **Partager**. Sound can be enabled separately.
- Native share on supported browsers, clipboard copy as a fallback, and a selectable link / WhatsApp fallback when clipboard access is blocked.
- Responsive layout for desktop and mobile.

## Run locally

No build step or package installation is required.

```bash
python3 -m http.server 4174 --bind 0.0.0.0
```

Open <http://localhost:4174/>.

## Verify

The small dependency-free smoke-test suite checks the visible controls, 15-second finale timer, two-shell finale, dense spark lettering, fixed Cosmos palette, New Year-only greetings and share fallbacks.

```bash
node --test tests/site.test.mjs
```

## Files

- `index.html` — complete experience, styles, Canvas renderer and interactions.
- `assets/images/city-night-background.webp` — night skyline.
- `assets/audio/` — music and firework sound effects.
- `AUDIO-CREDITS.md` — audio credits.
- `tests/site.test.mjs` — built-in Node smoke tests.
