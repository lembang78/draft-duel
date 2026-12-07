# DRAFT DUEL

Head-to-head draft battle minigame for the **Cloud9 x JetBrains
Hackathon 2026, Category 3 (Event Mini Game)**. Third of three minigames
(CLUTCH! → BOOM OR BUST → DRAFT DUEL), all TypeScript + Vite, all art
drawn in code, all sound via WebAudio synth.

## The game

5 rounds. Each round the rival picks first — then **you pick 1 of 3
champion cards** (click, or keys 1/2/3) before the **15-second shot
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

## Build status

Scaffold + compiling core written on the VM (7 Dec 2026). Junie on the
laptop (WebStorm/Air) finishes v1 from `.junie/plans/draft-duel-v1.md`:
juice polish, tuning from real playtests, verification. CLUTCH! and
BOOM OR BUST (the first two games) are finished the same way.

## First prompt for Junie (paste in WebStorm AI Chat, Junie agent)

> Read `.junie/plans/draft-duel-v1.md` and `.junie/guidelines.md`, then
> finish v1 in Plan mode first: write your implementation plan, let me
> review it, then implement it in Code mode. After every change run
> `npm run build` and `npm run test:smoke`, and play-test the game in the
> browser before calling anything done. Focus on game feel (pick juice,
> duel-reveal drama, shot-clock tension) and tuning the numbers from real
> play. If npm is blocked, use `npm.cmd`.
