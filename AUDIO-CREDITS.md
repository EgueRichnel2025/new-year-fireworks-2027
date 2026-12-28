# Audio credits

The local audio assets in `assets/audio/` were downloaded from Mixkit and are used under the Mixkit Free License:

- `dreaming-big.mp3` — “Dreaming Big”, by Ahjay Stelino. Background music. https://mixkit.co/free-stock-music/film-score/
- `fireworks-burst.mp3` — “Clear firework explosions”. https://mixkit.co/free-sound-effects/fireworks/
- `fireworks-whistle.mp3` — “Fast whistle firework”. https://mixkit.co/free-sound-effects/fireworks/
- `fireworks-echo.mp3` — “Whistles firework echo and explosion”. https://mixkit.co/free-sound-effects/fireworks/

License: https://mixkit.co/license/

## Procedural waterfront ambience

The waterfront water wash, foam, night wind and distant harbour bed are generated locally at runtime by `src/js/waterfront-ambience.mjs` with the Web Audio API. The winter match strike, continuous fuse hiss and irregular fuse crackles are generated locally by `src/js/winter-intro-audio.mjs`. These procedural layers use no third-party recording or additional audio asset, so no external audio attribution is required for them.

The winter opening reuses the licensed `fireworks-whistle.mp3`, `fireworks-burst.mp3` and `fireworks-echo.mp3` samples for rocket launches and explosions; no new third-party audio has been added.
