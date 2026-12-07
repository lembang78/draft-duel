# DRAFT DUEL — project guidelines (applied to every Junie prompt)

## Project
- TypeScript + DOM-card game, Vite. Web game for the Cloud9 x JetBrains
  hackathon, Category 3 (Event Mini Game). Solo build, 3-week window.
- All art drawn in code (DOM cards + CSS + a particle canvas overlay).
  All sound via WebAudio synth. No paid assets, no external fonts,
  no audio files.
- Original names and art only. No Riot IP, no Cloud9 logos, nothing copied.
- Sister projects CLUTCH! (`../clutch/`) and BOOM OR BUST
  (`../boom-or-bust/`) — same stack, same Top-5 feature, same file
  layout. Copy their patterns; do not copy their games.

## Code rules
- TypeScript strict (`noUnusedLocals`, `noUnusedParameters`). `npm run build`
  must pass with zero errors.
- Keep modules small and single-purpose: `game.ts` (loop/state/AI/
  scoring), `data.ts` (champion roster + counter table), `audio.ts`
  (synth), `storage.ts` (Top 5), `types.ts` (shared types), `main.ts`
  (boot + DOM rendering).
- No dependencies beyond Vite + TypeScript for the game itself.
- Every gameplay number (timers, bonuses, penalties, grade thresholds)
  lives in one constants block at the top of `game.ts` — never magic
  numbers scattered through the code.
- Expose a minimal test hook `window.__duel` (state + draft helpers) for
  the Playwright smoke test. Mark it clearly as test-only.

## Game feel (non-negotiable)
- Juice on every meaningful event: particle bursts on picks and lane
  reveals, screen shake on timeout, synth sound on pick/counter/
  timeout/reveal/win/lose.
- The decision must always be legible: every card shows power, role,
  element, synergy, and a COUNTERS RIVAL badge when it counters the
  rival's pick; every pick shows its full points breakdown.
- Never silently punish the player: the shot clock is always visible
  while it runs, and a timeout auto-pick is flagged in the breakdown.

## Verification
- After any change: `npm run build`, then `npm run test:smoke`.
- Run the game and play-test it (Playwright) before calling anything done.
  Do not trust "tests pass" alone for game feel — check behaviour on screen.
