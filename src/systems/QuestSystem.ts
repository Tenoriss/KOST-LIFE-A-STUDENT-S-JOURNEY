import questsData from '../data/quests.json';
import type { QuestState, QuestObjectiveState } from '../core/types';
import { events } from '../core/Events';

export interface QuestDefinition {
  id: string;
  title: string;
  category: 'main' | 'side' | 'daily';
  summary: string;
  objectives: Array<{
    id: string;
    label: string;
    flag?: string;
    counter?: string;
    target?: number;
    scope?: 'day' | 'all';
  }>;
  rewardWallet: number;
  rewardXp: number;
  hint?: string;
}

const DEFINITIONS = questsData as QuestDefinition[];

export interface QuestProgressSnapshot {
  definitions: QuestDefinition[];
  states: QuestState[];
  activeQuestIds: string[];
  completedQuestIds: string[];
  flags: Record<string, boolean>;
  counters: Record<string, number>;
  dayCounters: Record<string, number>;
}

export class QuestSystem {
  readonly definitions: QuestDefinition[];
  readonly states: QuestState[] = [];
  readonly flags = new Set<string>();
  readonly dayFlags = new Set<string>();
  readonly counters: Record<string, number> = {};
  readonly dayCounters: Record<string, number> = {};
  activeQuestIds: string[] = [];
  completedQuestIds: string[] = [];
  private readonly stateById = new Map<string, QuestState>();

  constructor(definitions: QuestDefinition[] = DEFINITIONS) {
    this.definitions = definitions;
    for (const def of definitions) {
      const state: QuestState = {
        id: def.id,
        title: def.title,
        category: def.category,
        summary: def.summary,
        objectives: def.objectives.map((o) => ({ id: o.id, label: o.label, done: false })),
        rewardWallet: def.rewardWallet,
        rewardXp: def.rewardXp,
        completed: false,
        started: false,
      };
      this.states.push(state);
      this.stateById.set(def.id, state);
    }
  }

  startQuest(id: string): boolean {
    const state = this.stateById.get(id);
    if (!state || state.completed) return false;
    if (!state.started) {
      state.started = true;
      if (!this.activeQuestIds.includes(id)) this.activeQuestIds.push(id);
      events.emit('quest:started', { questId: id });
      events.emit('ui:toast', { message: `Quest started: ${state.title}` });
    }
    return true;
  }

  flag(name: string, day = true) {
    this.flags.add(name);
    if (day) this.dayFlags.add(name);
    this.checkAll();
  }

  addCounter(name: string, amount = 1, scope: 'day' | 'all' = 'all') {
    if (scope === 'day') this.dayCounters[name] = (this.dayCounters[name] ?? 0) + amount;
    else this.counters[name] = (this.counters[name] ?? 0) + amount;
    this.checkAll();
  }

  setCounter(name: string, value: number, scope: 'day' | 'all' = 'all') {
    if (scope === 'day') this.dayCounters[name] = value;
    else this.counters[name] = value;
    this.checkAll();
  }

  checkAll() {
    for (const state of this.states) {
      if (!state.started || state.completed) continue;
      let allDone = true;
      for (let i = 0; i < state.objectives.length; i++) {
        const objective = state.objectives[i];
        const def = this.definitions.find((d) => d.id === state.id)?.objectives.find((o) => o.id === objective.id);
        if (!def) continue;
        if (objective.done) continue;
        let done = false;
        if (def.flag) done = def.scope === 'day' ? this.dayFlags.has(def.flag) : this.flags.has(def.flag);
        if (!done && def.counter) {
          const value = def.scope === 'day' ? this.dayCounters[def.counter] ?? 0 : this.counters[def.counter] ?? 0;
          done = value >= (def.target ?? 1);
        }
        if (done) {
          objective.done = true;
          events.emit('quest:objective', { questId: state.id, objectiveId: objective.id });
        } else {
          allDone = false;
        }
      }
      if (allDone && state.objectives.length > 0 && !state.completed) this.complete(state);
    }
  }

