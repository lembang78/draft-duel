# DRAFT DUEL

Head-to-head draft battle minigame for the **Cloud9 x JetBrains
Hackathon 2026, Category 3 (Event Mini Game)**. Third of three minigames
(CLUTCH! → BOOM OR BUST → DRAFT DUEL), all TypeScript + Vite, all art
drawn in code, all sound via WebAudio synth.

## The game

5 rounds. Each round the rival picks first — then **you pick 1 of 3
champion cards** (click, or keys 1/2/3) before the **12-second shot
clock** runs out. Timeout is a random auto-pick, −5 pts.

Every pick scores: **power** + **+15** first time a role is covered +
**+8** per teammate sharing your synergy tag + **+12** when your element
counters the rival's pick − **10** for a duplicate role. Elements
counter each other: Ember > Thorn > Tide > Volt > Ember.

After 5 rounds the **duel resolves lane by lane** — higher team total
wins, +150 bonus, and the final score earns a grade (S/A/B/C). The
result card is shareable (copy button), and the Top 5 scores of the day
persist in localStorage.

Later rounds get harder: the rival drafts smarter (it counters your
team's dominant element) and the offered trios get closer in power, so
the pick is about bonuses and counters, not raw power.

## Run it

```bash
npm install
npm run dev        # http://127.0.0.1:5175
npm run test:smoke # Playwright headless Chromium
npm run build      # tsc strict + vite build
```


## Play it / watch it
- Live demo: https://lembang78.github.io/draft-duel/
- Demo video: https://youtu.be/_lOduR3e_Nk
- Verified: `npm run build` clean, Playwright smoke test 38/38 passing, zero console errors.

## What's Next
- Booth mode: attract screen, one-button restart, and a daily Top 5 that resets for each event day.
- Touch controls so the game runs on a booth tablet, not just mouse/keyboard.
- A second difficulty tier for returning players who already topped the board.
