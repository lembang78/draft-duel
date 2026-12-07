// DRAFT DUEL v1 smoke test — headless Chromium via playwright-core.
// Usage: npm run test:smoke   (starts `vite dev`, runs checks, kills it)
// Exit 0 = all checks pass, 1 = any failure. No console errors allowed.
//
// Scoring fixtures (champion data in src/data.ts):
//   kestrel: Duelist, Ember, Dive, 88  |  marrow: Vanguard, Thorn, Teamfight, 82
//   sable:   Duelist, Tide, Dive, 79   |  bramble: Sentinel, Thorn, Teamfight, 74
//   coral:   Controller, Tide, Poke, 77|  wren: Sentinel, Volt, Teamfight, 71
//   nyx:     Duelist, Volt, Dive, 91   |  flint: Vanguard, Ember, Dive, 84
// Counter cycle: Ember > Thorn > Tide > Volt > Ember.

import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = chromium.executablePath();

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findAvailablePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('could not find an available local port');
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
  return address.port;
}

async function waitForServer(proc, baseUrl, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(baseUrl);
      if (res.ok) return true;
    } catch { /* not up yet */ }
    if (proc.exitCode !== null) throw new Error(`dev server exited early (code ${proc.exitCode})`);
    await sleep(400);
  }
  throw new Error('dev server did not come up in time');
}

