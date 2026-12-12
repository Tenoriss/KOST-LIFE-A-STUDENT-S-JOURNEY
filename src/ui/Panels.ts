import type { AppApi } from './api';
import type { HUD } from './HUD';
import type { GameClock } from '../core/Clock';
import { STAT_META } from '../core/Simulation';
import type { Simulation } from '../core/Simulation';
import type { QuestSystem } from '../systems/QuestSystem';
import type { NPCSystem } from '../systems/NPCSystem';
import type { Economy } from '../systems/Economy';
import type { PlayerController } from '../player/PlayerController';
import type { ControllerLink } from '../controller/ControllerClient';
import type { FoodItem } from '../core/types';

type Tab = 'wallet' | 'calendar' | 'messages' | 'map' | 'projects' | 'jobs' | 'settings';

interface LocationMarker {
  id: string;
  label: string;
  x: number;
  z: number;
  kind: 'home' | 'food' | 'shop' | 'campus' | 'service';
}

const MARKERS: LocationMarker[] = [
  { id: 'kost', label: 'Kost', x: 0, z: 0, kind: 'home' },
  { id: 'stall_rina', label: 'Warung Bu Rina', x: 2.1, z: -7.9, kind: 'food' },
  { id: 'stall_warung', label: 'Warung Sejahtera', x: 9.2, z: -7.9, kind: 'food' },
  { id: 'minimarket', label: 'Minimarket', x: -11.6, z: -18.6, kind: 'shop' },
  { id: 'laundry', label: 'Laundry', x: 11.2, z: -18.6, kind: 'service' },
  { id: 'campus', label: 'Campus gate', x: 0, z: -24, kind: 'campus' },
  { id: 'courtyard', label: 'Courtyard', x: 0, z: -36, kind: 'campus' },
  { id: 'cafeteria', label: 'Cafeteria', x: -5.5, z: -29, kind: 'food' },
  { id: 'library', label: 'Library', x: 11.5, z: -38, kind: 'campus' },
  { id: 'lab', label: 'Computer lab', x: -11.2, z: -51, kind: 'campus' },
  { id: 'classroom', label: 'Lecture hall', x: 2.5, z: -51, kind: 'campus' },
];

const CLASSES: Record<string, string[]> = {
  food: ['🍚', '🍜', '🍳', '🍲', '🍞', '🍌'],
  drinks: ['☕', '🥛', '💧', '🧊'],
  electronics: ['💻', '🔌', '🔋'],
  education: ['📚', '✏️', '📝'],
  clothing: ['👕', '👖'],
  personal: ['🧼', '🪥'],
};

function el(tag: string, className = '', text?: string): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label: string, className = 'btn', onClick?: () => void): HTMLButtonElement {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = className;
  node.textContent = label;
  if (onClick) node.addEventListener('click', onClick);
  return node;
}

function statRow(key: string, value: number) {
  const meta = STAT_META[key as keyof typeof STAT_META];
  const row = el('div', 'stat-row');
  row.innerHTML = `
    <span class="stat-icon">${meta.icon}</span>
    <span class="stat-name">${meta.label}</span>
    <span class="stat-bar"><span class="stat-fill"></span></span>
    <span class="stat-value">${Math.round(value)}</span>
  `;
  const fill = row.querySelector('.stat-fill') as HTMLElement;
  fill.style.width = `${Math.round(value)}%`;
  fill.style.background = value < 25 ? '#d4685a' : value < 50 ? '#d6a85f' : '#8fb8a8';
  return row;
}

export class Panels {
  private active: HTMLElement | null = null;
  private dialog: HTMLElement | null = null;
  private phone: HTMLElement | null = null;
  private readonly api: AppApi;
  private readonly hud: HUD;
  private phoneTab: Tab = 'wallet';

  constructor(api: AppApi, hud: HUD) {
    this.api = api;
    this.hud = hud;
  }

  close() {
    if (this.active) {
      this.active.classList.remove('visible');
      const node = this.active;
      setTimeout(() => node.remove(), 220);
      this.active = null;
    }
    if (this.dialog) {
      this.dialog.classList.remove('visible');
      const node = this.dialog;
      setTimeout(() => node.remove(), 200);
      this.dialog = null;
    }
    if (this.phone) {
      this.phone.classList.remove('visible');
      const node = this.phone;
      setTimeout(() => node.remove(), 220);
      this.phone = null;
    }
  }

  private open(panel: HTMLElement) {
    this.close();
    document.body.appendChild(panel);
    this.active = panel;
    const reveal = () => {
      // Guard against a stale timer re-showing a panel that was closed meanwhile.
      if (this.active === panel) panel.classList.add('visible');
    };
    requestAnimationFrame(reveal);
    // Fallback for throttled/background frames: never leave an invisible
    // overlay swallowing pointer events.
    window.setTimeout(reveal, 150);
  }

