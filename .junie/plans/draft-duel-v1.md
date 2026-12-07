# DRAFT DUEL v1 — implementation plan

> Plan-mode artifact (Junie playbook: Ask → Plan → Code → verify).
> Status: scaffold written on the VM 7 Dec 2026 (compiling core: draft
> rounds, rival AI, scoring, duel resolution, grades, share card, Top 5,
> smoke test). Junie on Roby's laptop (WebStorm/Air) finishes v1 from
> this plan: juice polish, tuning from real playtests, verification.
> NOTE: Junie CLI is installed on the VM (v1468.30) and authenticated, but
> the VM's egress proxy blocks its LLM calls (its HTTP client ignores proxy
> settings). That is why v1 is finished in WebStorm on the laptop, where
> Junie runs on the laptop's own network.

## Goal
Playable v1 of DRAFT DUEL: a 5-round head-to-head draft battle in the
browser — the rival picks first, you answer with 1 of 3 champion cards
before a 15-second shot clock, then the duel resolves lane by lane.
Must be more interesting than a plain pick-the-biggest-number game: the
pick is a real decision (role coverage, synergy, element counters,
escalating rival), and the duel resolution is the payoff.

## Stack
TypeScript + DOM cards + particle canvas overlay, Vite. No game
dependencies. WebAudio synth for sound. localStorage for Top 5.
Playwright (headless Chromium) smoke test.

## Files
- `package.json`, `tsconfig.json` (strict), `vite.config.ts` (port 5175)
- `index.html` — HUD + draft screen + duel screen + menu/end overlays
- `src/style.css` — dark arena styling, draft cards, lanes, overlays
- `src/types.ts` — `Role`, `Element`, `Synergy`, `Champion`, `PickResult`,
  `LaneResult`, `ScoreBreakdown`
- `src/data.ts` — 15 fictional champions + counter table
  (Ember > Thorn > Tide > Volt > Ember)
- `src/audio.ts` — `Sfx` class: tone/noise synth helpers + named effects
- `src/storage.ts` — Top 5 of the day in localStorage (`duel.top5.<date>`)
- `src/game.ts` — `Game` class: loop, draft rounds, rival AI, scoring,
  duel resolution, grades, particles, shake
- `src/main.ts` — boot, DOM wiring, `window.__duel` test hook
- `tests/smoke.mjs` — Playwright smoke test (no console errors, pick
  flow, scoring math spot-checks, timeout auto-pick, rival AI counters,
  duel resolution, grade, share card, Top 5 persistence)
- `.junie/guidelines.md`, `.junie/plans/draft-duel-v1.md` (this file)
- `.idea/` — WebStorm project files + `npm run dev` run configuration

## Game design (v1)
- App 960×640. DOM cards for the draft (text-heavy, hover states), a
  transparent canvas overlay for particle bursts and floating text.
- Roster: 15 fictional champions (no Riot IP). 5 roles × 3 each
  (Vanguard / Duelist / Controller / Sentinel / Initiator), 4 elements
  (Ember / Tide / Volt / Thorn), 3 synergy tags × 5 each (Dive / Poke /
  Teamfight), power 69–91.
- Round: rival picks first (shown on screen), then you pick 1 of 3
  offered cards — click or keys 1/2/3 — within a 15-second shot clock.
  Timeout is a random auto-pick with a −5 penalty, flagged in the
  breakdown.
- Scoring per pick: power + role bonus +15 (first time the role is
  covered) + synergy +8 per teammate already sharing the tag + counter
  +12 (your element beats the rival's pick this round) − duplicate-role
  penalty −10 − timeout penalty −5. The full breakdown is shown after
  every pick so the decision stays legible.
- Escalation: round 1 the rival picks at random; rounds 2–4 it counters
  your team's dominant element 70% of the time; round 5 it always
  counters when it can. Rounds 4–5 the offered trios are close in power
  (spread ≤ 10), so the pick is about bonuses, not raw power.
- Duel: after 5 rounds, 5 lane matchups (one per round) reveal one by
  one (~0.9 s apart). Team totals are compared; the winner gets +150.
  Final score earns a grade: S ≥ 700, A ≥ 600, B ≥ 500, C below.
- End screen: win/lose/draw banner, grade, breakdown, a shareable
  result card (copy button), Top 5 of the day with initials, persists
  across reload.
- Juice: particle bursts on picks and lane reveals, screen shake on
  timeout, WebAudio synth for pick/counter/timeout/tick/reveal/win/lose.
  The shot clock bar drains in the HUD; the counter badge is always
  visible on cards that counter the rival.

## Verification (acceptance)
1. `npm run dev` serves the game on port 5175; loads with zero console
   errors.
2. Playwright smoke test passes: load, start, trio of 3 cards, rival AI
   counters in round 5, scoring math spot-checks (kestrel 115, sable 77,
   coral 104, nyx 109), timeout auto-pick −5, full 5-round duel resolves
   with WIN + grade A, share card present, Top 5 persists across reload.
3. Each rule verified via the `__duel` hook: counter bonus, role bonus,
   synergy bonus, duplicate-role penalty, timeout penalty, rival AI,
   duel resolution, grade thresholds.
4. Files + exact run/play commands listed in the final report.

## Out of scope for v1 (later phases)
Demo video, GitHub repo, Devpost submission, difficulty tuning from real
playtests (shot clock, bonus values, grade thresholds, rival smart
chance), mobile/touch controls, extra modes.
