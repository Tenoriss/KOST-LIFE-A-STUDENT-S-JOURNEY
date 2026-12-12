type Listener = (...args: unknown[]) => void;

/**
 * Lightweight typed-by-convention event bus. Every subsystem publishes events
 * here instead of reaching into other systems, which keeps the simulation and
 * the UI decoupled.
 */
export class EventBus {
  private readonly map = new Map<string, Set<Listener>>();

  on(event: string, listener: Listener) {
    if (!this.map.has(event)) this.map.set(event, new Set());
    this.map.get(event)!.add(listener);
    return () => this.off(event, listener);
  }

  off(event: string, listener: Listener) {
    this.map.get(event)?.delete(listener);
  }

  emit(event: string, ...args: unknown[]) {
    const set = this.map.get(event);
    if (!set) return;
    for (const listener of [...set]) {
      try {
        listener(...args);
      } catch (err) {
        console.error(`[event:${event}]`, err);
      }
    }
  }

  clear() {
    this.map.clear();
  }
}

export const events = new EventBus();

export type GameEvents = {
  'interact:bed': { action: string };
  'interact:laptop': { action: string };
  'interact:desk': { action: string };
  'interact:phone': { action: string };
  'interact:shower': { action: string };
  'interact:kitchen': { action: string };
  'interact:stall': { action: string };
  'interact:npc': { npcId: string };
  'interact:door': { location: string };
  'food:bought': { itemId: string; price: number; vendorId: string };
  'food:consumed': { itemId: string; hunger: number };
  'wallet:changed': { balance: number; delta: number };
  'quest:started': { questId: string };
  'quest:objective': { questId: string; objectiveId: string };
  'quest:completed': { questId: string; rewards: string[] };
  'stats:changed': Record<string, number>;
  'save:written': { slot: number };
  'save:loaded': { slot: number };
  'ui:toast': { message: string; tone?: 'info' | 'success' | 'warn' };
  'clock:day': { day: number };
  'weather:changed': { weather: string };
  'controller:phone-connected': Record<string, never>;
  'controller:phone-disconnected': Record<string, never>;
  'controller:input': { buttons: string[]; move: { x: number; y: number } };
  'world:discovered': { id: string; label: string };
  'npc:relationship': { npcId: string; delta: number };
};
