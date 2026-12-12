import * as THREE from 'three';
import dialogueData from '../data/dialogue.json';
import { Character, type CharacterPalette } from '../player/Character';
import type { GameClock } from '../core/Clock';
import type { PlayerController } from '../player/PlayerController';
import { events } from '../core/Events';
import type { QuestSystem } from './QuestSystem';

interface DialogueFile {
  [key: string]: {
    name: string;
    role: string;
    greeting: string;
    topics: Record<string, string[]>;
  };
}

const DIALOGUE = dialogueData as DialogueFile;

export interface NPCStop {
  hour: number;
  x: number;
  z: number;
}

export interface NPCDefinition {
  id: string;
  name: string;
  role: string;
  palette: CharacterPalette;
  stops: NPCStop[];
  talkRadius?: number;
  dialogueKey: string;
  startingFlag?: string;
}

export interface NPCInstance {
  id: string;
  name: string;
  role: string;
  group: THREE.Group;
  character: Character;
  position: THREE.Vector3;
  facing: number;
  state: 'idle' | 'walk' | 'talk';
  definition: NPCDefinition;
  relationship: number;
  conversationCount: number;
  lineIndex: number;
  topicIndex: number;
  active: boolean;
}

export const NPC_DEFINITIONS: NPCDefinition[] = [
  {
    id: 'owner',
    name: 'Ibu Sari',
    role: 'Boarding house owner',
    palette: { skin: 0xa9714f, hair: 0x3a2c24, shirt: 0x8a9a86, pants: 0x4a4a52, shoes: 0x33333a, backpack: 0x7a5a44 },
    dialogueKey: 'owner',
    stops: [
      { hour: 0, x: 9.2, z: -0.6 },
      { hour: 6, x: 10.6, z: -0.4 },
      { hour: 11, x: 4.0, z: -0.6 },
      { hour: 15, x: 9.6, z: -0.5 },
      { hour: 19, x: 3.4, z: -0.6 },
      { hour: 23, x: 10.8, z: -0.4 },
    ],
    talkRadius: 2.6,
  },
  {
    id: 'dimas',
    name: 'Dimas',
    role: 'Senior student',
    palette: { skin: 0x8f6244, hair: 0x1f1813, shirt: 0x4f6d8a, pants: 0x333a44, shoes: 0x26262c, backpack: 0x3f5a72 },
    dialogueKey: 'dimas',
    stops: [
      { hour: 0, x: -6.4, z: -3.4 },
      { hour: 7.5, x: -1.0, z: -36.5 },
      { hour: 12, x: -5.5, z: -29.0 },
      { hour: 15.5, x: -6.5, z: -0.5 },
      { hour: 18, x: 0.5, z: -36.0 },
      { hour: 21, x: -1.5, z: -37.0 },
    ],
    talkRadius: 2.8,
  },
  {
    id: 'rina',
    name: 'Bu Rina',
    role: 'Warung owner',
    palette: { skin: 0xb5835c, hair: 0x241a14, shirt: 0x8a6a5a, pants: 0x4a3a34, shoes: 0x2e2a28, backpack: 0x6a4a3a },
    dialogueKey: 'rina',
    stops: [
      { hour: 0, x: 2.1, z: -7.2 },
      { hour: 7, x: 2.1, z: -7.2 },
      { hour: 12, x: 2.1, z: -7.2 },
      { hour: 18, x: 2.1, z: -7.2 },
      { hour: 21.5, x: 2.1, z: -7.9 },
    ],
    talkRadius: 2.4,
  },
];

interface DialogueLine {
  npcId: string;
  npcName: string;
  role: string;
  text: string;
  topics: Array<{ id: string; label: string; hint?: string }>;
}

export class NPCSystem {
  readonly instances: NPCInstance[] = [];
  relationships: Record<string, number> = {};
  activeNpcId: string | null = null;
  dialogue: DialogueLine | null = null;
  private readonly quests: QuestSystem;

  constructor(private readonly clock: GameClock, private readonly player: PlayerController, quests: QuestSystem) {
    this.quests = quests;
    for (const def of NPC_DEFINITIONS) {
      const character = new Character(def.palette, def.id);
      const group = new THREE.Group();
      group.add(character.group);
      group.position.set(def.stops[0].x, 0, def.stops[0].z);
      const instance: NPCInstance = {
        id: def.id,
        name: def.name,
        role: def.role,
        group,
        character,
        position: new THREE.Vector3(def.stops[0].x, 0, def.stops[0].z),
        facing: 0,
        state: 'idle',
        definition: def,
        relationship: 0,
        conversationCount: 0,
        lineIndex: 0,
        topicIndex: 0,
        active: false,
      };
      this.instances.push(instance);
      this.relationships[def.id] = 0;
    }
  }