async function main() {
  if (!fs.existsSync(CHROME)) throw new Error(`chromium binary not found at ${CHROME}`);
  const port = await findAvailablePort();
  const baseUrl = `http://127.0.0.1:${port}/`;
  // Run Vite's JS CLI via Node so this works on Windows and server.kill() ends it.
  const server = spawn(process.execPath, [
    path.join(PROJECT, 'node_modules/vite/bin/vite.js'),
    '--host', '127.0.0.1',
    '--port', String(port),
    '--strictPort',
  ], { cwd: PROJECT, stdio: 'ignore' });
  let browser = null;
  const consoleErrors = [];
  try {
    await waitForServer(server, baseUrl);
    browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
    const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`));

    const state = () => page.evaluate(() => window.__duel.state());
    const lastPick = () => page.evaluate(() => window.__duel.lastPick());
    const startGame = async () => {
      await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
      await page.click('#start-btn');
      await sleep(400);
    };

    // ---------- Section A: load, start, rival AI ----------
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
    check('page loads, menu visible', await page.locator('#app').isVisible());
    check('menu shows Top 5 section', (await page.locator('#menu-top5').textContent())?.includes('TOP 5') ?? false);

    await page.click('#start-btn');
    await sleep(400);
    let s = await state();
    check('duel starts (phase=draft, round=1)', s.phase === 'draft' && s.round === 1, `phase=${s.phase} round=${s.round}`);
    check('trio of 3 cards visible', (await page.locator('.card').count()) === 3);
    check('rival pick shown', ((await page.locator('#rival-pick').textContent()) ?? '').trim().length > 0);

    // Rival AI: with an all-Ember team, a round-5 rival pick must be Volt
    // (Volt beats Ember). Highest-power Volt left is nyx (91).
    await page.evaluate(() => window.__duel.forceDraft('marrow', ['sable', 'coral', 'gale']));
    await page.evaluate(() => window.__duel.setTeam(['kestrel', 'flint', 'emberlyn']));
    const ai = await page.evaluate(() => window.__duel.aiPick(5));
    check('rival AI counters your team in round 5 (nyx, Volt)', ai === 'nyx', `aiPick=${ai}`);

    // ---------- Section B: scoring math, timeout, full duel ----------
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
    await page.click('#start-btn');
    await sleep(1200);
    s = await state();
    check('12-second shot clock counts down', s.clock < 12 && s.clock > 9, `clock=${s.clock}`);
    check('shot clock urgency starts normal', s.urgency === 'normal', `urgency=${s.urgency}`);
    await page.evaluate(() => window.__duel.setClock(4.5));
    s = await state();
    check('warning urgency is visible on clock and draft',
      s.urgency === 'warning' && await page.locator('#clock-wrap.clock-warning').count() === 1 &&
      await page.locator('#draft.clock-warning').count() === 1,
      `urgency=${s.urgency}`);
    await page.evaluate(() => window.__duel.setClock(2.5));
    s = await state();
    check('urgent clock feedback is visible',
      s.urgency === 'urgent' && await page.locator('#clock-wrap.clock-urgent').count() === 1 &&
      await page.locator('#draft.clock-urgent').count() === 1,
      `urgency=${s.urgency}`);

    // Round 1: kestrel (Ember 88) vs marrow (Thorn) — counter +12, role +15.
    await page.evaluate(() => window.__duel.forceDraft('marrow', ['kestrel', 'sable', 'iris']));
    await sleep(150);
    check('counter badge shown on counter card', (await page.locator('.card-counter').count()) === 1);
    await page.click('.card[data-i="0"]');
    await sleep(200);
    let p = await lastPick();
    check('counter math (kestrel = 88+15+12 = 115)',
      !!p && p.points === 115 && p.roleBonus === 15 && p.counterBonus === 12,
      p ? `points=${p.points} role=${p.roleBonus} counter=${p.counterBonus}` : 'no pick');
    s = await state();
    check('round advances to 2 after pick', s.round === 2 && s.picks === 1, `round=${s.round} picks=${s.picks}`);

    // Round 2: keyboard pick. sable (Tide 79) vs bramble (Thorn) — dup role
    // -10 (Duelist already covered), synergy +8 (kestrel is Dive).
    await page.evaluate(() => window.__duel.forceDraft('bramble', ['sable', 'coral', 'gale']));
    await sleep(150);
    await page.keyboard.press('1');
    await sleep(200);
    p = await lastPick();
    check('keyboard pick + dup/synergy math (sable = 79-10+8 = 77)',
      !!p && p.points === 77 && p.dupPenalty === 10 && p.synergyBonus === 8,
      p ? `points=${p.points} dup=${p.dupPenalty} synergy=${p.synergyBonus}` : 'no pick');

    // Round 3: coral (Tide 77) vs wren (Volt) — role +15, counter +12 (Tide > Volt).
    await page.evaluate(() => window.__duel.forceDraft('wren', ['coral', 'zephyr', 'gale']));
    await sleep(150);
    await page.click('.card[data-i="0"]');
    await sleep(200);
    p = await lastPick();
    check('role + counter math (coral = 77+15+12 = 104)',
      !!p && p.points === 104 && p.roleBonus === 15 && p.counterBonus === 12,
      p ? `points=${p.points}` : 'no pick');

    // Round 4: timeout auto-pick, -5 penalty.
    await page.evaluate(() => window.__duel.forceDraft('onyx', ['gale', 'solace', 'thornwick']));
    await page.evaluate(() => window.__duel.setClock(0.3));
    await sleep(1500);
    s = await state();
    p = await lastPick();
    check('timeout auto-picks with -5 penalty',
      !!p && p.autoPicked === true && p.timeoutPenalty === 5 && s.picks === 4,
      p ? `auto=${p.autoPicked} penalty=${p.timeoutPenalty} picks=${s.picks}` : 'no pick');
    check('timeout penalty is clearly flagged in the pick breakdown',
      (await page.locator('.timeout-flag').textContent())?.includes('TIMEOUT — auto-picked') ?? false);

    // Round 5: nyx (Volt 91) vs flint (Ember) — dup role -10, synergy +16
    // (kestrel + sable are Dive), counter +12 (Volt > Ember).
    await page.evaluate(() => window.__duel.forceDraft('flint', ['nyx', 'iris', 'zephyr']));
    await sleep(150);
    await page.click('.card[data-i="0"]');
    await sleep(300);
    p = await lastPick();
    check('late-round math (nyx = 91-10+16+12 = 109)',
      !!p && p.points === 109 && p.dupPenalty === 10 && p.synergyBonus === 16 && p.counterBonus === 12,
      p ? `points=${p.points} dup=${p.dupPenalty} synergy=${p.synergyBonus} counter=${p.counterBonus}` : 'no pick');
    s = await state();
    check('duel phase reached (5 lanes)', s.phase === 'duel' && s.lanes === 5, `phase=${s.phase} lanes=${s.lanes}`);
    check('duel screen visible with 5 lane rows',
      await page.locator('#duel:not(.hidden)').isVisible() && (await page.locator('.lane').count()) === 5);

    // Resolve the duel and check the end screen.
    await page.evaluate(() => window.__duel.resolveFast());
    await sleep(400);
    s = await state();
    const bd = await page.evaluate(() => window.__duel.breakdown());
    check('duel resolves (phase=over, end visible)',
      s.phase === 'over' && await page.locator('#end:not(.hidden)').isVisible(), `phase=${s.phase}`);
    check('result WIN, grade A, total = team + 150 win bonus',
      !!bd && bd.result === 'WIN' && bd.grade === 'A' && bd.total === bd.teamTotal + 150,
      bd ? `result=${bd.result} grade=${bd.grade} total=${bd.total} team=${bd.teamTotal}` : 'no breakdown');
    const shareText = (await page.locator('#share-text').textContent()) ?? '';
    check('shareable result card present', shareText.includes('DRAFT DUEL') && shareText.includes('Grade A'),
      shareText.slice(0, 80));

    // Top 5: save with initials, persists across reload.
    const saveVisible = await page.locator('#initials-row:not(.hidden)').isVisible().catch(() => false);
    if (saveVisible) {
      await page.fill('#initials', 'TST');
      await page.click('#save-score-btn');
      await sleep(300);
      const endTop5 = (await page.locator('#end-top5').textContent()) ?? '';
      check('Top 5 saves initials', endTop5.includes('TST'), endTop5.slice(0, 80));
    } else {
      check('Top 5 saves initials', true, 'score did not qualify for Top 5 (skipped)');
    }
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#menu-top5', { timeout: 8000 });
    const menuTop5 = (await page.locator('#menu-top5').textContent()) ?? '';
    check('Top 5 persists across reload', menuTop5.includes('TST'), menuTop5.slice(0, 80));

    // Verify the regular duel stages and reveals each lane in order.
    await page.click('#start-btn');
    await page.evaluate(() => {
      for (let i = 0; i < 5; i++) window.__duel.pick(0);
    });
    await page.waitForSelector('#duel:not(.hidden) .lane-upcoming', { timeout: 8000 });
    check('first lane is staged before the reveal',
      await page.locator('#lane-1.lane-upcoming').count() === 1 &&
      await page.locator('.lane-revealed').count() === 0);
    for (let expectedCount = 1; expectedCount <= 5; expectedCount++) {
      await page.waitForFunction(
        (count) => document.querySelectorAll('.lane-revealed').length >= count,
        expectedCount,
        { timeout: 4000 },
      );
      const revealedIds = await page.locator('.lane-revealed').evaluateAll((rows) => rows.map((row) => row.id));
      check(`lane ${expectedCount} reveals in sequence`,
        revealedIds.length === expectedCount && revealedIds.every((id, i) => id === `lane-${i + 1}`),
        revealedIds.join(', '));
      if (expectedCount < 5) {
        check(`lane ${expectedCount + 1} is staged next`,
          await page.locator(`#lane-${expectedCount + 1}.lane-upcoming`).count() === 1);
      }
    }
    check('final lane gets a distinct result hold',
      await page.locator('#lane-5.lane-final').count() === 1 &&
      await page.locator('#duel.duel-result-hold').count() === 1 &&
      await page.locator('#end:not(.hidden)').count() === 0);
    await page.waitForSelector('#end:not(.hidden)', { timeout: 4000 });
    s = await state();
    check('final screen waits until sequential reveal completes',
      s.phase === 'over' && await page.locator('#end:not(.hidden)').isVisible(), `phase=${s.phase}`);

    // No console errors anywhere.
    check('no console/page errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
  if (failed.length > 0) {
    console.log('FAILED: ' + failed.map((f) => f.name).join(', '));
    process.exit(1);
  }
}

main().catch((e) => {
  console.error('SMOKE TEST ERROR:', e.message);
  process.exit(1);
});
