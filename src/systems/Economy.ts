import itemsData from '../data/items.json';
import type { FoodItem, InventoryEntry, Transaction } from '../core/types';
import { events } from '../core/Events';
import type { Simulation } from '../core/Simulation';
import type { QuestSystem } from './QuestSystem';

interface VendorMenu {
  name: string;
  subtitle: string;
  location: string;
  items: FoodItem[];
}

interface ItemsFile {
  vendors: Record<string, VendorMenu>;
}

const FILE = itemsData as unknown as ItemsFile;

export class Economy {
  wallet = 250000;
  inventory: InventoryEntry[] = [];
  transactions: Transaction[] = [];
  private readonly catalog = new Map<string, FoodItem>();
  private readonly menus = new Map<string, VendorMenu>();

  constructor(
    private readonly simulation: Simulation,
    private readonly quests: QuestSystem,
  ) {
    for (const [key, menu] of Object.entries(FILE.vendors)) {
      this.menus.set(key, menu);
      for (const item of menu.items) this.catalog.set(item.id, item);
    }
  }

  getItem(id: string): FoodItem | undefined {
    return this.catalog.get(id);
  }

  getMenu(vendorId: string): VendorMenu | undefined {
    return this.menus.get(vendorId);
  }

  getVendors(): VendorMenu[] {
    return [...this.menus.values()];
  }

  get balance(): number {
    return this.wallet;
  }

  setBalance(value: number) {
    this.wallet = Math.max(0, Math.round(value));
    events.emit('wallet:changed', { balance: this.wallet, delta: 0 });
  }

  buy(itemId: string, vendorId?: string): { ok: boolean; reason?: string } {
    const item = this.catalog.get(itemId);
    if (!item) return { ok: false, reason: 'Item not found' };
    if (vendorId && this.menus.get(vendorId) && !this.menus.get(vendorId)!.items.some((i) => i.id === itemId)) {
      return { ok: false, reason: 'Not sold here' };
    }
    if (this.wallet < item.price) return { ok: false, reason: 'Not enough money' };
    this.wallet -= item.price;
    this.addToInventory(item);
    this.transactions.push({
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: item.name,
      amount: -item.price,
      kind: 'food',
      day: 1,
      time: 0,
      category: item.category,
    });
    events.emit('wallet:changed', { balance: this.wallet, delta: -item.price });
    events.emit('food:bought', { itemId: item.id, price: item.price, vendorId: vendorId ?? item.vendor });
    return { ok: true };
  }

  addToInventory(item: FoodItem, count = 1) {
    const existing = this.inventory.find((entry) => entry.id === item.id);
    if (existing) existing.count += count;
    else {
      this.inventory.push({
        id: item.id,
        name: item.name,
        count,
        category: item.category,
        hunger: item.hunger,
        happiness: item.happiness,
        focus: item.focus,
        icon: item.icon,
        description: item.description,
      });
    }
  }

  consume(entryId: string): boolean {
    const entry = this.inventory.find((item) => item.id === entryId);
    if (!entry || entry.count <= 0) return false;
    entry.count -= 1;
    if (entry.count === 0) this.inventory = this.inventory.filter((item) => item.id !== entryId);
    if (entry.hunger) this.simulation.adjust('hunger', entry.hunger);
    if (entry.happiness) this.simulation.adjust('happiness', entry.happiness);
    if (entry.focus) this.simulation.adjust('focus', entry.focus);
    this.quests.addCounter('meals_eaten', 1);
    events.emit('food:consumed', { itemId: entry.id, hunger: entry.hunger ?? 0 });
    return true;
  }

  pay(label: string, amount: number, kind: Transaction['kind'], category: Transaction['category']): boolean {
    if (this.wallet < amount) return false;
    this.wallet -= amount;
    this.transactions.push({
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      amount: -amount,
      kind,
      day: 1,
      time: 0,
      category,
    });
    events.emit('wallet:changed', { balance: this.wallet, delta: -amount });
    return true;
  }

  addIncome(label: string, amount: number, kind: Transaction['kind'] = 'income') {
    this.wallet += amount;
    this.transactions.push({
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      amount,
      kind,
      day: 1,
      time: 0,
      category: 'food',
    });
    events.emit('wallet:changed', { balance: this.wallet, delta: amount });
  }
}
