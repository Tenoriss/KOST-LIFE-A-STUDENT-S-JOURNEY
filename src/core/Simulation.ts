import { events } from './Events';
import type { StatKey } from './types';

export const STAT_KEYS: StatKey[] = ['hunger', 'energy', 'hygiene', 'happiness', 'health', 'focus'];
export const STAT_META: Record<StatKey, { label: string; icon: string; lowLabel: string }> = {
  hunger: { label: 'Hunger', icon: '🍚', lowLabel: 'Hungry' },
  energy: { label: 'Energy', icon: '⚡', lowLabel: 'Tired' },
  hygiene: { label: 'Hygiene', icon: '🚿', lowLabel: 'Unwashed' },
  happiness: { label: 'Happiness', icon: '💛', lowLabel: 'Down' },
  health: { label: 'Health', icon: '❤️', lowLabel: 'Unwell' },
  focus: { label: 'Focus', icon: '🎯', lowLabel: 'Distracted' },
};

export type Activity = 'idle' | 'active' | 'study' | 'sleep' | 'rest' | 'social';

export interface SimulationState {
  stats: Record<StatKey, number>;
  activity: Activity;
}

const BASE_RATES: Record<Activity, Partial<Record<StatKey, number>>> = {
  idle: { hunger: -0.075, energy: -0.07, hygiene: -0.028, happiness: -0.012, focus: -0.02 },
  active: { hunger: -0.1, energy: -0.17, hygiene: -0.032, happiness: -0.015, focus: -0.08 },
  study: { hunger: -0.085, energy: -0.15, hygiene: -0.026, happiness: -0.005, focus: -0.16 },
  social: { hunger: -0.08, energy: -0.1, hygiene: -0.024, happiness: 0.01, focus: -0.04 },
  rest: { hunger: -0.06, energy: 0.05, hygiene: -0.022, happiness: 0.012, focus: 0.06 },
  sleep: { hunger: -0.02, energy: 0.55, hygiene: 0.02, happiness: 0.02, focus: 0.2, health: 0.03 },
};

export class Simulation {
  stats: Record<StatKey, number>;
  activity: Activity = 'idle';
  private activityStart = Date.now();
  private readonly onTick?: () => void;

  constructor(initial?: Partial<Record<StatKey, number>>, onTick?: () => void) {
    this.stats = {
      hunger: 78,
      energy: 74,
      hygiene: 72,
      happiness: 70,
      health: 92,
      focus: 66,
      ...initial,
    };
    this.onTick = onTick;
  }

  getActivityDurationMinutes(): number {
    return (Date.now() - this.activityStart) / 60000;
  }

  setActivity(activity: Activity) {
    this.activity = activity;
    this.activityStart = Date.now();
  }

  adjust(key: StatKey, delta: number) {
    const next = clampStat(this.stats[key] + delta);
    if (next !== this.stats[key]) {
      this.stats[key] = next;
      events.emit('stats:changed', { ...this.stats });
    }
  }

  set(key: StatKey, value: number) {
    this.stats[key] = clampStat(value);
    events.emit('stats:changed', { ...this.stats });
  }

  tick(minutes: number) {
    if (minutes <= 0) return;
    const rates = BASE_RATES[this.activity];
    const hungerPenalty = clampStat((30 - this.stats.hunger) / 30) * 0.9;
    const hygienePenalty = clampStat((26 - this.stats.hygiene) / 26) * 0.9;

    for (const key of STAT_KEYS) {
      const rate = rates[key];
      if (!rate) continue;
      let value = this.stats[key] + rate * minutes;
      if (key === 'health') value -= (hungerPenalty + hygienePenalty) * minutes * 0.3;
      if (key === 'focus' && this.stats.hunger < 30) value -= 0.05 * minutes;
      if (key === 'happiness' && this.stats.hunger < 22) value -= 0.02 * minutes;
      this.stats[key] = clampStat(value);
    }
    // Health recovers slowly when basic needs are comfortable.
    if (this.stats.hunger > 55 && this.stats.hygiene > 45 && this.activity !== 'sleep') {
      this.stats.health = clampStat(this.stats.health + 0.012 * minutes);
    }
    if (this.onTick) this.onTick();
  }

  efficiency(): number {
    // How productive the character is right now (0.45 - 1.0).
    let multiplier = 1;
    if (this.stats.focus < 25) multiplier -= 0.28;
    else if (this.stats.focus < 45) multiplier -= 0.12;
    if (this.stats.energy < 20) multiplier -= 0.22;
    else if (this.stats.energy < 40) multiplier -= 0.08;
    if (this.stats.hunger < 18) multiplier -= 0.2;
    return Math.max(0.45, multiplier);
  }
}

export function clampStat(value: number) {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(100, value));
}
