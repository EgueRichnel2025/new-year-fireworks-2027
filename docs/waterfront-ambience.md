# Waterfront ambience

The 15-second waterfront sequence now has an optional procedural ambience bed, controlled by the existing sound button.

## Sound layers

1. **Water wash** — low-passed, low-frequency filtered noise with two slow gain modulations to create broad, uneven swells.
2. **Water foam** — quieter high-passed noise with faster, low-depth modulation for fine lapping and surface texture.
3. **Night wind** — soft filtered noise, gently moving across the stereo field.
4. **Distant harbour** — a very low band-limited noise bed that adds a little depth without sounding like machinery close to the listener.

The layers are generated with the Web Audio API at runtime. No external recording, network request, or additional audio asset is required. The water layer is dominant; the ambience is mixed approximately 26–27 dB below the background track's measured RMS over the selected passage.

## Playback and accessibility

- Nothing is generated or played before the user activates sound.
- The existing sound control enables/disables music, firework effects, and ambience together.
- The ambience has a soft fade-in and a quicker fade-out.
- The ambience graph is created once and reused on mute/unmute; a rapid mute during `AudioContext.resume()` cannot leave it playing.
- Browsers without Web Audio support continue to play the music and firework effects; only the procedural ambience is omitted.
- No synthetic speech or fake crowd voices are used. The four passengers remain visual spectators; any human reactions should use an appropriate real recording rather than generated murmurs.

## Implementation

- Source: `src/js/waterfront-ambience.mjs`
- Browser integration: `index.html`
- Unit coverage: `tests/waterfront-ambience.test.mjs`
