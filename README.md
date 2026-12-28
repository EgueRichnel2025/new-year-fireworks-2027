# Bonne Année 2027 — Cosmos

A full-screen New Year fireworks experience. The opening is a Blender-authored winter garden rendered in real time with Three.js/WebGL; the validated Cosmos fireworks interface and Canvas 2D sky show take over after the camera follows the first launches.

## Opening sequence

- A snow-covered city garden with a stone promenade, mature winter oaks, snow-capped benches and warm iron lanterns frames a clear launch area.
- Four independent mortar tubes hold four separate, modelled firework projectiles.
- One wooden matchstick (no hand or character) travels toward the main braided fuse and lights it.
- The flame advances along the central fuse, branches toward the four tubes and ignites their projectiles in sequence.
- The camera follows the first rising projectiles, reveals the waterfront panorama and hands over directly to Cosmos on the same city-and-water frame.
- Only after that camera handoff does the existing **00:15** grand-finale countdown and the unchanged three-action dock appear.

## Cosmos show

- One fixed **Cosmos** palette: violet, magenta, electric blue and white.
- Automatic fireworks and varied shell patterns: peony, chrysanthemum, palm, willow, brocade, ring, crossette, spider, strobe, pistil, heart, bouquet/gerbe, five-petal rose and eight-petal rosace.
- A one-time grand finale with exactly two distinct shells (a chrysanthemum and a golden brocade), whose sparks form four messages: **BONNE ANNÉE 2027**, **MEILLEURS VŒUX 2027**, **SANTÉ · BONHEUR · RÉUSSITE** and **PAIX · AMOUR · PROSPÉRITÉ**.
- Personal wishes built from firework particles.
- Exactly three main actions: **Mon vœu**, **Plein écran** and **Partager**. The match has its own ignition sound; the fuse crackles until the rockets launch, then the soundtrack and waterfront ambience fade in and continue through the complete finale. There is no sound toggle.
- Native share, clipboard copy, selectable-link and WhatsApp fallbacks.
- Responsive desktop and mobile layout. The winter scene caps device pixel ratio and instances a single CC0 snow-covered oak mesh across the park. A locally bundled Draco decoder keeps the compressed garden near 6.6 MB; no Three.js or decoder CDN is required.

## Run locally

No build step or npm install is required. Serve the repository root over HTTP so the ES modules, GLB and Draco decoder can load:

```bash
python3 -m http.server 4174 --bind 0.0.0.0
```

Open <http://localhost:4174/>.

The separate modelling preview is <http://localhost:4174/winter-garden-preview.html>.

## Regenerate the Blender scene

Blender 5.2+ is used to create the editable `.blend` source and compressed glTF binary. The snow PBR textures are generated with Python Pillow and NumPy:

```bash
python3 scripts/blender/make_snow_textures.py
blender --background --python scripts/blender/create_city_winter_garden.py
```

This exports `assets/3d/city-winter-garden.blend` and `assets/3d/city-winter-garden.glb` with Draco mesh compression enabled.

## Verify

```bash
node --test tests/*.test.mjs
```

The dependency-free Node tests cover the Cosmos UI and particle shapes, the music-timed finale, winter ignition audio, 3D firework profiles, locally bundled Three.js/Draco runtime, compressed Blender asset, four-rocket fuse-and-match sequence, no-hand constraint, camera handoff and the 15-second timer. The snowy winter oak source model in `assets/3d/models/` is CC0 1.0.

## Main files

- `index.html` — approved Cosmos UI, Canvas renderer and handoff; cached particle and smoke sprites plus allocation-free spark trails keep the opening volley responsive.
- `src/js/winter-intro.js` — Three.js garden, match, fuses, ignition, shaped 3D bursts, smoke, sparks and camera choreography. Each of the four opening rockets creates a different heart/floral profile; aerial salvos cycle through the same profiles before Cosmos takes over directly on the identical waterfront background.
- `src/js/winter-intro-audio.mjs` — procedural match strike and fuse hiss/crackle, synchronized licensed launch whistle and explosion/echo samples, and lifecycle cleanup.
- `assets/3d/city-winter-garden.blend` — editable Blender source.
- `assets/3d/city-winter-garden.glb` — Draco-compressed WebGL park, tree instances and four launch projectiles.
- The winter intro shows a live percentage and progress bar for the garden model, backdrop texture and scene preparation; it reaches 100% only after the first rendered garden frame.
- `scripts/blender/` — reproducible Blender and texture-generation scripts.
- `assets/vendor/three/` — pinned, local Three.js 0.188.0 and Draco decoder modules (MIT).
- `tests/` — smoke and integration-structure tests.
