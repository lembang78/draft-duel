// Shared types for DRAFT DUEL.

export type Role = 'Vanguard' | 'Duelist' | 'Controller' | 'Sentinel' | 'Initiator';
export type Element = 'Ember' | 'Tide' | 'Volt' | 'Thorn';
export type Synergy = 'Dive' | 'Poke' | 'Teamfight';

export interface Champion {
  id: string;
  name: string;
  role: Role;
  element: Element;
  synergy: Synergy;
  power: number;
}

export interface PickResult {
  round: number;
  champion: Champion;
  rival: Champion;
  power: number;
  roleBonus: number;
  synergyBonus: number;
  counterBonus: number;
  dupPenalty: number;
  timeoutPenalty: number;
  points: number;
  autoPicked: boolean;
}

export interface LaneResult {
  lane: number;
  you: Champion;
  rival: Champion;
  youPts: number;
  rivalPts: number;
  winner: 'you' | 'rival' | 'draw';
}

export interface ScoreEntry {
  name: string;
  score: number;
  win: boolean;
}

export type DuelResult = 'WIN' | 'LOSS' | 'DRAW';
export type Grade = 'S' | 'A' | 'B' | 'C';

export interface ScoreBreakdown {
  total: number;
  teamTotal: number;
  rivalTotal: number;
  winBonus: number;
  result: DuelResult;
  grade: Grade;
  picks: PickResult[];
  lanes: LaneResult[];
  shareText: string;
}