  private complete(state: QuestState) {
    state.completed = true;
    if (this.activeQuestIds.includes(state.id)) this.activeQuestIds = this.activeQuestIds.filter((id) => id !== state.id);
    if (!this.completedQuestIds.includes(state.id)) this.completedQuestIds.push(state.id);
    events.emit('quest:completed', {
      questId: state.id,
      rewards: [`Rp${state.rewardWallet.toLocaleString('id-ID')}`, `${state.rewardXp} XP`],
    });
    events.emit('ui:toast', { message: `Quest complete: ${state.title}`, tone: 'success' });
  }

  beginDay(day: number) {
    this.dayFlags.clear();
    for (const key of Object.keys(this.dayCounters)) this.dayCounters[key] = 0;
    const daily = this.states.find((state) => state.category === 'daily');
    if (daily) {
      daily.objectives.forEach((objective) => (objective.done = false));
      if (daily.completed) {
        daily.completed = false;
        daily.started = true;
        if (!this.activeQuestIds.includes(daily.id)) this.activeQuestIds.push(daily.id);
        this.completedQuestIds = this.completedQuestIds.filter((id) => id !== daily.id);
      }
    }
    events.emit('clock:day', { day });
  }

  isCompleted(id: string) {
    return this.completedQuestIds.includes(id);
  }

  getProgress(id: string) {
    const state = this.stateById.get(id);
    if (!state) return { done: 0, total: 0 };
    return { done: state.objectives.filter((o) => o.done).length, total: state.objectives.length };
  }

  achievements() {
    const list = [
      { id: 'first_step', label: 'First Step', hint: 'Leave your bedroom', done: this.flags.has('left_bedroom') },
      { id: 'breakfast', label: 'Breakfast Club', hint: 'Buy food at a stall', done: this.flags.has('breakfast_bought') },
      { id: 'campus', label: 'Campus Visit', hint: 'Reach the campus gate', done: this.flags.has('campus_reached') },
      { id: 'social', label: 'Neighbourly', hint: 'Talk to all three neighbours', done: ['talked_owner', 'talked_rina', 'talked_dimas'].every((f) => this.flags.has(f)) },
      { id: 'night_owl', label: 'Night Owl', hint: 'Still awake after 10 PM', done: false },
      { id: 'code', label: 'Maker', hint: 'Finish a coding session', done: this.counters['code_sessions'] >= 1 },
      { id: 'laundry', label: 'Fresh Start', hint: 'Use the laundry service', done: this.flags.has('laundry_done') },
    ];
    return list;
  }

  snapshot(): QuestProgressSnapshot {
    const flags: Record<string, boolean> = {};
    for (const flag of this.flags) flags[flag] = true;
    return {
      definitions: this.definitions,
      states: this.states.map((state) => ({ ...state, objectives: state.objectives.map((o) => ({ ...o })) })),
      activeQuestIds: [...this.activeQuestIds],
      completedQuestIds: [...this.completedQuestIds],
      flags,
      counters: { ...this.counters },
      dayCounters: { ...this.dayCounters },
    };
  }

  restore(snapshot: Partial<QuestProgressSnapshot>) {
    if (snapshot.states) {
      for (const state of snapshot.states) {
        const target = this.stateById.get(state.id);
        if (target) {
          target.completed = state.completed;
          target.started = state.started;
          target.objectives = state.objectives.map((o) => ({ ...o }));
        }
      }
    }
    if (snapshot.activeQuestIds) this.activeQuestIds = [...snapshot.activeQuestIds];
    if (snapshot.completedQuestIds) this.completedQuestIds = [...snapshot.completedQuestIds];
    for (const [key, value] of Object.entries(snapshot.flags ?? {})) if (value) this.flags.add(key);
    Object.assign(this.counters, snapshot.counters ?? {});
    Object.assign(this.dayCounters, snapshot.dayCounters ?? {});
  }
}
