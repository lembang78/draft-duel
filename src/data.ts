// DRAFT DUEL champion roster — 15 fictional champions, no Riot IP, no
// real agent/champion names. Roles are VALORANT-style (Vanguard /
// Duelist / Controller / Sentinel / Initiator). Elements counter each
// other rock-paper-scissors style: Ember > Thorn > Tide > Volt > Ember.

import type { Champion, Element } from './types';

/** Element that `a` beats. Ember beats Thorn, Thorn beats Tide, etc. */
export const COUNTERS: Record<Element, Element> = {
  Ember: 'Thorn',
  Thorn: 'Tide',
  Tide: 'Volt',
  Volt: 'Ember',
};

export function beats(a: Element, b: Element): boolean {
  return COUNTERS[a] === b;
}

export const CHAMPIONS: Champion[] = [
  { id: 'kestrel', name: 'Kestrel Vane', role: 'Duelist', element: 'Ember', synergy: 'Dive', power: 88 },
  { id: 'marrow', name: 'Marrow', role: 'Vanguard', element: 'Thorn', synergy: 'Teamfight', power: 82 },
  { id: 'sable', name: 'Sable', role: 'Duelist', element: 'Tide', synergy: 'Dive', power: 79 },
  { id: 'iris', name: 'Iris Kade', role: 'Controller', element: 'Volt', synergy: 'Poke', power: 85 },
  { id: 'bramble', name: 'Bramble', role: 'Sentinel', element: 'Thorn', synergy: 'Teamfight', power: 74 },
  { id: 'nyx', name: 'Nyx', role: 'Duelist', element: 'Volt', synergy: 'Dive', power: 91 },
  { id: 'coral', name: 'Coral', role: 'Controller', element: 'Tide', synergy: 'Poke', power: 77 },
  { id: 'flint', name: 'Flint', role: 'Vanguard', element: 'Ember', synergy: 'Dive', power: 84 },
  { id: 'wren', name: 'Wren', role: 'Sentinel', element: 'Volt', synergy: 'Teamfight', power: 71 },
  { id: 'onyx', name: 'Onyx', role: 'Vanguard', element: 'Tide', synergy: 'Teamfight', power: 80 },
  { id: 'emberlyn', name: 'Emberlyn', role: 'Controller', element: 'Ember', synergy: 'Poke', power: 83 },
  { id: 'zephyr', name: 'Zephyr', role: 'Initiator', element: 'Volt', synergy: 'Poke', power: 76 },
  { id: 'thornwick', name: 'Thornwick', role: 'Initiator', element: 'Thorn', synergy: 'Dive', power: 78 },
  { id: 'gale', name: 'Gale', role: 'Initiator', element: 'Tide', synergy: 'Teamfight', power: 72 },
  { id: 'solace', name: 'Solace', role: 'Sentinel', element: 'Ember', synergy: 'Poke', power: 69 },
];

export function championById(id: string): Champion | undefined {
  return CHAMPIONS.find((c) => c.id === id);
}
