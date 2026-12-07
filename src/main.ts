// DRAFT DUEL — boot + DOM wiring (menu, HUD, draft cards, duel lanes,
// end screen, Top 5, share card).
// The game logic lives in game.ts; this file renders it into the DOM.

import { beats } from './data';
import { Game } from './game';
import type { ClockUrgency, DraftView, HudRefs } from './game';
import type { Champion, LaneResult, PickResult, ScoreBreakdown, ScoreEntry } from './types';
import { loadTop5 } from './storage';
import './style.css';

const $ = (id: string): HTMLElement => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing element #${id}`);
  return el;
};

const canvas = $('fx') as HTMLCanvasElement;
const hudEl = $('hud');
const menuEl = $('menu');
const draftEl = $('draft');
const duelEl = $('duel');
const endEl = $('end');

function elColor(el: Champion['element']): string {
  return { Ember: '#ff6b35', Tide: '#22d3ee', Volt: '#ffd32a', Thorn: '#7cfc98' }[el];
}

function chip(c: Champion): string {
  return `<span class="chip" style="--el:${elColor(c.element)}" title="${c.name} — ${c.role}, ${c.element}, power ${c.power}">${c.name} <b>${c.power}</b></span>`;
}

function renderTop5(el: HTMLElement, list: ScoreEntry[], highlightScore?: number): void {
  if (list.length === 0) {
    el.innerHTML = '<h3>TOP 5 TODAY</h3><p>No scores yet today — be the first.</p>';
    return;
  }
  el.innerHTML = '<h3>TOP 5 TODAY</h3>' + list
    .map((e, i) => `<div class="row${highlightScore === e.score ? ' me' : ''}"><span>${i + 1}. ${e.name}</span><span>${e.score}${e.win ? ' ★' : ''}</span></div>`)
    .join('');
}

function breakdownLine(p: PickResult): string {
  const parts: string[] = [`Power ${p.power}`];
  if (p.roleBonus > 0) parts.push(`Role +${p.roleBonus}`);
  if (p.synergyBonus > 0) parts.push(`Synergy +${p.synergyBonus}`);
  if (p.counterBonus > 0) parts.push(`Counter +${p.counterBonus}`);
  if (p.dupPenalty > 0) parts.push(`Dup role −${p.dupPenalty}`);
  if (p.timeoutPenalty > 0) parts.push(`Timeout −${p.timeoutPenalty}`);
  return parts.join(' · ');
}

function cardHtml(c: Champion, i: number, rival: Champion): string {
  const counters = beats(c.element, rival.element);
  return `<button class="card" data-i="${i}" style="--el:${elColor(c.element)}">
    <span class="card-key">${i + 1}</span>
    <span class="card-power">${c.power}</span>
    <span class="card-name">${c.name}</span>
    <span class="card-role">${c.role}</span>
    <span class="card-el"><span class="dot"></span>${c.element}</span>
    <span class="card-tag">${c.synergy}</span>
    ${counters ? '<span class="card-counter">COUNTERS RIVAL!</span>' : ''}
  </button>`;
}

function renderDraft(view: DraftView): void {
  draftEl.classList.remove('hidden');
  duelEl.classList.add('hidden');
  $('rival-pick').innerHTML = chip(view.rival);
  const trioEl = $('trio');
  trioEl.innerHTML = view.trio.map((c, i) => cardHtml(c, i, view.rival)).join('');
  trioEl.querySelectorAll<HTMLButtonElement>('.card').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rect = btn.getBoundingClientRect();
      const appRect = $('app').getBoundingClientRect();
      const x = rect.left - appRect.left + rect.width / 2;
      const y = rect.top - appRect.top + rect.height / 2;
      game.burstAt(x, y, elColor(view.trio[Number(btn.dataset.i)].element), 18);
      game.pick(Number(btn.dataset.i));
    });
  });
  $('my-team').innerHTML = view.yourTeam.map(chip).join('') || '<span class="empty">—</span>';
  $('rival-team').innerHTML = view.rivalTeam.map(chip).join('') || '<span class="empty">—</span>';
}

const hud: HudRefs = {
  round: $('round'),
  clockNum: $('clock-num'),
  clockFill: $('clock-fill'),
  score: $('score'),
  rivalScore: $('rival-score'),
};