  private backdropPanel(title: string, subtitle: string, width = '560px') {
    const backdrop = el('div', 'modal-backdrop');
    const panel = el('div', 'panel');
    panel.style.maxWidth = width;
    const header = el('div', 'panel-header');
    const heading = el('div');
    heading.appendChild(el('h2', '', title));
    if (subtitle) heading.appendChild(el('p', 'panel-subtitle', subtitle));
    header.appendChild(heading);
    const close = button('✕', 'icon-btn');
    close.addEventListener('click', () => this.close());
    header.appendChild(close);
    panel.appendChild(header);
    const body = el('div', 'panel-body');
    panel.appendChild(body);
    backdrop.appendChild(panel);
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) this.close();
    });
    return { backdrop, panel, body };
  }

  /* ---------------------------------------------------------------- menus */

  openMainMenu() {
    const { backdrop, body } = this.backdropPanel('KOST LIFE', 'Small Rooms. Big Dreams. Real Life.', '620px');
    const hero = el('div', 'menu-hero');
    hero.innerHTML = `<div class="menu-emblem">KL</div><p class="menu-tagline">A quiet 3D life simulation about boarding houses, deadlines, and small victories.</p>`;
    body.appendChild(hero);
    const hasSave = this.api.save.getSlots().some((slot) => slot.exists);
    const row = el('div', 'menu-actions');
    row.appendChild(button('New Game', 'btn btn-primary', () => this.api.startNewGame()));
    row.appendChild(button(hasSave ? 'Continue' : 'Continue (no save)', 'btn', () => {
      const slot = this.api.save.getSlots().find((s) => s.exists);
      if (!slot) return;
      this.close();
      this.api.loadGame(slot.slot);
    }));
    row.appendChild(button('Load Game', 'btn', () => this.openLoadSlots()));
    row.appendChild(button('How to play', 'btn', () => this.openHelp()));
    row.appendChild(button('Settings', 'btn', () => this.openSettings()));
    body.appendChild(row);
    body.appendChild(el('p', 'fineprint', 'WASD to move · E to interact · Shift to run · I inventory · M map · P phone · Tab controller · Esc pause'));
    this.open(backdrop);
  }

  openLoadSlots() {
    const { backdrop, body } = this.backdropPanel('Load Game', 'Saved locally in this browser');
    const slots = this.api.save.getSlots();
    for (const slot of slots) {
      const row = el('div', 'slot-row');
      if (slot.exists) {
        row.innerHTML = `<div><strong>Slot ${slot.slot + 1}</strong><div class="slot-meta">Day ${slot.day} · ${slot.timeLabel} · Rp${slot.wallet.toLocaleString('id-ID')}</div></div>`;
      } else {
        row.innerHTML = `<div><strong>Slot ${slot.slot + 1}</strong><div class="slot-meta">Empty</div></div>`;
      }
      const load = button(slot.exists ? 'Load' : 'Empty', 'btn btn-small', () => {
        if (!slot.exists) return;
        this.close();
        this.api.loadGame(slot.slot);
      });
      if (!slot.exists) load.disabled = true;
      row.appendChild(load);
      body.appendChild(row);
    }
    body.appendChild(button('Back', 'btn', () => this.close()));
    this.open(backdrop);
  }

  openHelp() {
    const { backdrop, body } = this.backdropPanel('How to Play', 'A day in Nexora Town');
    const list = [
      ['WASD', 'Move around. Movement is relative to your camera.'],
      ['Shift', 'Run — faster, but drains energy.'],
      ['E / Q', 'Interact with the highlighted object or nearby NPC.'],
      ['I', 'Inventory: food, drinks and personal items.'],
      ['P', 'Your in-game smartphone.'],
      ['M', 'Map of discovered places.'],
      ['Tab', 'Smartphone controller pairing and status.'],
      ['Esc', 'Pause menu. Save anytime.'],
    ];
    for (const [key, text] of list) {
      const row = el('div', 'help-row');
      row.appendChild(el('kbd', '', key));
      row.appendChild(el('span', '', text));
      body.appendChild(row);
    }
    body.appendChild(el('p', 'fineprint', 'The smartphone controller works over your local Wi-Fi. Open the controller panel, scan the QR code, and keep both devices on the same network.'));
    this.open(backdrop);
  }

  openPause() {
    const { backdrop, body } = this.backdropPanel('Paused', 'Take a breath');
    const grid = el('div', 'pause-grid');
    grid.appendChild(button('Resume', 'btn btn-primary', () => this.close()));
    grid.appendChild(button('Inventory', 'btn', () => { this.close(); this.openInventory(); }));
    grid.appendChild(button('Character', 'btn', () => { this.close(); this.openCharacter(); }));
    grid.appendChild(button('Quest Journal', 'btn', () => { this.close(); this.openQuests(); }));
    grid.appendChild(button('Map', 'btn', () => { this.close(); this.openMap(); }));
    grid.appendChild(button('Phone', 'btn', () => { this.close(); this.api.openPhone(); }));
    grid.appendChild(button('Controller', 'btn', () => { this.close(); this.openController(); }));
    grid.appendChild(button('Settings', 'btn', () => { this.close(); this.openSettings(); }));
    grid.appendChild(button('Save Game', 'btn', () => { this.close(); this.api.saveGame(); this.hud.toast('Game saved', 'success'); }));
    grid.appendChild(button('Main Menu', 'btn btn-danger', () => { this.close(); this.openMainMenu(); }));
    body.appendChild(grid);
    body.appendChild(el('p', 'fineprint', 'Autosave runs every 30 in-game minutes.'));
    this.open(backdrop);
  }

  /* ------------------------------------------------------------ overlays */

  openInventory() {
    const { backdrop, body } = this.backdropPanel('Inventory', `Rp${this.api.economy.wallet.toLocaleString('id-ID')}`);
    const categories = ['all', 'food', 'drinks', 'electronics', 'education', 'clothing', 'personal'];
    const filters = el('div', 'chip-row');
    let active = 'all';
    const list = el('div', 'inventory-list');
    const render = () => {
      list.innerHTML = '';
      for (const entry of this.api.economy.inventory.filter((item) => active === 'all' || item.category === active)) {
        const row = el('div', 'inventory-item');
        const icon = el('span', 'item-icon', entry.icon || '📦');
        const info = el('div', 'item-info');
        info.appendChild(el('strong', '', `${entry.name} ×${entry.count}`));
        const effect = [
          entry.hunger ? `${Math.round(entry.hunger)} hunger` : '',
          entry.happiness ? `+${Math.round(entry.happiness)} happiness` : '',
          entry.focus ? `+${Math.round(entry.focus)} focus` : '',
        ].filter(Boolean).join(' · ');
        info.appendChild(el('span', 'item-effect', effect || entry.description));
        row.appendChild(icon);
        row.appendChild(info);
        const use = button('Use', 'btn btn-small', () => {
          if (!this.api.useItem(entry.id)) return;
          this.hud.toast(`Used ${entry.name}`, 'success');
          render();
        });
        row.appendChild(use);
        list.appendChild(row);
      }
      if (!this.api.economy.inventory.length) list.appendChild(el('p', 'empty', 'Your bag is empty. Buy something at a warung or the minimarket.'));
    };
    for (const category of categories) {
      const chip = button(category === 'all' ? 'All' : category[0].toUpperCase() + category.slice(1), 'chip', () => {
        active = category;
        filters.querySelectorAll('.chip').forEach((node) => node.classList.remove('active'));
        chip.classList.add('active');
        render();
      });
      if (category === 'all') chip.classList.add('active');
      filters.appendChild(chip);
    }
    body.appendChild(filters);
    body.appendChild(list);
    render();
    const tx = el('div', 'section-label', 'Recent transactions');
    body.appendChild(tx);
    const txList = el('div', 'tx-list');
    for (const entry of this.api.economy.transactions.slice(-8).reverse()) {
      const row = el('div', 'tx-row');
      row.innerHTML = `<span>${entry.label}</span><span class="${entry.amount >= 0 ? 'positive' : 'negative'}">${entry.amount >= 0 ? '+' : ''}Rp${Math.abs(entry.amount).toLocaleString('id-ID')}</span>`;
      txList.appendChild(row);
    }
    body.appendChild(txList);
    this.open(backdrop);
  }

  openQuests() {
    const { backdrop, body } = this.backdropPanel('Quest Journal', 'Main quests, side quests and daily goals');
    for (const state of this.api.quests.states) {
      const def = this.api.quests.definitions.find((item) => item.id === state.id);
      if (!def) continue;
      const card = el('div', `quest-card ${state.completed ? 'completed' : ''} ${state.started ? '' : 'locked'}`);
      const head = el('div', 'quest-card-head');
      head.appendChild(el('span', `quest-badge ${def.category}`, def.category === 'main' ? 'Main' : def.category === 'daily' ? 'Daily' : 'Side'));
      head.appendChild(el('strong', '', state.title));
      head.appendChild(el('span', 'quest-reward', `+${state.rewardXp} XP${state.rewardWallet ? ` · Rp${state.rewardWallet.toLocaleString('id-ID')}` : ''}`));
      card.appendChild(head);
      card.appendChild(el('p', 'quest-summary', def.summary));
      for (const objective of state.objectives) {
        const row = el('div', `objective ${objective.done ? 'done' : ''}`);
        row.innerHTML = `<span class="check">${objective.done ? '✓' : '○'}</span><span>${objective.label}</span>`;
        card.appendChild(row);
      }
      if (def.hint && !state.completed) card.appendChild(el('p', 'quest-hint', `Hint: ${def.hint}`));
      body.appendChild(card);
    }
    const achievements = this.api.quests.achievements();
    body.appendChild(el('div', 'section-label', 'Achievements'));
    const grid = el('div', 'achievement-grid');
    for (const achievement of achievements) {
      const chip = el('div', `achievement ${achievement.done ? 'unlocked' : ''}`);
      chip.appendChild(el('span', '', achievement.done ? '🏆' : '🔒'));
      chip.appendChild(el('span', '', achievement.label));
      grid.appendChild(chip);
    }
    body.appendChild(grid);
    this.open(backdrop);
  }

  openCharacter() {
    const { backdrop, body } = this.backdropPanel('Character', 'Your student profile');
    const stats = el('div', 'stat-list');
    for (const [key, value] of Object.entries(this.api.simulation.stats)) stats.appendChild(statRow(key, value));
    body.appendChild(stats);
    const efficiency = this.api.simulation.efficiency();
    const info = el('div', 'info-card');
    info.innerHTML = `<strong>Focused output</strong><span>${Math.round(efficiency * 100)}% — low hunger, energy or focus reduces how well you work and study.</span>`;
    body.appendChild(info);
    body.appendChild(el('div', 'section-label', 'Relationships'));
    const rel = el('div', 'rel-list');
    for (const npc of this.api.npcs.instances) {
      const row = el('div', 'rel-row');
      row.innerHTML = `<span>${npc.name}</span><span>${this.api.npcs.relationships[npc.id] ?? 0} / 100</span>`;
      rel.appendChild(row);
    }
    body.appendChild(rel);
    if (this.api.player.session) {
      body.appendChild(el('div', 'section-label', 'Current session'));
      const row = el('div', 'info-card');
      row.innerHTML = `<strong>${this.api.player.session.label}</strong><span>${Math.ceil(this.api.player.session.remaining)} of ${this.api.player.session.total} minutes remaining.</span>`;
      body.appendChild(row);
    }
    body.appendChild(button('Close', 'btn', () => this.close()));
    this.open(backdrop);
  }

  openMap() {
    const { backdrop, body } = this.backdropPanel('Map', 'Places you have discovered');
    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 470;
    canvas.className = 'map-canvas';
    body.appendChild(canvas);
    const legend = el('div', 'map-legend');
    legend.innerHTML = '<span><i class="dot home"></i>Home</span><span><i class="dot food"></i>Food</span><span><i class="dot shop"></i>Shop</span><span><i class="dot campus"></i>Campus</span>';
    body.appendChild(legend);
    drawMap(canvas, this.api);
    body.appendChild(button('Close', 'btn', () => this.close()));
    this.open(backdrop);
  }

  openSettings() {
    const { backdrop, body } = this.backdropPanel('Settings', 'Graphics, audio and saves');
    const label = el('div', 'section-label', 'Graphics quality');
    body.appendChild(label);
    const row = el('div', 'segmented');
    for (const preset of ['low', 'medium', 'high'] as const) {
      const chip = button(preset[0].toUpperCase() + preset.slice(1), 'segment', () => {
        this.api.setPreset(preset);
        row.querySelectorAll('.segment').forEach((node) => node.classList.remove('active'));
        chip.classList.add('active');
      });
      if (this.api.settings.preset === preset) chip.classList.add('active');
      row.appendChild(chip);
    }
    body.appendChild(row);
    const sfxRow = el('div', 'toggle-row');
    sfxRow.appendChild(el('span', '', 'Interface sound effects'));
    const sfx = button(this.api.settings.sfx ? 'On' : 'Off', 'toggle-btn', () => this.api.toggleSfx());
    sfxRow.appendChild(sfx);
    body.appendChild(sfxRow);
    body.appendChild(el('div', 'section-label', 'Controller'));
    const status = el('div', 'info-card');
    status.innerHTML = `<strong>${this.api.controller?.status === 'connected' ? 'Phone controller connected' : 'No phone connected'}</strong><span>Use Tab or the controller button to open the pairing panel.</span>`;
    body.appendChild(status);
    body.appendChild(el('div', 'section-label', 'Saves'));
    for (const slot of this.api.save.getSlots()) {
      const row = el('div', 'slot-row');
      row.innerHTML = `<div><strong>Slot ${slot.slot + 1}</strong><div class="slot-meta">${slot.exists ? `Day ${slot.day} · ${slot.timeLabel} · Rp${slot.wallet.toLocaleString('id-ID')}` : 'Empty'}</div></div>`;
      row.appendChild(button('Save now', 'btn btn-small', () => {
        this.api.saveGame();
        this.hud.toast(`Saved to slot ${slot.slot + 1}`, 'success');
      }));
      body.appendChild(row);
    }
    body.appendChild(button('Close', 'btn', () => this.close()));
    this.open(backdrop);
  }

  openController() {
    const { backdrop, body } = this.backdropPanel('Smartphone Controller', 'Same Wi-Fi · no app required', '640px');
    const link = this.api.controller;
    const status = el('div', `controller-status ${link?.status === 'connected' ? 'online' : ''}`);
    status.innerHTML = `<span class="dot"></span><strong>${link?.status === 'connected' ? 'Phone connected' : link?.status === 'connecting' ? 'Connecting…' : 'Waiting for phone'}</strong><span>${link?.status === 'connected' ? 'The joystick and buttons are live.' : 'Scan the QR code with a phone on the same Wi-Fi network.'}</span>`;
    body.appendChild(status);
    if (link?.qrSvgUrl) {
      const img = document.createElement('img');
      img.className = 'qr';
      img.src = link.qrSvgUrl;
      img.alt = 'Controller pairing QR code';
      body.appendChild(img);
    } else {
      body.appendChild(el('p', 'fineprint', 'Start the local controller server to generate a QR code: npm run server'));
    }
    if (link?.pairingUrl) body.appendChild(el('code', 'pairing-url', link.pairingUrl));
    body.appendChild(el('p', 'fineprint', 'Keep the desktop and the phone on the same local network. The controller sends input only; it cannot run arbitrary commands.'));
    this.buildTestPad(body);
    body.appendChild(button('Close', 'btn', () => this.close()));
    this.open(backdrop);
  }

  openMenu(vendorId: string) {
    const menu = this.api.economy.getMenu(vendorId);
    if (!menu) return;
    const { backdrop, body } = this.backdropPanel(menu.name, menu.subtitle);
    const list = el('div', 'menu-list');
    const render = () => {
      list.innerHTML = '';
      for (const item of menu.items) {
        const row = el('div', 'menu-item');
        row.innerHTML = `<span class="item-icon">${item.icon}</span><div class="item-info"><strong>${item.name}</strong><span>${item.description}</span></div><span class="menu-price">Rp${item.price.toLocaleString('id-ID')}</span>`;
        const buy = button(item.price === 0 ? 'Take' : 'Buy', 'btn btn-small', () => {
          const result = this.api.buyFood(item.id, vendorId);
          if (!result.ok) {
            this.hud.toast(result.reason ?? 'Cannot buy that', 'warn');
            return;
          }
          this.hud.toast(`${item.name} added to your bag`, 'success');
          render();
        });
        if (this.api.economy.wallet < item.price) buy.disabled = true;
        row.appendChild(buy);
        list.appendChild(row);
      }
    };
    render();
    body.appendChild(list);
    body.appendChild(el('p', 'fineprint', 'Prices are fictional and balanced for gameplay.'));
    body.appendChild(button('Close', 'btn', () => this.close()));
    this.open(backdrop);
  }

  openKitchen() {
    this.openMenu('kitchen');
  }

  isOpen() {
    return Boolean(this.active || this.dialog || this.phone);
  }

  private buildTestPad(body: HTMLElement) {
    const pad = el('div', 'test-pad');
    pad.appendChild(el('div', 'section-label', 'Test pad (desktop)'));
    const stick = el('div', 'test-stick');
    const knob = el('div', 'test-knob');
    stick.appendChild(knob);
    const state = { x: 0, y: 0 };
    let dragging = false;
    const apply = () => {
      knob.style.transform = `translate(-50%, -50%) translate(${state.x * 26}px, ${state.y * 26}px)`;
      this.api.controller?.sendTestInput({ move: { x: state.x, y: state.y }, buttons: {}, timestamp: Date.now() });
    };
    const update = (event: PointerEvent) => {
      const rect = stick.getBoundingClientRect();
      const dx = (event.clientX - rect.left) / rect.width - 0.5;
      const dy = (event.clientY - rect.top) / rect.height - 0.5;
      const length = Math.hypot(dx, dy);
      if (length > 0.5) {
        state.x = dx / length * 0.5;
        state.y = dy / length * 0.5;
      } else {
        state.x = dx * 2;
        state.y = dy * 2;
      }
      apply();
    };
    stick.addEventListener('pointerdown', (event) => {
      dragging = true;
      stick.setPointerCapture(event.pointerId);
      update(event);
    });
    stick.addEventListener('pointermove', (event) => {
      if (dragging) update(event);
    });
    stick.addEventListener('pointerup', () => {
      dragging = false;
      state.x = 0;
      state.y = 0;
      apply();
    });
    pad.appendChild(stick);
    const buttons = el('div', 'test-buttons');
    for (const [label, key] of [['A', 'A'], ['B', 'B'], ['X', 'X'], ['Y', 'Y'], ['RUN', 'RUN']] as const) {
      const btn = button(label, 'test-btn', () => {
        this.api.controller?.sendTestInput({ move: { x: state.x, y: state.y }, buttons: { [key]: true }, timestamp: Date.now() });
        setTimeout(() => {
          this.api.controller?.sendTestInput({ move: { x: state.x, y: state.y }, buttons: {}, timestamp: Date.now() });
        }, 120);
      });
      buttons.appendChild(btn);
    }
    pad.appendChild(buttons);
    body.appendChild(pad);
  }

  /* --------------------------------------------------------------- phone */

  openPhone() {
    this.close();
    const root = el('div', 'phone-shell');
    const screen = el('div', 'phone-screen');
    const status = el('div', 'phone-status');
    status.innerHTML = `<span>${this.api.clock.timeLabel}</span><span>◍ 5G ▮</span>`;
    screen.appendChild(status);
    const header = el('div', 'phone-header');
    header.appendChild(el('span', 'phone-app-title', 'KOST LIFE'));
    const body = el('div', 'phone-body');
    screen.appendChild(header);
    screen.appendChild(body);
    const tabbar = el('div', 'phone-tabs');
    const tabs: Array<[Tab, string]> = [
      ['wallet', 'Wallet'],
      ['calendar', 'Calendar'],
      ['messages', 'Messages'],
      ['map', 'Map'],
      ['projects', 'Projects'],
      ['jobs', 'Jobs'],
      ['settings', 'Settings'],
    ];
    for (const [tab, label] of tabs) {
      const btn = button(label, 'phone-tab', () => {
        this.phoneTab = tab;
        for (const node of tabbar.querySelectorAll('.phone-tab')) node.classList.remove('active');
        btn.classList.add('active');
        renderPhone();
      });
      if (tab === this.phoneTab) btn.classList.add('active');
      tabbar.appendChild(btn);
    }
    screen.appendChild(tabbar);
    root.appendChild(screen);
    document.body.appendChild(root);
    this.phone = root;
    requestAnimationFrame(() => root.classList.add('visible'));
    const renderPhone = () => {
      body.innerHTML = '';
      switch (this.phoneTab) {
        case 'wallet': this.renderWallet(body); break;
        case 'calendar': this.renderCalendar(body); break;
        case 'messages': this.renderMessages(body); break;
        case 'map': this.renderPhoneMap(body); break;
        case 'projects': this.renderProjects(body); break;
        case 'jobs': this.renderJobs(body); break;
        case 'settings': this.renderPhoneSettings(body); break;
      }
    };
    renderPhone();
  }

  private renderWallet(body: HTMLElement) {
    const header = el('div', 'phone-balance');
    header.innerHTML = `<span>Saldo</span><strong>Rp${this.api.economy.wallet.toLocaleString('id-ID')}</strong>`;
    body.appendChild(header);
    const list = el('div', 'tx-list');
    for (const entry of this.api.economy.transactions.slice(-12).reverse()) {
      const row = el('div', 'tx-row');
      row.innerHTML = `<span>${entry.label}</span><span class="${entry.amount >= 0 ? 'positive' : 'negative'}">${entry.amount >= 0 ? '+' : ''}Rp${Math.abs(entry.amount).toLocaleString('id-ID')}</span>`;
      list.appendChild(row);
    }
    body.appendChild(list);
    body.appendChild(el('p', 'fineprint', 'Food, coffee and laundry all come from the same wallet.'));
  }

  private renderCalendar(body: HTMLElement) {
    const day = (this.api.clock.day - 1) % 7;
    const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const schedule: Record<number, Array<[string, string]>> = {
      0: [['08:00', 'Calculus I'], ['10:30', 'Data Structures'], ['13:00', 'Web Engineering'], ['15:30', 'Indonesian Language']],
      1: [['08:00', 'Calculus I'], ['10:30', 'Data Structures'], ['13:00', 'Linear Algebra'], ['15:30', 'Indonesian Language']],
      2: [['08:00', 'Algorithms'], ['10:30', 'Web Engineering'], ['13:00', 'Physics Lab'], ['15:30', 'Public Speaking']],
      3: [['08:00', 'Algorithms'], ['10:30', 'Database Systems'], ['13:00', 'Calculus I'], ['15:30', 'Indonesian Language']],
      4: [['08:00', 'Capstone Seminar'], ['10:30', 'Database Systems'], ['13:00', 'Free period'], ['15:30', 'Student Council']],
    };
    body.appendChild(el('div', 'phone-date', names[day]));
    if (day >= 5) {
      body.appendChild(el('p', 'empty', 'No classes today. A good day for laundry, side projects or a long walk.'));
    }
    for (const [time, title] of schedule[day] ?? []) {
      const row = el('div', 'cal-row');
      row.innerHTML = `<span class="cal-time">${time}</span><span>${title}</span>`;
      body.appendChild(row);
    }
    body.appendChild(el('p', 'fineprint', 'Campus opens at 07:00. The computer lab is usually quieter after 15:00.'));
  }

  private renderMessages(body: HTMLElement) {
    const messages = this.api.messages;
    if (!messages.length) body.appendChild(el('p', 'empty', 'No messages yet.'));
    for (const message of messages.slice(-8)) {
      const row = el('div', `message ${message.read ? '' : 'unread'}`);
      row.innerHTML = `<div class="message-meta"><strong>${message.from}</strong><span>Day ${message.day} · ${message.time}</span></div><p>${message.text}</p>`;
      row.addEventListener('click', () => {
        message.read = true;
        row.classList.remove('unread');
      });
      body.appendChild(row);
    }
  }

  private renderPhoneMap(body: HTMLElement) {
    const canvas = document.createElement('canvas');
    canvas.width = 340;
    canvas.height = 300;
    canvas.className = 'phone-map';
    body.appendChild(canvas);
    drawPhoneMap(canvas, this.api);
  }

  private renderProjects(body: HTMLElement) {
    const projects = [
      { title: 'Kost Life Simulator', progress: Math.min(96, 42 + (this.api.quests.counters['code_sessions'] ?? 0) * 8), note: 'A tiny life-sim prototype.' },
      { title: 'Portfolio Website', progress: 28, note: 'Case studies and project write-ups.' },
      { title: 'Campus Hackathon Idea', progress: 12, note: 'Draft pitch for the next event.' },
    ];
    for (const project of projects) {
      const card = el('div', 'project-card');
      card.innerHTML = `<strong>${project.title}</strong><span>${project.note}</span><div class="progress"><span style="width:${project.progress}%"></span></div><em>${project.progress}%</em>`;
      body.appendChild(card);
    }
  }

  private renderJobs(body: HTMLElement) {
    const jobs = [
      { title: 'Freelance web build', pay: 25000, time: 45, note: 'Small agency needs a simple landing page.' },
      { title: 'Data cleanup gig', pay: 18000, time: 30, note: 'Spreadsheet work, can be done offline.' },
      { title: 'Campus event photographer', pay: 12000, time: 20, note: 'Saturday afternoon, campus courtyard.' },
    ];
    for (const job of jobs) {
      const card = el('div', 'job-card');
      card.innerHTML = `<div><strong>${job.title}</strong><span>${job.note}</span></div><div class="job-pay">Rp${job.pay.toLocaleString('id-ID')}<em>${job.time} min</em></div>`;
      card.appendChild(button('Start', 'btn btn-small', () => {
        if (this.api.startWork('freelance')) this.close();
      }));
      body.appendChild(card);
    }
  }

  private renderPhoneSettings(body: HTMLElement) {
    const row = el('div', 'segmented');
    for (const preset of ['low', 'medium', 'high'] as const) {
      const chip = button(preset[0].toUpperCase() + preset.slice(1), 'segment', () => {
        this.api.setPreset(preset);
        row.querySelectorAll('.segment').forEach((node) => node.classList.remove('active'));
        chip.classList.add('active');
      });
      if (this.api.settings.preset === preset) chip.classList.add('active');
      row.appendChild(chip);
    }
    body.appendChild(row);
    const sfx = button(this.api.settings.sfx ? 'Sound: On' : 'Sound: Off', 'btn', () => this.api.toggleSfx());
    body.appendChild(sfx);
    body.appendChild(el('p', 'fineprint', 'Controls: WASD move · Shift run · E interact · Esc pause.'));
  }

  /* ----------------------------------------------------------- dialogue */

  showDialogue() {
    const dialogue = this.api.dialogue();
    if (!dialogue) return;
    this.closeDialoguePanel();
    const backdrop = el('div', 'modal-backdrop dialogue-backdrop');
    const panel = el('div', 'panel dialogue-panel');
    panel.style.maxWidth = '460px';
    const portrait = el('div', 'dialogue-portrait');
    portrait.textContent = dialogue.npcName.slice(0, 1).toUpperCase();
    const head = el('div', 'dialogue-head');
    head.appendChild(el('strong', '', dialogue.npcName));
    head.appendChild(el('span', '', dialogue.role));
    panel.appendChild(portrait);
    panel.appendChild(head);
    panel.appendChild(el('p', 'dialogue-text', dialogue.text));
    const rel = el('div', 'relationship-bar');
    rel.innerHTML = `<span style="width:${Math.round(dialogue.relationship)}%"></span>`;
    panel.appendChild(rel);
    const topics = el('div', 'topic-list');
    for (const topic of dialogue.topics) {
      topics.appendChild(button(topic.label, 'btn btn-small', () => {
        this.api.dialogueTopic(topic.id);
        this.showDialogue();
      }));
    }
    panel.appendChild(topics);
    const close = button('Close', 'btn', () => this.closeDialoguePanel());
    panel.appendChild(close);
    backdrop.appendChild(panel);
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) this.closeDialoguePanel();
    });
    document.body.appendChild(backdrop);
    this.dialog = backdrop;
    requestAnimationFrame(() => backdrop.classList.add('visible'));
  }

  closeDialoguePanel() {
    if (!this.dialog) return;
    this.dialog.classList.remove('visible');
    const node = this.dialog;
    this.dialog = null;
    setTimeout(() => node.remove(), 200);
  }
}

