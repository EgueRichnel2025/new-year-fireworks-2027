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

- The HTML audio element's `currentTime` is the playback master clock whenever music is enabled.
- On enabling sound, the music seeks to `72.26s + elapsed show time`, so enabling audio late does not restart the show out of sync.
- When sound is disabled or playback is unavailable, the monotonic show clock (`performance.now`) keeps the visual timeline running normally.
- Countdown salvos are scheduled by musical beat index and launch early enough to compensate for the measured rocket flight time (about 0.8s at the selected launch power and target height).
- The two finale rockets retain their existing distinct styles and stagger; their bursts lead into the next beat. The lettering reveal and hold are also expressed in beat durations.
- Whistle effects are triggered at rocket launch; burst/echo effects remain attached to actual explosions.

## Important distinction

The BPM and onset grid are estimates from the shipped local audio file, not a claim that every transient is a metronomic beat. The final schedule is therefore anchored to clear musical accents and must be validated in-browser with the audio element's real playback clock. The song and its license are unchanged.
