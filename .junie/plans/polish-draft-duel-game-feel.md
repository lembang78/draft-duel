---
sessionId: session-261207-192556-1my3
---

# Requirements

### Overview & Goals
Make draft picks feel more urgent and the five-lane duel reveal more suspenseful, while preserving the existing visual identity and legible scoring. Use the reported 455–471 loss as a close-game baseline, not a reason to force a win.

### Scope
- Escalate shot-clock tension with visible urgency cues and stronger final-seconds audio/visual feedback.
- Give each lane reveal a clearer anticipation and payoff, with a more deliberate final result beat.
- Tune clock and reveal pacing through a full browser play-through.
- Keep existing scoring bonuses and penalties unless repeated play-testing—not this single close result—shows a specific scoring problem.
- Preserve the visible shot clock, auto-pick penalty flag, full pick breakdown, fictional roster, and no-new-dependencies constraint.

# Technical Design

### Current Implementation
`src/game.ts` owns gameplay constants, the countdown/update loop, HUD synchronization, reveal cadence, and test hooks. Its callbacks connect to DOM rendering in `src/main.ts`; `src/audio.ts` provides WebAudio cues; `src/style.css` currently gives cards hover feedback and lanes immediate result colors. `index.html` describes the current 15-second clock. `tests/smoke.mjs` asserts fixed scoring fixtures and uses `resolveFast()` for the final duel, so it does not currently verify the actual lane-by-lane pacing.

### Key Decisions
- Keep the existing game-loop and callback architecture; add no subsystem or dependency.
- Keep gameplay timing thresholds and values in the constants block at the top of `src/game.ts`. Use an initial 12-second clock target and tune it against a complete play-through.
- Preserve current scoring constants initially. A single 16-point loss is not enough evidence to change scoring balance.
- Keep presentation accessible and legible: urgency and reveal effects must not hide card attributes, score breakdowns, or countdown information.

### Proposed Changes
- In `src/game.ts`, update the clock target and add escalating warning/tick behavior; tune reveal cadence and final-result hold after observing a real run.
- In `src/main.ts` and `src/style.css`, communicate clock urgency and distinguish an upcoming lane from a revealed lane with short, clear animations. Retain the current lane result colors and displayed points.
- In `src/audio.ts`, strengthen the final-second warning and lane-reveal stinger using the existing synth helpers.
- Update the timer copy in `index.html` to match the tuned clock.
- Extend `tests/smoke.mjs` to cover the urgency state and real sequential lane reveal while retaining the existing scoring and timeout assertions.

# Testing

### Validation Approach
- After each implementation change, run `npm run build` followed by `npm run test:smoke`; use `npm.cmd` equivalents if `npm` is unavailable in the Windows environment.
- Play a complete five-round duel in the browser with the normal timer and reveal flow, rather than relying only on `resolveFast()`.

### Key Scenarios
- Confirm the countdown remains visible, urgency escalates near expiry, ticks are audible, and timeout still auto-picks with its penalty clearly flagged.
- Confirm draft cards and their power, role, element, synergy, counter badge, and full points breakdown remain legible during urgency feedback.
- Confirm lane results appear sequentially with anticipation and impact, totals update correctly, and the final outcome waits for the reveal to finish.
- Confirm existing scoring fixture checks, no-console-error smoke assertion, and complete game-to-end-screen flow continue to pass.

### Tuning Guardrail
Use the 455–471 play result as context, not a target to reverse. Adjust clock/reveal timings based on the observed pace of a full run; change scoring only if further play-tests identify repeatable imbalance.

# Delivery Steps

### ✓ Step 1: Add escalating shot-clock and pick feedback
Draft decisions have a more urgent, readable countdown with a tuned initial 12-second clock target.

- Update clock and urgency thresholds in the constants block in `src/game.ts`; add escalating final-seconds ticks while preserving the existing timeout auto-pick and penalty behavior.
- Wire urgency state through the existing HUD synchronization and add restrained clock/card feedback in `src/style.css`; keep card details readable.
- Strengthen the final-seconds synth cue in `src/audio.ts` and update the clock copy in `index.html`.
- Extend relevant checks in `tests/smoke.mjs`; after these changes run `npm run build` then `npm run test:smoke` (or `npm.cmd` equivalents if needed).

### ✓ Step 2: Stage and dramatize lane-by-lane duel reveals
The duel presents each unresolved lane as a suspense beat and each result as a distinct payoff.

- Tune `DUEL_REVEAL_MS` and the final reveal hold in `src/game.ts` after an initial browser observation; keep both values in the gameplay constants block.
- Use the existing `onDuelStart` and `onDuelLane` flow in `src/main.ts` to mark the upcoming lane and animate each revealed result without changing score calculation.
- Add focused anticipation/reveal styling in `src/style.css` and a richer rising reveal cue in `src/audio.ts`.
- Update `tests/smoke.mjs` to verify normal sequential reveal behavior in addition to the fast-resolve scoring check; then run `npm run build` followed by `npm run test:smoke`.

### ✓ Step 3: Tune and verify a complete browser play-through
Clock and reveal pacing are calibrated from a complete playable duel, with scoring fixtures intact unless repeated evidence supports a change.

- Play a full five-round game in the browser using the normal shot clock and sequential duel reveal; observe whether decisions feel pressured but fair and whether lane outcomes remain easy to follow.
- Make any evidence-based timing adjustments in the constants block in `src/game.ts`; do not change scoring solely to compensate for the reported 16-point loss.
- After every adjustment, run `npm run build` and `npm run test:smoke` in that order, then repeat the browser play-test and check the visible countdown, pick feedback, reveal sequence, final result, and console.