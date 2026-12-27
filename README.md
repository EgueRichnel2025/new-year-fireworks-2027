# Bonne Année 2027 — Cosmos

A full-screen New Year fireworks experience. The opening is a Blender-authored winter garden rendered in real time with Three.js/WebGL; the validated Cosmos fireworks interface and Canvas 2D sky show take over after the camera follows the first launches.

## Opening sequence

- A snow-covered city garden with a stone promenade, mature winter oaks, snow-capped benches and warm iron lanterns frames a clear launch area.
- Four independent mortar tubes hold four separate, modelled firework projectiles.
- One wooden matchstick (no hand or character) travels toward the main braided fuse and lights it.
- The flame advances along the central fuse, branches toward the four tubes and ignites their projectiles in sequence.
- The camera follows the first rising projectile, then fades into the original Cosmos night-city view.
- Only after that camera handoff does the existing **00:15** grand-finale countdown and the unchanged three-action dock appear.

## Cosmos show

- One fixed **Cosmos** palette: violet, magenta, electric blue and white.
- Automatic fireworks and varied shell patterns: peony, chrysanthemum, palm, willow, brocade, ring, crossette, spider, strobe and pistil.
- A one-time grand finale with exactly two distinct shells (a chrysanthemum and a golden brocade), whose sparks form four messages: **BONNE ANNÉE 2027**, **MEILLEURS VŒUX 2027**, **SANTÉ · BONHEUR · RÉUSSITE** and **PAIX · AMOUR · PROSPÉRITÉ**.
- Personal wishes built from firework particles.
- Exactly three main actions: **Mon vœu**, **Plein écran** and **Partager**. Sound remains a separate control.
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
node --test tests/site.test.mjs tests/winter-intro.test.mjs
```

The dependency-free Node tests cover the original Cosmos UI, the locally bundled Three.js/Draco runtime, the compressed Blender asset, the four-tube fuse-and-match sequence, the no-hand constraint, camera handoff and the 15-second timer. The snowy winter oak source model in `assets/3d/models/` is CC0 1.0.

## Main files

- `index.html` — approved Cosmos UI, Canvas renderer and handoff; cached particle and smoke sprites plus allocation-free spark trails keep the opening volley responsive.
- `src/js/winter-intro.js` — Three.js garden, match, fuses, ignition, smoke, sparks and camera choreography. The shared lead ignites all four rocket branches together with independent embers and lights; all four rockets then launch in the same frame, burst as coloured 3D chrysanthemums above a waterfront panorama, then feed a continuous stream of overlapping aerial salvos above the ocean; batched smoke and adaptive render resolution keep the effect light, and Cosmos takes over directly on the identical waterfront background without fading the scene out.
- `assets/3d/city-winter-garden.blend` — editable Blender source.
- `assets/3d/city-winter-garden.glb` — Draco-compressed WebGL park, tree instances and four launch projectiles.
- The winter intro shows a live percentage and progress bar for the garden model, backdrop texture and scene preparation; it reaches 100% only after the first rendered garden frame.
- `scripts/blender/` — reproducible Blender and texture-generation scripts.
- `assets/vendor/three/` — pinned, local Three.js 0.188.0 and Draco decoder modules (MIT).
- `tests/` — smoke and integration-structure tests.
