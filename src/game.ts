// DRAFT DUEL — core game: draft rounds, rival AI, scoring, duel
// resolution, particles.
//
// The loop: 5 rounds. Each round the rival picks first (shown on screen),
// then YOU pick 1 of 3 offered champion cards before the 12-second shot
// clock runs out. Each pick scores: power + role-coverage bonus +
// synergy bonus + element-counter bonus - duplicate-role penalty
// (-5 more on a timeout auto-pick). After 5 rounds the duel resolves:
// 5 lane matchups are revealed one by one, team totals are compared,
// the winner gets a bonus, and the final score earns a grade S/A/B/C.

import { Sfx } from './audio';
import { beats, championById, CHAMPIONS } from './data';
import { loadTop5, qualifies, saveScore as storeScore } from './storage';
import type {
  Champion,
  DuelResult,
  Element,
  Grade,
  LaneResult,
  PickResult,
  ScoreBreakdown,
  ScoreEntry,
} from './types';

export interface HudRefs {
  round: HTMLElement;
  clockNum: HTMLElement;
  clockFill: HTMLElement;
  score: HTMLElement;
  rivalScore: HTMLElement;
}

export type ClockUrgency = 'normal' | 'warning' | 'urgent';

export interface DraftView {
  round: number;
  rival: Champion;
  trio: Champion[];
  clock: number;
  yourTeam: Champion[];
  rivalTeam: Champion[];
  yourTotal: number;
  rivalTotal: number;
}

export interface GameCallbacks {
  onDraft(view: DraftView): void;
  onClockUrgency(urgency: ClockUrgency): void;
  onPick(result: PickResult, yourTotal: number, rivalTotal: number): void;
  onDuelStart(lanes: LaneResult[], yourTotal: number, rivalTotal: number): void;
  onDuelLane(lane: LaneResult, yourTotal: number, rivalTotal: number): void;
  onEnd(bd: ScoreBreakdown, top5: ScoreEntry[], canSave: boolean): void;
}

// ---- All gameplay numbers live here. Tune these, nowhere else. ----
const W = 960;
const H = 640;
const ROUNDS = 5;
const SHOT_CLOCK = 12;
const CLOCK_WARNING_SECONDS = 5;
const CLOCK_URGENT_SECONDS = 3;
const CLOCK_CRITICAL_SECONDS = 1;
const ROLE_BONUS = 15; // first time a role is covered on your team
const SYNERGY_BONUS = 8; // per teammate already sharing the synergy tag
const COUNTER_BONUS = 12; // your element beats the rival's pick this round
const DUP_ROLE_PENALTY = 10; // picking a role already on your team
const TIMEOUT_PENALTY = 5; // auto-pick on shot-clock expiry
const WIN_BONUS = 150; // added to your final score when you win the duel
const GRADE_S = 700;
const GRADE_A = 600;
const GRADE_B = 500;
const DUEL_REVEAL_START_MS = 650; // anticipation before the first lane
const DUEL_REVEAL_MS = 1100; // ms between lane reveals
const DUEL_END_HOLD_MS = 2200; // final score hold before the end screen
const TRIO_SPREAD_LATE = 10; // rounds 4-5: trio power spread at most this
const RIVAL_SMART_CHANCE = 0.7; // rounds 2-4: chance the rival counters you

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

type Phase = 'menu' | 'draft' | 'duel' | 'over';

const ELEMENT_COLOR: Record<Element, string> = {
  Ember: '#ff6b35',
  Tide: '#22d3ee',
  Volt: '#ffd32a',
  Thorn: '#7cfc98',
};

export class Game {
  private ctx: CanvasRenderingContext2D;
  private hud: HudRefs;
  private cb: GameCallbacks;
  private sfx = new Sfx();

