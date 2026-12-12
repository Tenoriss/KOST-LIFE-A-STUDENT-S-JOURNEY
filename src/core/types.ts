export type StatKey = 'hunger' | 'energy' | 'hygiene' | 'happiness' | 'health' | 'focus';

export type InventoryCategory = 'food' | 'drinks' | 'electronics' | 'education' | 'clothing' | 'personal';

export interface FoodItem {
  id: string;
  name: string;
  vendor?: string;
  price: number;
  hunger: number;
  happiness?: number;
  focus?: number;
  category: InventoryCategory;
  description: string;
  icon: string;
}

export interface InventoryEntry {
  id: string;
  name: string;
  count: number;
  category: InventoryCategory;
  hunger?: number;
  happiness?: number;
  focus?: number;
  icon: string;
  description: string;
}

export interface Transaction {
  id: string;
  label: string;
  amount: number;
  kind: 'food' | 'bill' | 'income' | 'reward' | 'other';
  day: number;
  time: number;
  category: InventoryCategory;
}

export interface QuestObjectiveState {
  id: string;
  label: string;
  done: boolean;
}

export interface QuestState {
  id: string;
  title: string;
  category: 'main' | 'side' | 'daily';
  summary: string;
  objectives: QuestObjectiveState[];
  rewardWallet: number;
  rewardXp: number;
  completed: boolean;
  started: boolean;
}

export interface RelationshipState {
  npcId: string;
  score: number;
  talked: number;
}

export interface Message {
  id: string;
  from: string;
  text: string;
  read: boolean;
  day: number;
  time: number;
}

export interface PlayerState {
  position: { x: number; z: number; facing: number };
  stats: Record<StatKey, number>;
  wallet: number;
  inventory: InventoryEntry[];
  transactions: Transaction[];
  quests: QuestState[];
  activeQuestIds: string[];
  relationships: Record<string, RelationshipState>;
  flags: Record<string, boolean>;
  discovered: string[];
  completedQuests: string[];
  counters: Record<string, number>;
  dayCounters: Record<string, number>;
  messages: Message[];
  xp: number;
  level: number;
  settings: {
    preset: 'low' | 'medium' | 'high';
    sfx: boolean;
    controllerPanelSeen: boolean;
  };
}

export interface SaveFile {
  version: 1;
  timestamp: number;
  world: { minutes: number; day: number };
  player: PlayerState;
}

export interface WorldFlagMap {
  [key: string]: boolean;
}