const game = new Game(canvas, hud, {
  onDraft(view: DraftView): void {
    renderDraft(view);
  },

  onClockUrgency(urgency: ClockUrgency): void {
    const warning = urgency === 'warning';
    const urgent = urgency === 'urgent';
    $('clock-wrap').classList.toggle('clock-warning', warning);
    $('clock-wrap').classList.toggle('clock-urgent', urgent);
    draftEl.classList.toggle('clock-warning', warning);
    draftEl.classList.toggle('clock-urgent', urgent);
  },

  onPick(result: PickResult, yourTotal: number, rivalTotal: number): void {
    $('last-pick').innerHTML =
      `Round ${result.round} — <b>${result.champion.name}</b>: ${breakdownLine(result)} = <b>${result.points} pts</b>` +
      (result.autoPicked ? ' <span class="timeout-flag">(TIMEOUT — auto-picked)</span>' : '');
    $('score').textContent = String(yourTotal);
    $('rival-score').textContent = String(rivalTotal);
    $('duel-you').textContent = String(yourTotal);
    $('duel-rival').textContent = String(rivalTotal);
  },

  onDuelStart(lanes: LaneResult[], yourTotal: number, rivalTotal: number): void {
    draftEl.classList.add('hidden');
    duelEl.classList.remove('hidden');
    duelEl.classList.remove('duel-result-hold');
    $('duel-you').textContent = String(yourTotal);
    $('duel-rival').textContent = String(rivalTotal);
    $('lanes').innerHTML = lanes.map((l) =>
      `<div class="lane" id="lane-${l.lane}">
        <span class="lane-num">LANE ${l.lane}</span>
        <span class="lane-you">?</span><span class="lane-vs">vs</span><span class="lane-rival">?</span>
      </div>`).join('');
    $('lanes').firstElementChild?.classList.add('lane-upcoming');
  },

  onDuelLane(lane: LaneResult, yourTotal: number, rivalTotal: number): void {
    const row = $(`lane-${lane.lane}`);
    row.classList.remove('lane-upcoming');
    row.classList.add('lane-revealed');
    row.classList.add(lane.winner === 'you' ? 'won' : lane.winner === 'rival' ? 'lost' : 'draw');
    row.querySelector('.lane-you')!.textContent = `${lane.you.name} ${lane.youPts}`;
    row.querySelector('.lane-rival')!.textContent = `${lane.rivalPts} ${lane.rival.name}`;
    $('duel-you').textContent = String(yourTotal);
    $('duel-rival').textContent = String(rivalTotal);
    const nextRow = row.nextElementSibling;
    if (nextRow) {
      nextRow.classList.add('lane-upcoming');
    } else {
      row.classList.add('lane-final');
      duelEl.classList.add('duel-result-hold');
    }
    const rect = row.getBoundingClientRect();
    const appRect = $('app').getBoundingClientRect();
    game.burstAt(
      rect.left - appRect.left + rect.width / 2,
      rect.top - appRect.top + rect.height / 2,
      lane.winner === 'you' ? '#ffd32a' : lane.winner === 'rival' ? '#e5484d' : '#9aa3c7',
      22,
    );
  },

  onEnd(bd: ScoreBreakdown, top5: ScoreEntry[], canSave: boolean): void {
    hudEl.classList.add('hidden');
    draftEl.classList.add('hidden');
    duelEl.classList.add('hidden');
    endEl.classList.remove('hidden');
    const title = $('end-title');
    title.textContent = bd.result === 'WIN' ? 'VICTORY!' : bd.result === 'LOSS' ? 'DEFEAT' : 'DRAW!';
    title.classList.toggle('lose', bd.result !== 'WIN');
    $('end-reason').textContent =
      bd.result === 'WIN'
        ? `You outdrafted the rival ${bd.teamTotal}–${bd.rivalTotal} (+${bd.winBonus} win bonus).`
        : bd.result === 'LOSS'
          ? `The rival outdrafted you ${bd.rivalTotal}–${bd.teamTotal}. Draft smarter next time.`
          : `Dead even at ${bd.teamTotal}–${bd.rivalTotal}.`;
    $('end-grade').innerHTML = `GRADE <span class="grade-${bd.grade.toLowerCase()}">${bd.grade}</span>`;
    $('end-breakdown').innerHTML =
      `Your team: <b>${bd.teamTotal}</b> &nbsp;·&nbsp; Rival team: <b>${bd.rivalTotal}</b> &nbsp;·&nbsp; Win bonus: <b>${bd.winBonus}</b><br>` +
      `TOTAL: <b>${bd.total}</b>`;
    $('share-text').textContent = bd.shareText;
    const row = $('initials-row');
    row.classList.toggle('hidden', !canSave);
    renderTop5($('end-top5'), top5);
    (window as unknown as { __duelScore?: number }).__duelScore = bd.total;
  },
});

$('start-btn').addEventListener('click', () => {
  menuEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  game.start();
});

$('restart-btn').addEventListener('click', () => {
  endEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  game.start();
});

$('save-score-btn').addEventListener('click', () => {
  const input = $('initials') as HTMLInputElement;
  const list = game.saveScore(input.value.trim() || 'ACE');
  $('initials-row').classList.add('hidden');
  renderTop5($('end-top5'), list, (window as unknown as { __duelScore?: number }).__duelScore);
});

$('copy-btn').addEventListener('click', () => {
  const text = $('share-text').textContent ?? '';
  const done = (): void => $('copied-msg').classList.remove('hidden');
  if (navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(text).then(done, done);
  } else {
    done();
  }
});

window.addEventListener('keydown', (ev) => {
  if (draftEl.classList.contains('hidden')) return;
  if (ev.key === '1' || ev.key === '2' || ev.key === '3') {
    const btn = document.querySelector<HTMLButtonElement>(`.card[data-i="${Number(ev.key) - 1}"]`);
    if (btn) btn.click();
  }
});

// Menu shows today's Top 5 on load.
renderTop5($('menu-top5'), loadTop5());

// Test-only hook for the Playwright smoke test.
(window as unknown as { __duel: unknown }).__duel = {
  state: () => game.debugState(),
  start: () => {
    menuEl.classList.add('hidden');
    hudEl.classList.remove('hidden');
    game.start();
  },
  pick: (i: number) => game.debugPick(i),
  setClock: (s: number) => game.debugSetClock(s),
  forceDraft: (rivalId: string, trioIds: string[]) => game.debugForceDraft(rivalId, trioIds),
  setTeam: (ids: string[]) => game.debugSetTeam(ids),
  aiPick: (round: number) => game.debugAiPick(round),
  resolveFast: () => game.debugResolveFast(),
  breakdown: () => game.debugBreakdown(),
  lastPick: () => game.debugLastPick(),
};
