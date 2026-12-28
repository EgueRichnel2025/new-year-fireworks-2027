# Winter ignition audio and firework profiles

The winter opening uses event-driven sound design. The match and fuse sounds are synthesized locally; the launch and explosion samples reuse the licensed recordings already listed in `AUDIO-CREDITS.md`.

## Ignition sound sequence

1. **Match strike** — the visitor taps the wooden match. That gesture unlocks Web Audio and plays a short, filtered ignition crack.
2. **Fuse contact** — dragging the lit match to the main fuse plays a stronger crackle and starts a continuous high-frequency fuse hiss.
3. **Burning fuse** — irregular, short noise transients add small crackles over the steady hiss. The timer and noise source stop when the first rocket launches.
4. **Rocket lift-off** — the existing Mixkit whistle sample plays for each rocket, with a short stagger so the four departures remain distinct.
5. **Explosion** — the existing burst sample is followed by a quieter echo. Both are triggered when the 3D particle burst is created, not when the rocket starts moving.

The controller is implemented in `src/js/winter-intro-audio.mjs` and connected to the actual match, fuse, launch, and explosion events in `src/js/winter-intro.js`. Its audio graph is created lazily and is disposed when the winter scene hands over to Cosmos.

## Firework shapes

The 3D opening assigns one recognizable profile to each of its first four rockets:

- **Heart** — a parametric heart outline.
- **Bouquet / gerbe** — a fan of separated upward branches.
- **Rose** — a five-petal radial profile.
- **Rosace** — an eight-petal radial profile.

The continuous 3D aerial salvos cycle through the same four profiles. Cosmos 2D also supports these shapes alongside the existing peony, chrysanthemum, palm, willow, brocade, ring, crossette, spider, strobe, and pistil shells.

The 15-second soundtrack-locked sequence deliberately schedules a bouquet, a heart, a rose, and a rosace on measured music beats. The grand finale still uses two distinct writing shells to form the three remaining New Year messages.

## Verification

- `tests/winter-intro-audio.test.mjs` covers lazy audio setup, the match strike, continuous fuse and crackles, launch whistle timing, burst/echo playback, cleanup, and Web Audio fallback.
- `tests/winter-intro.test.mjs` covers the 3D profiles, aerial profile cycle, and event-to-audio wiring.
- `tests/site.test.mjs` covers the 2D shape geometry and the music-beat schedule.
