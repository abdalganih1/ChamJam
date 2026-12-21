# Governorate music (ردع الظلام)

Played by the **Syria map page**, not by the games, so it never restarts between pages and never doubles.

- `govmusic.js`: ES module. `initGovMusic({frame, songsBase, onActive})`, `preloadGov(isoList)`, `nextGovs(iso)`, `setGovMuted(bool)`.
- `songs/`: files the user supplied (their own assets):
  - `idlib-qawsar.mp3`: «نغمة القوصر» 47 s (from the user's idlib-qawsar-47.ogg, re-encoded 48 kHz / 192 kbps).
  - `aleppo-ajjel.mp3`: «عجّل بالله يا خاي خدني لحلب» melody 61 s (from the user's aleppo-ajjel-melody.ogg, re-encoded 48 kHz / 192 kbps).
  - `hama-mely.mp3`: «ميلي يا حماة» melody 60 s (from the user's hama-mely-melody.ogg, re-encoded 48 kHz / 192 kbps).
  - `damascus-rijal.mp3`: «رجال العز» melody 2 min (from the user's win-rijal-melody-2min.ogg, re-encoded 48 kHz / 160 kbps).
  - `homs-janna.mp3`: «جنة جنة» 32 s (from the user's homs-janna-deep.ogg, re-encoded 48 kHz / 192 kbps).
- In-level loop: written note by note in `govmusic.js` (maqam Hijaz on D, Web Audio synthesis, no samples, no AI).

## Rules (user, 2026-12-21)
Song: world story slide naming the governorate, world map with pins, mission celebration, game start screens, win cards.
Silent: System Zero story slides, lose cards. In a level: the game loop. The map's own calm music pauses while a governorate has music (`onActive`).

## Wiring in map-web
1. Copy `songs/*.mp3` to `map-web/public/assets/audio/gov/` and `govmusic.js` to `map-web/src/`.
2. In `main.js`:
   ```js
   import { initGovMusic, preloadGov, nextGovs, setGovMuted } from './govmusic.js';
   initGovMusic({ frame: $('#game-frame'), songsBase: 'assets/audio/gov/', onActive: (on) => setMusic(on ? null : 'calm') });
   preloadGov(nextGovs(currentOpenIso));   // at start and whenever progress changes
   ```
   and call `setGovMuted(m)` next to `toggleMute()`.
3. Optional: add `assets/audio/gov/*.mp3` to the service-worker precache list.

While a governorate with a song is open, looping ambient tracks inside its pages (`music_*` files, e.g. the Hama world's calm music) are kept silent so they never clash with the song.

## Liberation songs
`playLiberation(iso)`: call when a governorate turns green. Plays its vocal liberation song once (Aleppo → `lib-aleppo-ala-hama.mp3`, «ع حماة يلا ودوني», the user's hama-ala-hama-lowvoice.ogg, 23 s), calls onActive(true) while it plays, and holds the next governorate's song until it ends. `preloadGov` fetches it together with the governorate.
Hama → `lib-hama2.mp3` (renamed so cached old copies are not reused) (the user's song-8W2ES8KY0hM.ogg, 5:36). A liberation song keeps playing on the map (cards, island zoom) and fades out as soon as a new game/world frame opens.
Damascus → `lib-final-sham.mp3` (the user's sham-song-with-voice.ogg, 3:44): Damascus is the last governorate, so it plays when the whole map turns green; map `liberate0(SYR-DI)` already calls `playLiberation` before `finale()`.

## Zoomed-in governorate on the map
Pass `focus: () => iso | null` to `initGovMusic`. When no game is open and `focus()` returns a governorate (the map is zoomed into it, island view), that governorate's song plays; back on the Syria map it fades out. Map: `focus: () => isl && isl.active` (director.js: its focused governorate).
