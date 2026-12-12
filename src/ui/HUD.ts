import type { GameClock } from '../core/Clock';
import { STAT_META } from '../core/Simulation';
import type { Simulation } from '../core/Simulation';
import type { QuestSystem } from '../systems/QuestSystem';
import type { NPCSystem } from '../systems/NPCSystem';
import type { Economy } from '../systems/Economy';
import type { PlayerController } from '../player/PlayerController';

export type ToastTone = 'info' | 'success' | 'warn';

export class HUD {
  readonly root: HTMLElement;
  private clockEl!: HTMLElement;
  private dayEl!: HTMLElement;
  private walletEl!: HTMLElement;
  private statsEl!: HTMLElement;
  private questEl!: HTMLElement;
  private sessionEl!: HTMLElement;
  private sessionFill!: HTMLElement;
  private sessionLabel!: HTMLElement;
  private toastRoot!: HTMLElement;
  private controllerEl!: HTMLElement;
  private statBars = new Map<string, HTMLElement>();
  private statValues = new Map<string, HTMLElement>();
  private lastToastAt = 0;
  private controllerLabel = 'Controller offline';

  constructor(domRoot: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'hud';
    this.root.innerHTML = `
      <div class="hud-top-left">
        <div class="clock-line"><span class="clock-day" id="hud-day">Day 1</span><span class="clock-time" id="hud-clock">07:00 AM</span></div>
        <div class="clock-sub" id="hud-phase">Morning · Sunny</div>
      </div>
      <div class="hud-top-right">
        <div class="wallet-chip"><span class="wallet-label">Rp</span><span id="hud-wallet">250.000</span></div>
        <button class="hud-phone-btn" id="hud-phone" type="button" title="Open phone (P)">Phone</button>
        <button class="hud-controller-btn" id="hud-controller" type="button" title="Controller (Tab)">⌁</button>
      </div>
      <div class="hud-stats" id="hud-stats"></div>
      <div class="hud-quest" id="hud-quest">
        <div class="quest-kicker">Current quest</div>
        <div class="quest-title" id="hud-quest-title">Welcome to the Kost</div>
        <div class="quest-objective" id="hud-quest-objective">Wake up in your bed</div>
      </div>
      <div class="hud-session hidden" id="hud-session">
        <div class="session-head"><span id="hud-session-label">Working…</span><span id="hud-session-time"></span></div>
        <div class="session-bar"><span id="hud-session-fill"></span></div>
      </div>
      <div class="hud-controller" id="hud-controller-status"><span class="dot"></span><span id="hud-controller-text">Controller offline</span></div>
      <div class="hud-toasts" id="hud-toasts"></div>
    `;
    domRoot.appendChild(this.root);
    this.clockEl = this.root.querySelector('#hud-clock') as HTMLElement;
    this.dayEl = this.root.querySelector('#hud-day') as HTMLElement;
    this.walletEl = this.root.querySelector('#hud-wallet') as HTMLElement;
    this.statsEl = this.root.querySelector('#hud-stats') as HTMLElement;
    this.questEl = this.root.querySelector('#hud-quest') as HTMLElement;
    this.sessionEl = this.root.querySelector('#hud-session') as HTMLElement;
    this.sessionFill = this.root.querySelector('#hud-session-fill') as HTMLElement;
    this.sessionLabel = this.root.querySelector('#hud-session-label') as HTMLElement;
    this.sessionTime = this.root.querySelector('#hud-session-time') as HTMLElement;
    this.toastRoot = this.root.querySelector('#hud-toasts') as HTMLElement;
    this.controllerEl = this.root.querySelector('#hud-controller-status') as HTMLElement;
    this.controllerText = this.root.querySelector('#hud-controller-text') as HTMLElement;
    this.buildStats();
    this.root.querySelector('#hud-phone')!.addEventListener('click', () => (window as any).__openPhone?.());
    this.root.querySelector('#hud-controller')!.addEventListener('click', () => (window as any).__openController?.());
  }