  update(dt: number) {
    const playerPos = this.player.position;
    for (const npc of this.instances) {
      const dist = Math.hypot(npc.position.x - playerPos.x, npc.position.z - playerPos.z);
      npc.active = dist < 90;
      const target = this.stopForHour(npc, this.clock.hour);
      let moving = false;
      if (target) {
        const dx = target.x - npc.position.x;
        const dz = target.z - npc.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.08) {
          const step = Math.min(d, 1.15 * dt);
          npc.position.x += (dx / d) * step;
          npc.position.z += (dz / d) * step;
          npc.facing = Math.atan2(dx, dz);
          moving = true;
          npc.state = 'walk';
        } else {
          npc.state = 'idle';
        }
      }
      if (this.activeNpcId === npc.id) npc.state = 'talk';
      if (!npc.active && !moving) continue;
      npc.group.position.set(npc.position.x, 0, npc.position.z);
      npc.group.rotation.y = npc.facing;
      npc.character.group.position.y = 0;
      npc.character.group.rotation.y = 0;
      npc.character.setState(npc.state === 'walk' ? 'walk' : npc.state === 'talk' ? 'talk' : 'idle', moving ? 1 : 0);
      npc.character.update(dt, moving ? 1 : 0, moving);
    }
  }

  private stopForHour(npc: NPCInstance, hour: number): NPCStop | null {
    let best: NPCStop | null = null;
    for (const stop of npc.definition.stops) {
      if (stop.hour <= hour + 0.001) best = stop;
    }
    return best;
  }

  npcAt(position: THREE.Vector3, radius = 2.6): NPCInstance | null {
    let best: NPCInstance | null = null;
    let bestDist = radius;
    for (const npc of this.instances) {
      const d = Math.hypot(npc.position.x - position.x, npc.position.z - position.z);
      if (d < bestDist) {
        bestDist = d;
        best = npc;
      }
    }
    return best;
  }

  get closest() {
    return this.instances[0];
  }

  openDialogue(npcId: string): DialogueLine | null {
    const npc = this.instances.find((instance) => instance.id === npcId);
    if (!npc) return null;
    const data = DIALOGUE[npc.definition.dialogueKey];
    if (!data) return null;
    this.activeNpcId = npcId;
    npc.state = 'talk';
    npc.character.setState('talk');
    const topics = Object.entries(data.topics).map(([id, lines]) => ({
      id,
      label: topicLabel(id),
      hint: lines[0].slice(0, 64),
    }));
    this.dialogue = {
      npcId,
      npcName: data.name,
      role: data.role,
      text: data.greeting,
      topics,
    };
    npc.conversationCount += 1;
    this.quests.flag(`talked_${npcId}`, true);
    this.quests.flag(`talked_${npcId}`, false);
    this.applyRelationship(npc, 1);
    events.emit('dialogue:open', this.dialogue);
    return this.dialogue;
  }

  closeDialogue() {
    if (!this.activeNpcId) return;
    const npc = this.instances.find((instance) => instance.id === this.activeNpcId);
    if (npc) {
      npc.state = 'idle';
      npc.character.setState('idle');
    }
    this.activeNpcId = null;
    this.dialogue = null;
    events.emit('dialogue:close', {});
  }

  topic(id: string) {
    if (!this.dialogue) return;
    const npc = this.instances.find((instance) => instance.id === this.activeNpcId);
    if (!npc) return;
    const data = DIALOGUE[npc.definition.dialogueKey];
    const lines = data.topics[id];
    if (!lines || !lines.length) return;
    const line = lines[npc.topicIndex % lines.length];
    npc.topicIndex += 1;
    this.dialogue = { ...this.dialogue, text: line };
    this.applyRelationship(npc, 2);
    events.emit('dialogue:line', { npcId: npc.id, text: line });
  }

  private applyRelationship(npc: NPCInstance, amount: number) {
    npc.relationship = Math.min(100, npc.relationship + amount);
    this.relationships[npc.id] = npc.relationship;
    events.emit('npc:relationship', { npcId: npc.id, delta: amount });
  }

}

function topicLabel(id: string): string {
  const labels: Record<string, string> = {
    greet: 'Small talk',
    neighborhood: 'About the neighbourhood',
    advice: 'Ask for advice',
    campus: 'About campus',
    food: 'About food',
    farewell: 'Say goodbye',
  };
  return labels[id] ?? id;
}