  private phase: Phase = 'menu';
  private round = 1;
  private clock = SHOT_CLOCK;
  private lastClockSecond = SHOT_CLOCK;
  private clockUrgency: ClockUrgency = 'normal';
  private pool: Champion[] = [];
  private trio: Champion[] = [];
  private rivalPick: Champion | null = null;
  private yourTeam: Champion[] = [];
  private rivalTeam: Champion[] = [];
  private yourPicks: PickResult[] = [];
  private rivalPicks: PickResult[] = [];
  private lanes: LaneResult[] = [];
  private revealIndex = 0;
  private revealTimer = 0;
  private endTimer = 0;
  private lastBreakdown: ScoreBreakdown | null = null;

  private particles: Particle[] = [];
  private floaters: Floater[] = [];
  private shake = 0;
  private raf = 0;
  private last = 0;

  constructor(canvas: HTMLCanvasElement, hud: HudRefs, cb: GameCallbacks) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas 2d not supported');
    this.ctx = ctx;
    this.hud = hud;
    this.cb = cb;
  }

  start(): void {
    this.phase = 'draft';
    this.round = 1;
    this.pool = this.shuffle([...CHAMPIONS]);
    this.trio = [];
    this.rivalPick = null;
    this.yourTeam = [];
    this.rivalTeam = [];
    this.yourPicks = [];
    this.rivalPicks = [];
    this.lanes = [];
    this.revealIndex = 0;
    this.endTimer = 0;
    this.lastBreakdown = null;
    this.particles = [];
    this.floaters = [];
    this.shake = 0;
    this.sfx.unlock();
    this.beginRound(1);
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    const loop = (t: number): void => {
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      if (this.phase === 'draft') this.updateDraft(dt);
      else if (this.phase === 'duel') this.updateDuel(dt);
      this.updateFx(dt);
      this.render();
      if (this.phase !== 'over') this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** Pick trio card `i` (0-2). */
  pick(i: number): void {
    this.pickInternal(i, false);
  }

  saveScore(name: string): ScoreEntry[] {
    if (!this.lastBreakdown) return loadTop5();
    return storeScore(name, this.lastBreakdown.total, this.lastBreakdown.result === 'WIN');
  }

  /** Particle burst at app coords (960x640 space) — called by main.ts. */
  burstAt(x: number, y: number, color: string, n: number): void {
    this.burst(x, y, color, n);
  }

  /** Floating score text at app coords — called by main.ts. */
  floatAt(x: number, y: number, text: string, color: string): void {
    this.floaters.push({ x, y, text, life: 1.3, color });
  }

  private pickInternal(i: number, auto: boolean): void {
    if (this.phase !== 'draft') return;
    const champ = this.trio[i];
    const rival = this.rivalPick;
    if (!champ || !rival) return;
    this.removeFromPool(champ);
    const timeoutPenalty = auto ? TIMEOUT_PENALTY : 0;
    const yourResult = this.scorePick(champ, this.yourTeam, rival, timeoutPenalty, auto);
    const rivalResult = this.scorePick(rival, this.rivalTeam, champ, 0, false);
    this.yourTeam.push(champ);
    this.rivalTeam.push(rival);
    this.yourPicks.push(yourResult);
    this.rivalPicks.push(rivalResult);
    const lane: LaneResult = {
      lane: this.round,
      you: champ,
      rival,
      youPts: yourResult.points,
      rivalPts: rivalResult.points,
      winner: yourResult.points > rivalResult.points ? 'you'
        : rivalResult.points > yourResult.points ? 'rival' : 'draw',
    };
    this.lanes.push(lane);
    if (auto) {
      this.sfx.timeout();
      this.shake = 10;
    } else if (yourResult.counterBonus > 0) {
      this.sfx.counter();
    } else {
      this.sfx.pick();
    }
    this.cb.onPick(yourResult, this.yourTotal(), this.rivalTotal());
    if (this.round >= ROUNDS) {
      this.startDuel();
    } else {
      this.beginRound(this.round + 1);
    }
  }

  private updateDraft(dt: number): void {
    this.clock -= dt;
    const clockSecond = Math.ceil(this.clock);
    if (clockSecond <= CLOCK_WARNING_SECONDS && clockSecond > 0 && clockSecond < this.lastClockSecond) {
      this.lastClockSecond = clockSecond;
      this.sfx.tick(CLOCK_WARNING_SECONDS - clockSecond, clockSecond === CLOCK_CRITICAL_SECONDS);
    }
    if (this.clock <= 0) {
      this.clock = 0;
      const idx = Math.floor(Math.random() * this.trio.length);
      this.pickInternal(idx, true);
      return;
    }
    this.syncHud();
  }

  private updateDuel(dt: number): void {
    if (this.revealIndex < this.lanes.length) {
      this.revealTimer -= dt;
      if (this.revealTimer <= 0) {
        const lane = this.lanes[this.revealIndex];
        this.revealIndex += 1;
        this.revealTimer = DUEL_REVEAL_MS / 1000;
        this.sfx.reveal(lane.lane);
        this.cb.onDuelLane(lane, this.yourTotal(), this.rivalTotal());
        if (this.revealIndex >= this.lanes.length) this.endTimer = DUEL_END_HOLD_MS / 1000;
      }
      return;
    }
    this.endTimer -= dt;
    if (this.endTimer <= 0) this.finish();
  }

  private beginRound(r: number): void {
    this.round = r;
    const rival = this.chooseRival(r);
    if (!rival) throw new Error('draft pool ran out');
    this.removeFromPool(rival);
    this.rivalPick = rival;
    this.trio = this.drawTrio();
    this.clock = SHOT_CLOCK;
    this.lastClockSecond = SHOT_CLOCK;
    this.cb.onDraft(this.draftView());
    this.syncHud();
  }

  /** Rival AI: round 1 is random; later rounds it counters your team's
   * dominant element when it can (always in round 5), else takes the
   * strongest champion left. */
  private chooseRival(r: number): Champion | null {
    if (this.pool.length === 0) return null;
    if (r === 1) return this.pool[Math.floor(Math.random() * this.pool.length)];
    const target = this.dominantElement(this.yourTeam);
    if (target) {
      const counters = this.pool.filter((c) => beats(c.element, target));
      if (counters.length > 0 && (r >= ROUNDS || Math.random() < RIVAL_SMART_CHANCE)) {
        return counters.reduce((a, b) => (b.power > a.power ? b : a));
      }
    }
    return this.pool.reduce((a, b) => (b.power > a.power ? b : a));
  }

  /** Most common element on a team; ties break to the last pick's element. */
  private dominantElement(team: Champion[]): Element | null {
    if (team.length === 0) return null;
    const counts = new Map<Element, number>();
    for (const c of team) counts.set(c.element, (counts.get(c.element) ?? 0) + 1);
    let best: Element = team[team.length - 1].element;
    let bestN = -1;
    for (const [el, n] of counts) {
      if (n > bestN) {
        bestN = n;
        best = el;
      }
    }
    return best;
  }

  /** Three offered champions. Rounds 4-5: the trio's powers are close, so
   * the pick is about bonuses and counters, not raw power. */
  private drawTrio(): Champion[] {
    const sample = (): Champion[] => this.shuffle([...this.pool]).slice(0, 3);
    const spread = (t: Champion[]): number =>
      Math.max(...t.map((c) => c.power)) - Math.min(...t.map((c) => c.power));
    let best = sample();
    if (this.round >= 4) {
      for (let i = 0; i < 25; i++) {
        const t = sample();
        if (spread(t) <= TRIO_SPREAD_LATE) {
          best = t;
          break;
        }
        if (spread(t) < spread(best)) best = t;
      }
    }
    return best;
  }

  private scorePick(
    champ: Champion,
    team: Champion[],
    opp: Champion,
    timeoutPenalty: number,
    auto: boolean,
  ): PickResult {
    const roleCovered = team.some((c) => c.role === champ.role);
    const roleBonus = roleCovered ? 0 : ROLE_BONUS;
    const synergyCount = team.filter((c) => c.synergy === champ.synergy).length;
    const synergyBonus = synergyCount * SYNERGY_BONUS;
    const counterBonus = beats(champ.element, opp.element) ? COUNTER_BONUS : 0;
    const dupPenalty = roleCovered ? DUP_ROLE_PENALTY : 0;
    const points = Math.max(
      0,
      champ.power + roleBonus + synergyBonus + counterBonus - dupPenalty - timeoutPenalty,
    );
    return {
      round: this.round,
      champion: champ,
      rival: opp,
      power: champ.power,
      roleBonus,
      synergyBonus,
      counterBonus,
      dupPenalty,
      timeoutPenalty,
      points,
      autoPicked: auto,
    };
  }

  private startDuel(): void {
    this.phase = 'duel';
    this.revealIndex = 0;
    this.revealTimer = DUEL_REVEAL_START_MS / 1000;
    this.endTimer = 0;
    this.cb.onDuelStart(this.lanes, this.yourTotal(), this.rivalTotal());
    this.syncHud();
  }

  private finish(): void {
    this.phase = 'over';
    cancelAnimationFrame(this.raf);
    const yourTotal = this.yourTotal();
    const rivalTotal = this.rivalTotal();
    const result: DuelResult = yourTotal > rivalTotal ? 'WIN' : yourTotal < rivalTotal ? 'LOSS' : 'DRAW';
    const winBonus = result === 'WIN' ? WIN_BONUS : 0;
    const total = yourTotal + winBonus;
    const grade: Grade = total >= GRADE_S ? 'S' : total >= GRADE_A ? 'A' : total >= GRADE_B ? 'B' : 'C';
    const picksLine = this.yourPicks.map((p) => `${p.champion.name} ${p.points}`).join(' · ');
    this.lastBreakdown = {
      total,
      teamTotal: yourTotal,
      rivalTotal,
      winBonus,
      result,
      grade,
      picks: this.yourPicks,
      lanes: this.lanes,
      shareText: `DRAFT DUEL — ${result}! I drafted ${total} pts (Grade ${grade}) vs Rival ${rivalTotal}. ${picksLine} — Cloud9 x JetBrains`,
    };
    if (result === 'WIN') {
      this.sfx.win();
      this.burst(W / 2, H / 2, '#ffd32a', 60);
    } else {
      this.sfx.lose();
    }
    this.cb.onEnd(this.lastBreakdown, loadTop5(), qualifies(total));
  }

  private yourTotal(): number {
    return this.yourPicks.reduce((s, p) => s + p.points, 0);
  }

  private rivalTotal(): number {
    return this.rivalPicks.reduce((s, p) => s + p.points, 0);
  }

  private draftView(): DraftView {
    return {
      round: this.round,
      rival: this.rivalPick as Champion,
      trio: [...this.trio],
      clock: this.clock,
      yourTeam: [...this.yourTeam],
      rivalTeam: [...this.rivalTeam, ...(this.rivalPick ? [this.rivalPick] : [])],
      yourTotal: this.yourTotal(),
      rivalTotal: this.rivalTotal(),
    };
  }

  private removeFromPool(champ: Champion): void {
    this.pool = this.pool.filter((c) => c.id !== champ.id);
  }

  private shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  private burst(x: number, y: number, color: string, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 180;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.5 + Math.random() * 0.4,
        max: 0.9,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  private updateFx(dt: number): void {
    this.particles = this.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt;
      p.life -= dt;
      return p.life > 0;
    });
    this.floaters = this.floaters.filter((f) => {
      f.y -= 30 * dt;
      f.life -= dt;
      return f.life > 0;
    });
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
  }

  private render(): void {
    const { ctx } = this;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px system-ui, sans-serif';
    for (const f of this.floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  private syncHud(): void {
    this.hud.round.textContent = `ROUND ${this.round}/${ROUNDS}`;
    this.hud.clockNum.textContent = String(Math.max(0, Math.ceil(this.clock)));
    this.hud.clockFill.style.width = `${Math.max(0, Math.min(100, (this.clock / SHOT_CLOCK) * 100))}%`;
    const urgency: ClockUrgency = this.clock <= CLOCK_URGENT_SECONDS ? 'urgent'
      : this.clock <= CLOCK_WARNING_SECONDS ? 'warning' : 'normal';
    if (urgency !== this.clockUrgency) {
      this.clockUrgency = urgency;
      this.cb.onClockUrgency(urgency);
    }
    this.hud.score.textContent = String(this.yourTotal());
    this.hud.rivalScore.textContent = String(this.rivalTotal());
  }

  // ---- Test-only hooks for the Playwright smoke test. ----
  debugState(): {
    phase: string;
    round: number;
    clock: number;
    urgency: ClockUrgency;
    yourTotal: number;
    rivalTotal: number;
    yourTeam: string[];
    rivalTeam: string[];
    trio: string[];
    rival: string | null;
    picks: number;
    lanes: number;
  } {
    return {
      phase: this.phase,
      round: this.round,
      clock: Math.round(this.clock * 10) / 10,
      urgency: this.clockUrgency,
      yourTotal: this.yourTotal(),
      rivalTotal: this.rivalTotal(),
      yourTeam: this.yourTeam.map((c) => c.id),
      rivalTeam: this.rivalTeam.map((c) => c.id),
      trio: this.trio.map((c) => c.id),
      rival: this.rivalPick ? this.rivalPick.id : null,
      picks: this.yourPicks.length,
      lanes: this.lanes.length,
    };
  }

  debugPick(i: number): void {
    this.pick(i);
  }

  debugSetClock(s: number): void {
    this.clock = s;
    this.lastClockSecond = Math.ceil(s);
    this.syncHud();
  }

  /** Force the current round's rival pick + offered trio (test setup). */
  debugForceDraft(rivalId: string, trioIds: string[]): void {
    if (this.phase !== 'draft') return;
    if (this.rivalPick) {
      this.pool.push(this.rivalPick);
      this.rivalTeam = this.rivalTeam.filter((c) => c.id !== this.rivalPick?.id);
    }
    const rival = championById(rivalId);
    if (!rival) throw new Error(`unknown champion ${rivalId}`);
    this.removeFromPool(rival);
    this.rivalPick = rival;
    this.trio = trioIds.map((id) => {
      const c = championById(id);
      if (!c) throw new Error(`unknown champion ${id}`);
      return c;
    });
    this.clock = SHOT_CLOCK;
    this.lastClockSecond = SHOT_CLOCK;
    this.cb.onDraft(this.draftView());
    this.syncHud();
  }

  /** Put champions on your team (test setup for the rival-AI check). */
  debugSetTeam(ids: string[]): void {
    for (const id of ids) {
      const c = championById(id);
      if (!c) throw new Error(`unknown champion ${id}`);
      this.removeFromPool(c);
      this.yourTeam.push(c);
    }
  }

  /** What the rival AI would pick this round, without changing state. */
  debugAiPick(round: number): string | null {
    const c = this.chooseRival(round);
    return c ? c.id : null;
  }

  /** Instantly reveal all lanes and finish the duel. */
  debugResolveFast(): void {
    if (this.phase !== 'duel') return;
    this.revealIndex = this.lanes.length;
    this.finish();
  }

  debugBreakdown(): ScoreBreakdown {
    return (
      this.lastBreakdown ?? {
        total: this.yourTotal(),
        teamTotal: this.yourTotal(),
        rivalTotal: this.rivalTotal(),
        winBonus: 0,
        result: 'DRAW',
        grade: 'C',
        picks: this.yourPicks,
        lanes: this.lanes,
        shareText: '',
      }
    );
  }

  debugLastPick(): PickResult | null {
    return this.yourPicks.length > 0 ? this.yourPicks[this.yourPicks.length - 1] : null;
  }

  debugElementColor(el: Element): string {
    return ELEMENT_COLOR[el];
  }
}