  private sessionTime!: HTMLElement;
  private controllerText!: HTMLElement;

  private buildStats() {
    for (const [key, meta] of Object.entries(STAT_META)) {
      const row = document.createElement('div');
      row.className = 'stat-row';
      row.innerHTML = `
        <span class="stat-icon">${meta.icon}</span>
        <span class="stat-name">${meta.label}</span>
        <span class="stat-bar"><span class="stat-fill"></span></span>
        <span class="stat-value">0</span>
      `;
      this.statsEl.appendChild(row);
      this.statBars.set(key, row.querySelector('.stat-fill') as HTMLElement);
      this.statValues.set(key, row.querySelector('.stat-value') as HTMLElement);
    }
  }

  update(clock: GameClock, simulation: Simulation, quests: QuestSystem, economy: Economy, npcs: NPCSystem, player: PlayerController) {
    this.clockEl.textContent = clock.timeLabel;
    this.dayEl.textContent = `Day ${clock.day}`;
    this.walletEl.textContent = economy.wallet.toLocaleString('id-ID');
    const phase = clock.phase;
    this.root.querySelector('#hud-phase')!.textContent = `${phaseLabel(phase)} · ${weatherLabel()}`;
    for (const [key, value] of Object.entries(simulation.stats)) {
      const bar = this.statBars.get(key);
      const label = this.statValues.get(key);
      if (!bar || !label) continue;
      bar.style.width = `${Math.round(value)}%`;
      bar.style.background = statColor(key, value);
      label.textContent = String(Math.round(value));
      bar.parentElement!.classList.toggle('low', value < 25);
    }
    const active = quests.activeQuestIds.map((id) => quests.states.find((s) => s.id === id)).filter(Boolean);
    if (active.length) {
      const quest = active[0];
      const next = quest.objectives.find((o) => !o.done);
      this.questEl.classList.remove('hidden');
      this.root.querySelector('#hud-quest-title')!.textContent = quest.title;
      this.root.querySelector('#hud-quest-objective')!.textContent = next ? next.label : 'Completed';
    } else {
      this.questEl.classList.add('hidden');
    }
    const session = player.session;
    if (session && session.total > 0) {
      this.sessionEl.classList.remove('hidden');
      const progress = 1 - session.remaining / session.total;
      this.sessionFill.style.width = `${Math.round(progress * 100)}%`;
      this.sessionLabel.textContent = session.label;
      this.sessionTime.textContent = `${Math.ceil(session.remaining)} min left`;
    } else {
      this.sessionEl.classList.add('hidden');
    }
  }

  toast(message: string, tone: ToastTone = 'info') {
    const el = document.createElement('div');
    el.className = `toast toast-${tone}`;
    el.textContent = message;
    this.toastRoot.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 300);
    }, 3600);
  }

  setController(status: 'offline' | 'connecting' | 'connected', label?: string) {
    this.controllerEl.dataset.state = status;
    this.controllerLabel = label ?? (status === 'connected' ? 'Phone controller connected' : status === 'connecting' ? 'Connecting…' : 'Controller offline');
    this.controllerText.textContent = this.controllerLabel;
  }

  clearToasts() {
    this.toastRoot.innerHTML = '';
  }
}

export function phaseLabel(phase: string): string {
  switch (phase) {
    case 'night': return 'Night';
    case 'dawn': return 'Dawn';
    case 'morning': return 'Morning';
    case 'midday': return 'Midday';
    case 'afternoon': return 'Afternoon';
    case 'sunset': return 'Sunset';
    default: return 'Day';
  }
}

let weather = 'sunny';
export function setWeatherLabel(value: string) {
  weather = value;
}
function weatherLabel() {
  return weather;
}

export function statColor(key: string, value: number): string {
  if (value < 25) return '#d4685a';
  if (value < 50) return '#d6a85f';
  if (key === 'hunger' || key === 'hygiene') return '#7fa86f';
  return '#8fb8a8';
}