/* ------------------------------------------------------------------ */

function drawMap(canvas: HTMLCanvasElement, api: AppApi) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const width = canvas.width;
  const height = canvas.height;
  const map = { x1: -18, x2: 18, z1: -58, z2: 6 };
  const toX = (x: number) => ((x - map.x1) / (map.x2 - map.x1)) * width;
  const toY = (z: number) => ((z - map.z1) / (map.z2 - map.z1)) * height;
  ctx.fillStyle = '#e8dfcf';
  ctx.fillRect(0, 0, width, height);
  // Roads
  ctx.fillStyle = '#b9b2a6';
  ctx.fillRect(toX(-18), toY(-8.6), toX(18) - toX(-18), toY(-5.2) - toY(-8.6));
  ctx.fillStyle = '#8d8a86';
  ctx.fillRect(toX(-18), toY(-12.4), toX(18) - toX(-18), toY(-8.6) - toY(-12.4));
  // Campus
  ctx.fillStyle = '#d8d3c4';
  ctx.fillRect(toX(-18), toY(-58), toX(18) - toX(-18), toY(-24) - toY(-58));
  // Buildings
  ctx.fillStyle = '#cbbfa9';
  ctx.fillRect(toX(-13.4), toY(-5.2), toX(13.4) - toX(-13.4), toY(5.2) - toY(-5.2));
  ctx.fillStyle = '#b3a894';
  ctx.fillRect(toX(-15), toY(-31), toX(15) - toX(-15), toY(-46) - toY(-31));
  ctx.fillStyle = '#bfb39e';
  ctx.fillRect(toX(-15), toY(-56), toX(-7) - toX(-15), toY(-46) - toY(-56));
  ctx.fillStyle = '#c8bda6';
  ctx.fillRect(toX(7), toY(-44), toX(17) - toX(7), toY(-33) - toY(-44));
  ctx.fillStyle = '#bdb09a';
  ctx.fillRect(toX(-9), toY(-32), toX(-2) - toX(-9), toY(-26) - toY(-32));
  // Markers
  for (const marker of MARKERS) {
    const discovered = api.discovered.includes(marker.id);
    if (!discovered && marker.id !== 'kost') continue;
    const x = toX(marker.x);
    const y = toY(marker.z);
    const color = marker.kind === 'home' ? '#7fa86f' : marker.kind === 'food' ? '#c96a4f' : marker.kind === 'shop' ? '#7f9b6a' : '#5b7fa8';
    ctx.beginPath();
    ctx.arc(x, y, discovered ? 6 : 4, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = '#3f3a32';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(marker.label, x + 9, y + 4);
  }
  // Player
  const px = toX(api.player.position.x);
  const py = toY(api.player.position.z);
  ctx.beginPath();
  ctx.arc(px, py, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#2f6f4f';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawPhoneMap(canvas: HTMLCanvasElement, api: AppApi) {
  const ctx = canvas.getContext('2d')!;
  const width = canvas.width;
  const height = canvas.height;
  const map = { x1: -18, x2: 18, z1: -58, z2: 6 };
  const toX = (x: number) => ((x - map.x1) / (map.x2 - map.x1)) * width;
  const toY = (z: number) => ((z - map.z1) / (map.z2 - map.z1)) * height;
  ctx.fillStyle = '#e8dfcf';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#d8d3c4';
  ctx.fillRect(toX(-18), toY(-58), toX(18) - toX(-18), toY(-24) - toY(-58));
  ctx.fillStyle = '#8d8a86';
  ctx.fillRect(toX(-18), toY(-12.4), toX(18) - toX(-18), toY(-8.6) - toY(-12.4));
  for (const marker of MARKERS) {
    if (!api.discovered.includes(marker.id)) continue;
    ctx.beginPath();
    ctx.arc(toX(marker.x), toY(marker.z), 4, 0, Math.PI * 2);
    ctx.fillStyle = marker.kind === 'home' ? '#7fa86f' : marker.kind === 'food' ? '#c96a4f' : '#5b7fa8';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(toX(api.player.position.x), toY(api.player.position.z), 4, 0, Math.PI * 2);
  ctx.fillStyle = '#2f6f4f';
  ctx.fill();
}
