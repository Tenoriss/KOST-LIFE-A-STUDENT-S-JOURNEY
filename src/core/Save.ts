import type { SaveFile, PlayerState } from './types';

const KEY = 'kostlife.save.v1';
const SLOT_KEY = 'kostlife.slots.v1';

export interface SaveSlotInfo {
  slot: number;
  timestamp: number;
  day: number;
  timeLabel: string;
  wallet: number;
  exists: boolean;
}

export interface SaveManagerOptions {
  onSave?: (slot: number) => void;
}

export class SaveManager {
  private readonly options: SaveManagerOptions;
  private slots: SaveSlotInfo[] = [
    { slot: 0, timestamp: 0, day: 0, timeLabel: '', wallet: 0, exists: false },
    { slot: 1, timestamp: 0, day: 0, timeLabel: '', wallet: 0, exists: false },
    { slot: 2, timestamp: 0, day: 0, timeLabel: '', wallet: 0, exists: false },
  ];

  constructor(options: SaveManagerOptions = {}) {
    this.options = options;
    this.refreshSlots();
  }

  getSlots(): SaveSlotInfo[] {
    return this.slots.map((s) => ({ ...s }));
  }

  private readSlot(slot: number): SaveFile | null {
    try {
      const raw = localStorage.getItem(`${KEY}.${slot}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SaveFile;
      if (!parsed || parsed.version !== 1 || !parsed.player || !parsed.world) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  save(slot: number, data: SaveFile) {
    try {
      localStorage.setItem(`${KEY}.${slot}`, JSON.stringify(data));
      localStorage.setItem(`${KEY}.last`, String(slot));
      this.refreshSlots();
      this.options.onSave?.(slot);
      return true;
    } catch (err) {
      console.error('Save failed', err);
      return false;
    }
  }

  load(slot: number): SaveFile | null {
    const data = this.readSlot(slot);
    if (data) localStorage.setItem(`${KEY}.last`, String(slot));
    return data;
  }

  private refreshSlots() {
    this.slots = this.slots.map((slot) => {
      const data = this.readSlot(slot.slot);
      if (!data) return { ...slot, exists: false };
      const totalMinutes = data.world.minutes;
      const hour = Math.floor(totalMinutes / 60);
      const minutes = Math.floor(totalMinutes % 60);
      const suffix = hour >= 12 ? 'PM' : 'AM';
      const h12 = hour % 12 === 0 ? 12 : hour % 12;
      return {
        ...slot,
        exists: true,
        timestamp: data.timestamp,
        day: data.world.day,
        timeLabel: `${h12}:${String(minutes).padStart(2, '0')} ${suffix}`,
        wallet: data.player.wallet,
      };
    });
  }
}

export function defaultPlayerState(): PlayerState {
  return {
    position: { x: -9.2, z: 2.4, facing: Math.PI },
    stats: { hunger: 78, energy: 74, hygiene: 72, happiness: 70, health: 92, focus: 66 },
    wallet: 250000,
    inventory: [],
    transactions: [],
    quests: [],
    activeQuestIds: [],
    relationships: {},
    flags: {},
    discovered: [],
    completedQuests: [],
    counters: {},
    dayCounters: {},
    messages: [],
    xp: 0,
    level: 1,
    settings: { preset: 'high', sfx: true, controllerPanelSeen: false },
  };
}
