# Music synchronisation analysis

## Source track

- File: `assets/audio/dreaming-big.mp3`
- Title: “Dreaming Big” — Ahjay Stelino (Mixkit; attribution and license details remain in `AUDIO-CREDITS.md`).
- Duration: 110.384 seconds.
- Encoding: stereo, 44.1 kHz, 256 kb/s.

## Measured musical grid

An offline spectral-flux/onset analysis of the local MP3 gives a dominant half-time pulse near **69.8 BPM** (approximately 0.8596 seconds per beat). The onset envelope also contains subdivisions around twice that rate. A strong rhythmic reference transient occurs around **70.03 seconds** in the source track.

The selected 15-second passage starts at **72.26 seconds** and ends at **87.26 seconds**. It sits in one of the track's strongest sustained-energy sections and includes repeated rhythmic accents. The 15-second countdown ends almost exactly on a beat at source time 87.23 seconds.

## Synchronisation design

- The MP3 is fetched once and assigned through a Blob URL so seeking works even on simple local servers that do not expose HTTP byte ranges.
- The HTML audio element is started silently when the visitor drags the lit match onto the main fuse (the direct user gesture), which satisfies browser autoplay restrictions without presenting a separate sound switch. The match strike and the fuse hiss/crackle are the only prominent sounds before a rocket launches.
- When the seekable Blob preparation is ready before fuse ignition, playback is positioned at `72.26s`; otherwise it starts from the original source without swapping or interrupting the active media element.
- The soundtrack remains muted until the first rocket launch whistle has been triggered. It then fades up over about one second, and the waterfront ambience joins at the same point. This prevents musical impacts from sounding like premature firework explosions while the fuse is still burning.
- The soundtrack is never paused or sought again at the 3D-to-Cosmos handoff. Cosmos captures the current audio timeline as its own zero point, so the 15-second countdown starts after the camera handoff while the same music keeps playing.
- Musical salvo scheduling is rebased to the next measured beat while the original cue segment is still active. If the full track has looped during the introduction, or playback began before the measured cue was available, a local beat grid and the monotonic fallback keep the visual sequence running.
- The music element loops, and the intro-to-Cosmos handoff does not stop or recreate the soundtrack.
- Countdown salvos are scheduled by musical beat index and launch early enough to compensate for measured rocket flight time. The first desktop browser pass justified an additional 80 ms lead to account for the real Canvas update cadence.
- The two finale rockets retain their existing distinct styles and stagger; their second burst leads into the next beat. The lettering reveal and ten-beat hold are also expressed in beat durations.
- Whistle effects are triggered at rocket launch; burst/echo effects remain attached to actual explosions.

## Important distinction

The BPM and onset grid are estimates from the shipped local audio file, not a claim that every transient is a metronomic beat. The final schedule is therefore anchored to clear musical accents and validated in-browser with the audio element's real playback clock. Desktop testing found the scheduled burst SFX typically within about 0.1 seconds of the intended beat after initial warm-up; the 84-second syncopated accent is intentionally off the quarter-note grid. The song and its license are unchanged.
