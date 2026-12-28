# Waterfront ambience

The full experience now has a procedural ambience bed that starts with the soundtrack at the first rocket launch, after the match strike and burning-fuse sequence.

## Sound layers

1. **Water wash** — low-passed, low-frequency filtered noise with two slow gain modulations to create broad, uneven swells.
2. **Water foam** — quieter high-passed noise with faster, low-depth modulation for fine lapping and surface texture.
3. **Night wind** — soft filtered noise, gently moving across the stereo field.
4. **Distant harbour** — a very low band-limited noise bed that adds a little depth without sounding like machinery close to the listener.

The layers are generated with the Web Audio API at runtime. No external recording, network request, or additional audio asset is required. The water layer is dominant; the ambience is mixed approximately 26–27 dB below the background track's measured RMS over the selected passage.

## Playback and accessibility

- The background track is started silently from the main-fuse pointer/keyboard gesture; no autoplay attempt is made on page load.
- The sound switch is deliberately absent: visitors do not need to activate or reactivate audio between scenes.
- The ambience graph starts with the first rocket launch and remains active across the rest of the 3D introduction, the Cosmos handoff and the full finale.
- No mute fade or teardown is triggered during the scene handoff; only the intro-specific match/fuse audio graph is disposed after its effects finish.
- Browsers without Web Audio support continue to play the music and firework effects; only the procedural ambience is omitted.
- No synthetic speech or fake crowd voices are used. The four passengers remain visual spectators; any human reactions should use an appropriate real recording rather than generated murmurs.

## Implementation

- Source: `src/js/waterfront-ambience.mjs`
- Browser integration: `index.html`
- Unit coverage: `tests/waterfront-ambience.test.mjs`
