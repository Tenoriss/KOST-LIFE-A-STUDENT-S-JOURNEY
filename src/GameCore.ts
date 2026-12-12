import * as THREE from 'three';
import { Engine } from './core/Engine';
import { GameClock, MINUTES_PER_REAL_SECOND } from './core/Clock';
import { InputManager } from './core/Input';
import { Simulation } from './core/Simulation';
import { events } from './core/Events';
import { SaveManager, defaultPlayerState } from './core/Save';
import type { Message, PlayerState } from './core/types';
import { CollisionWorld } from './world/Collision';
import { MaterialFactory } from './world/Materials';
import { buildBoardingHouse } from './world/BoardHouse';
import { buildNeighborhood } from './world/Neighborhood';
import { buildCampus } from './world/Campus';
import { Weather } from './world/Weather';
import { LAYOUT, PLAYER_HEIGHT, ZONES, insideZone } from './world/Layout';
import { PlayerController } from './player/PlayerController';
import { InteractionSystem } from './systems/Interaction';
import { QuestSystem } from './systems/QuestSystem';
import { Economy } from './systems/Economy';
import { NPCSystem } from './systems/NPCSystem';
import { HUD } from './ui/HUD';
import { Panels } from './ui/Panels';
import { ControllerClient } from './controller/ControllerClient';
import type { ControllerLink } from './controller/ControllerClient';
import { setWeatherLabel } from './ui/HUD';
import type { AppApi } from './ui/api';
import type { InteractableSpec } from './systems/Interaction';

const INITIAL_MESSAGES: Message[] = [
  { id: 'm1', from: 'Dimas', text: 'Kamu sudah pindah? Kamar 3 bagus, jendela depannya ke jalan.', read: false, day: 1, time: 7 * 60 },
  { id: 'm2', from: 'Ibu Sari', text: 'Air panas di dapur. Jangan lupa menutup kamar kalau malam.', read: false, day: 1, time: 7 * 60 },
  { id: 'm3', from: 'Campus', text: 'Reminder: capstone seminar besok pukul 08.00.', read: true, day: 1, time: 6 * 60 },
];

const SETTINGS_KEY = 'kostlife.settings.v1';

export class GameCore implements AppApi {
  readonly engine: Engine;
  readonly clock: GameClock;
  simulation: Simulation;
  readonly input: InputManager;
  readonly collision = new CollisionWorld();
  quests: QuestSystem;
  economy: Economy;
  npcs: NPCSystem;
  readonly save: SaveManager;
  readonly hud: HUD;
  readonly panels: Panels;
  controller: ControllerLink | null = null;
  messages: Message[] = [];
  flags: Record<string, boolean> = {};
  discovered: string[] = ['kost'];
  relationships: Record<string, number> = {};
  counters: Record<string, number> = {};
  readonly settings: { preset: 'low' | 'medium' | 'high'; sfx: boolean };
  state: 'menu' | 'playing' = 'menu';
  private paused = false;
  private worldRoot = new THREE.Group();
  private weather: Weather;
  private minutesSinceSave = 0;
  private lastWeatherKey = -1;
  private lastHudUpdate = 0;
  private nightOwlAnnounced = false;
  private playerStartedInsideBedroom = true;
  private readonly npcSpecs = new Map<string, InteractableSpec>();
  readonly player: PlayerController;
  interaction: InteractionSystem;
  private readonly materials: MaterialFactory;
  private home = new THREE.Group();
  private npcGroup = new THREE.Group();

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement) {
    this.engine = new Engine(canvas);
    this.materials = new MaterialFactory(this.engine);
    this.clock = new GameClock();
    this.simulation = new Simulation();
    this.input = new InputManager();
    this.quests = new QuestSystem();
    this.weather = new Weather(this.engine.scene);
    this.settings = this.loadSettings();
    this.player = new PlayerController(this.engine, this.input, this.collision);
    this.engine.scene.add(this.player.character.group);
    this.player.character.group.position.set(LAYOUT.playerStart.x, 0, LAYOUT.playerStart.z);
    this.player.character.group.rotation.y = this.player.facing;
    this.npcs = new NPCSystem(this.clock, this.player, this.quests);
    for (const npc of this.npcs.instances) this.npcGroup.add(npc.group);
    this.engine.scene.add(this.npcGroup);
    this.economy = new Economy(this.simulation, this.quests);
    this.quests.startQuest('welcome');
    this.engine.setPreset(this.settings.preset);
    this.buildWorld();
    this.interaction = new InteractionSystem(this.engine, this.input, this.player, uiRoot);
    for (const spec of [...this.homeInteractables]) this.interaction.register(spec);
    this.save = new SaveManager();
    this.hud = new HUD(uiRoot);
    this.panels = new Panels(this as unknown as AppApi, this.hud);
    this.controller = new ControllerClient(this.input);
    this.controller.prepare();
    this.bindEvents();
    this.hud.setController('connecting', 'Looking for controller server');
    // Safety net: a single click on the world opens the main menu if it is
    // somehow not up yet (throttled frames, resumed tab, older cached build).
    window.addEventListener('pointerdown', (event) => {
      if (this.state !== 'menu' || this.panels.isOpen()) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest?.('.modal-backdrop')) return;
      try {
        this.panels.openMainMenu();
      } catch (error) {
        console.error('[kostlife] menu fallback failed', error);
      }
    }, true);
  }

  private homeInteractables: InteractableSpec[] = [];

  private buildWorld() {
    const house = buildBoardingHouse(this.materials, this.collision);
    const hood = buildNeighborhood(this.materials, this.collision);
    const campus = buildCampus(this.materials, this.collision);
    this.homeInteractables = [...house.interactables, ...hood.interactables, ...campus.interactables];
    this.home = new THREE.Group();
    this.home.add(house.group, hood.group, campus.group);
    this.home.name = 'world';
    this.engine.scene.add(this.home);
  }

  private bindEvents() {
    events.on('interact', (payload) => this.handleInteract(payload as { action: string; payload?: unknown; id: string }));
    events.on('controller:status', ({ status }) => {
      if (status === 'connected') this.hud.setController('connected', 'Phone controller connected');
      else if (status === 'connecting') this.hud.setController('connecting', 'Connecting to controller server');
      else this.hud.setController('offline', 'Controller offline');
    });
    events.on('controller:phone-connected', () => this.hud.toast('Phone controller connected', 'success'));
    events.on('controller:phone-disconnected', () => this.hud.setController('connecting', 'Phone disconnected'));
    events.on('food:bought', ({ itemId }) => {
      const item = this.economy.getItem(itemId);
      if (item && item.category === 'food' && !this.quests.flags.has('breakfast_bought')) {
        this.quests.flag('breakfast_bought', true);
      }
    });
    events.on('quest:completed', ({ questId }) => {
      const state = this.quests.states.find((item) => item.id === questId);
      if (state) this.hud.toast(`Reward: ${state.rewardXp} XP${state.rewardWallet ? ` · Rp${state.rewardWallet.toLocaleString('id-ID')}` : ''}`, 'success');
    });
    events.on('clock:day', () => {
      this.quests.beginDay(this.clock.day);
      this.npcs.update(0);
    });
    this.clock.onHour(() => {
      this.updateWeather();
      this.checkZones();
    });
    this.clock.onMinute(() => {
      this.checkZones();
      if (this.state === 'playing' && !this.isPaused()) {
        this.minutesSinceSave += 1;
        if (this.minutesSinceSave >= 30) this.saveGame(0);
      }
    });
  }

  private updateWeather() {
    const key = this.clock.day * 24 + this.clock.hour;
    if (key === this.lastWeatherKey) return;
    this.lastWeatherKey = key;
    const rng = hash01(key * 9301 + 49297);
    let weather = 'sunny';
    if (rng < 0.16) weather = 'rainy';
    else if (rng < 0.48) weather = 'cloudy';
    this.engine.weatherSun = weather === 'rainy' ? 0.55 : weather === 'cloudy' ? 0.82 : 1;
    this.engine.weatherHemi = weather === 'rainy' ? 0.72 : weather === 'cloudy' ? 0.9 : 1;
    this.weather.setRain(weather === 'rainy' ? 0.9 : 0);
    setWeatherLabel(weather);
  }

  private checkZones() {
    if (this.state !== 'playing') return;
    const p = this.player.position;
    if (this.playerStartedInsideBedroom && !insideZone(p, ZONES.bedroom, 0.1)) {
      this.playerStartedInsideBedroom = false;
      this.quests.flag('left_bedroom', true);
    }
    if (insideZone(p, ZONES.campus)) {
      this.addDiscovery('campus', 'Campus gate');
      if (!this.quests.flags.has('campus_reached')) this.quests.flag('campus_reached', true);
      this.quests.startQuest('first_day');
    }
    if (insideZone(p, { x1: -15, x2: -7, z1: -56, z2: -46 })) {
      this.addDiscovery('lab', 'Computer laboratory');
      if (!this.quests.flags.has('lab_entered')) this.quests.flag('lab_entered', true);
    }
    if (insideZone(p, { x1: 7, x2: 17, z1: -44, z2: -33 })) this.addDiscovery('library', 'Library');
    if (insideZone(p, { x1: -2, x2: 7, z1: -55, z2: -46 })) this.addDiscovery('classroom', 'Lecture hall');
    if (insideZone(p, { x1: -15, x2: -8, z1: -21, z2: -15 })) this.addDiscovery('minimarket', 'Minimarket');
    if (insideZone(p, { x1: 8, x2: 15, z1: -21, z2: -15 })) this.addDiscovery('laundry', 'Laundry');
    if (insideZone(p, { x1: 0.5, x2: 3.5, z1: -8.6, z2: -6.6 })) this.addDiscovery('stall_rina', 'Warung Bu Rina');
    if (insideZone(p, { x1: 7.5, x2: 10.5, z1: -8.6, z2: -6.6 })) this.addDiscovery('stall_warung', 'Warung Sejahtera');
    if (this.clock.hour >= 18 && !this.quests.dayFlags.has('reached_evening')) this.quests.flag('reached_evening', true);
    if (this.clock.hour >= 22 && !this.nightOwlAnnounced) {
      this.nightOwlAnnounced = true;
      this.hud.toast('Night Owl — the town is quiet now.', 'info');
    }
  }

  private addDiscovery(id: string, label: string) {
    if (!this.discovered.includes(id)) {
      this.discovered.push(id);
      events.emit('world:discovered', { id, label });
    }
  }

  private handleInteract(payload: { action: string; payload?: unknown }) {
    const data = payload.payload as Record<string, unknown> | undefined;
    switch (payload.action) {
      case 'sleep':
        this.startSleep();
        break;
      case 'work':
        this.quests.startQuest('study');
        this.beginWork('study');
        break;
      case 'code':
        this.quests.startQuest('first_day');
        this.beginWork('code');
        break;
      case 'phone':
        this.quests.flag('phone_picked', true);
        this.panels.openPhone();
        break;
      case 'inspect':
        this.quests.flag('room_inspected', true);
        this.hud.toast(this.inspectionText(data?.kind));
        break;
      case 'fan':
        this.hud.toast('Kipas angin: ON', 'info');
        break;
      case 'shower':
        this.takeShower();
        break;
      case 'kitchen':
        this.quests.flag('kitchen_used', true);
        this.quests.startQuest('comfort');
        this.panels.openKitchen();
        break;
      case 'fridge': {
        const count = this.economy.inventory.reduce((sum, item) => sum + item.count, 0);
        this.hud.toast(count ? `Isi fridge: ${count} item tersedia.` : 'Fridge kosong. Beli telur atau nasi di minimarket.', count ? 'info' : 'warn');
        break;
      }
      case 'water':
        this.simulation.adjust('hunger', 1);
        this.hud.toast('Air minum. Segera balik ke halaman.', 'info');
        break;
      case 'kettle': {
        const sachet = this.economy.inventory.find((item) => item.id === 'coffee_sachet');
        if (!sachet) {
          this.hud.toast('Belum ada sachet kopi di dapur. Beli di minimarket.', 'warn');
          break;
        }
        this.economy.inventory = this.economy.inventory.filter((item) => item.id !== 'coffee_sachet');
        this.simulation.adjust('happiness', 6);
        this.simulation.adjust('focus', 10);
        this.hud.toast('Kopi memasak. Aromanya sampai ke kamar.', 'success');
        break;
      }
      case 'menu':
        this.panels.openMenu(String(data?.vendor ?? ''));
        break;
      case 'laundry':
        this.quests.startQuest('laundry');
        this.doLaundry();
        break;
      case 'enter':
        this.enterLocation(String(data?.location ?? ''));
        break;
      case 'discover':
        this.addDiscovery(String(data?.id ?? ''), String(data?.label ?? 'New place'));
        break;
      case 'talk': {
        const npc = this.npcs.instances.find((instance) => instance.id === data?.npcId) ?? this.npcs.npcAt(this.player.position, 2.8);
        if (npc) {
          this.quests.startQuest('neighborly');
          this.npcs.openDialogue(npc.id);
          this.panels.showDialogue();
        }
        break;
      }
      default:
        break;
    }
  }

  private inspectionText(kind: unknown) {
    switch (kind) {
      case 'wardrobe': return 'Koleksi baju, sepatah buku, dan satu kuliah yang belum ditulis.';
      case 'bookshelf': return 'Buku algoritma, novel, dan handbook pemrograman.';
      case 'window': return 'Jalan lurus ke kampus. Seperti biasa, ada orang yang mengepak sepeda.';
      default: return 'Perhatikan sekilas.';
    }
  }

  private takeShower() {
    this.simulation.adjust('hygiene', 28);
    this.clock.setTime(this.clock.minutes + 8);
    this.hud.toast('Mandi. +28 kebersihan.', 'success');
  }

  private doLaundry() {
    if (this.economy.wallet < 8000) {
      this.hud.toast('Laundry butuh Rp8.000. Belum cukup saldo.', 'warn');
      return;
    }
    this.economy.pay('Laundry service', 8000, 'bill', 'personal');
    this.quests.flag('laundry_done', true);
    this.hud.toast('Laundry diserahkan. Kembali dalam dua hari.', 'success');
  }

  private enterLocation(location: string) {
    switch (location) {
      case 'lab':
        this.player.moveTo(-14.2, -51.4);
        this.quests.flag('lab_entered', true);
        this.quests.startQuest('first_day');
        this.hud.toast('Laboratorium komputer. Bisa masuk tanpa kartu.', 'info');
        break;
      case 'library':
        this.player.moveTo(5.2, -38.0);
        this.hud.toast('Pustaka. Zona tenang.', 'info');
        break;
      case 'classroom':
        this.player.moveTo(-1.4, -51.5);
        this.quests.flag('class_attended', true);
        this.simulation.adjust('focus', 12);
        this.quests.addCounter('study_minutes', 20, 'all');
        this.hud.toast('Kamu mengikuti seminar capstone. +12 focus.', 'success');
        break;
      default:
        break;
    }
  }

  private startSleep() {
    if (this.player.sleeping) return;
    this.player.sleeping = true;
    this.player.sitting = false;
    this.player.moveTo(-12.25, -2.75);
    this.player.character.sleep(0);
    this.clock.setTime(7 * 60, this.clock.day + 1);
    this.simulation.setActivity('sleep');
    this.simulation.tick(8 * 60);
    this.simulation.setActivity('idle');
    this.simulation.adjust('energy', 18);
    this.simulation.adjust('focus', 12);
    this.player.sleeping = false;
    this.player.character.setState('idle');
    this.quests.flag('bed_used', true);
    this.hud.toast('Kamu tidur hingga 07:00. Tubuh terasa ringan.', 'success');
  }

  private beginWork(type: 'study' | 'code' | 'freelance' | 'class'): boolean {
    if (this.player.session || this.player.sleeping) return false;
    const configs: Record<typeof type, { minutes: number; reward: number; label: string }> = {
      study: { minutes: 30, reward: 0, label: 'Study session' },
      code: { minutes: 45, reward: 25000, label: 'Coding sprint' },
      freelance: { minutes: 60, reward: 45000, label: 'Freelance gig' },
      class: { minutes: 40, reward: 0, label: 'Attend class' },
    };
    const config = configs[type];
    if (type === 'code') this.player.moveTo(-14.2, -51.4);
    if (type === 'class') this.player.moveTo(-1.4, -51.5);
    this.player.session = { type, label: config.label, remaining: config.minutes, total: config.minutes, reward: config.reward };
    this.player.sitting = true;
    this.player.character.setState('sit');
    this.player.character.group.position.y = this.player.character.poseOffsetY;
    this.simulation.setActivity('study');
    this.quests.addCounter('study_minutes', 0);
    this.hud.toast(`${config.label} dimulai · ${config.minutes} menit`, 'info');
    return true;
  }

  private completeSession() {
    const session = this.player.session;
    if (!session) return;
    this.player.session = null;
    this.player.sitting = false;
    this.player.character.setState('idle');
    this.simulation.setActivity('idle');
    this.quests.addCounter('study_minutes', session.total, 'all');
    if (session.type === 'code') {
      this.quests.addCounter('code_sessions', 1);
      this.quests.flag('laptop_used', true);
    }
    if (session.type === 'class') this.quests.flag('class_attended', true);
    if (session.reward > 0) {
      this.economy.addIncome(session.label, session.reward);
      this.hud.toast(`${session.label} selesai · +Rp${session.reward.toLocaleString('id-ID')}`, 'success');
    } else {
      this.hud.toast(`${session.label} selesai`, 'success');
    }
    this.quests.flag('rest_minutes_done', true);
  }

  private cancelSession() {
    if (!this.player.session) return;
    this.player.session = null;
    this.player.sitting = false;
    this.player.character.setState('idle');
    this.simulation.setActivity('idle');
    this.hud.toast('Sesi dibatalkan', 'info');
  }

  private addMessage(from: string, text: string) {
    this.messages.unshift({
      id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      from,
      text,
      read: false,
      day: this.clock.day,
      time: Math.floor(this.clock.minutes),
    });
    this.messages = this.messages.slice(0, 24);
  }

  private syncNpcInteractables() {
    for (const npc of this.npcs.instances) {
      let spec = this.npcSpecs.get(npc.id);
      if (!spec) {
        const proxy = createProxy(0.55, npc.id);
        proxy.position.set(npc.position.x, 1.0, npc.position.z);
        spec = {
          id: npc.id,
          label: npc.name,
          prompt: 'E · Talk',
          position: npc.position.clone(),
          radius: 0.55,
          action: 'talk',
          payload: { npcId: npc.id },
          proxy,
        };
        this.interaction.register(spec);
        this.npcSpecs.set(npc.id, spec);
      }
      spec.position.set(npc.position.x, 0, npc.position.z);
      spec.proxy.position.set(npc.position.x, 1.0, npc.position.z);
    }
  }

  private isPaused() {
    return this.paused || this.panels.isOpen();
  }

  update(dt: number) {
    const playing = this.state === 'playing';
    const paused = this.isPaused();
    this.clock.paused = !playing || paused;
    this.engine.applyTimeOfDay(this.clock.hour);
    this.engine.updateLighting(dt);
    this.engine.updateCamera(dt);
    this.updateWeather();
    if (playing && !paused) {
      const delta = dt * MINUTES_PER_REAL_SECOND * this.clock.speed;
      this.clock.advance(dt);
      this.simulation.setActivity(this.player.session ? 'study' : this.player.isMoving ? 'active' : 'idle');
      this.simulation.tick(delta);
      if (this.player.session) {
        this.player.session.remaining -= delta;
        if (this.player.session.remaining <= 0) this.completeSession();
      } else if (!this.player.isMoving) {
        this.quests.addCounter('rest_minutes', Math.min(delta, 10), 'day');
      }
      this.player.update(dt);
      this.npcs.update(dt);
      this.checkZones();
      this.minutesSinceSave += delta;
      if (this.minutesSinceSave >= 30) {
        this.minutesSinceSave = 0;
        this.saveGame(0);
      }
    } else {
      this.player.character.update(dt, 0, false);
      this.npcs.update(dt);
    }
    this.syncNpcInteractables();
    this.interaction.update(dt);
    this.weather.update(dt);
    if (dt - this.lastHudUpdate > 0.1) {
      this.lastHudUpdate = dt;
      this.hud.update(this.clock, this.simulation, this.quests, this.economy, this.npcs, this.player);
    }
  }

  /* -------------------------------------------------------------- actions */

  consumeAction(action: string) {
    switch (action) {
      case 'interact':
        this.interaction.interact();
        break;
      case 'cancel':
        this.cancelSession();
        break;
      case 'inventory':
        if (this.state === 'playing') this.panels.openInventory();
        break;
      case 'map':
        if (this.state === 'playing') this.panels.openMap();
        break;
      case 'phone':
        if (this.state === 'playing') this.panels.openPhone();
        break;
      case 'controller':
        if (this.state === 'playing') this.panels.openController();
        break;
      case 'pause':
        this.togglePause();
        break;
      default:
        break;
    }
  }

  private togglePause() {
    if (this.state !== 'playing') return;
    this.paused = !this.paused;
    if (this.paused) this.panels.openPause();
    else this.panels.close();
  }

  /* --------------------------------------------------------------- save */

  private buildPlayerState(): PlayerState {
    const state = defaultPlayerState();
    state.position = { x: this.player.position.x, z: this.player.position.z, facing: this.player.facing };
    state.stats = { ...this.simulation.stats };
    state.wallet = this.economy.wallet;
    state.inventory = this.economy.inventory.map((item) => ({ ...item }));
    state.transactions = this.economy.transactions.map((entry) => ({ ...entry }));
    const snapshot = this.quests.snapshot();
    state.quests = snapshot.states;
    state.activeQuestIds = snapshot.activeQuestIds;
    state.completedQuests = snapshot.completedQuestIds;
    for (const flag of Object.keys(snapshot.flags)) state.flags[flag] = true;
    state.counters = { ...this.quests.counters };
    state.dayCounters = { ...this.quests.dayCounters };
    state.relationships = Object.fromEntries(Object.entries(this.npcs.relationships).map(([id, value]) => [id, { npcId: id, score: value, talked: 0 }]));
    state.discovered = [...this.discovered];
    state.messages = this.messages.map((message) => ({ ...message }));
    state.xp = this.quests.states.reduce((sum, quest) => sum + (quest.completed ? quest.rewardXp : 0), 0);
    state.level = 1 + Math.floor(state.xp / 150);
    state.settings = { preset: this.settings.preset, sfx: this.settings.sfx, controllerPanelSeen: true };
    return state;
  }

  saveGame(slot = 0) {
    const data = {
      version: 1 as const,
      timestamp: Date.now(),
      world: { minutes: this.clock.minutes, day: this.clock.day },
      player: this.buildPlayerState(),
    };
    const ok = this.save.save(slot, data);
    if (ok) events.emit('save:written', { slot });
    return ok;
  }

  loadGame(slot: number) {
    const data = this.save.load(slot);
    if (!data) return false;
    this.clock.setTime(data.world.minutes, data.world.day);
    this.clock.speed = 1;
    this.simulation.stats = { ...data.player.stats };
    this.economy.wallet = data.player.wallet;
    this.economy.inventory = data.player.inventory.map((item) => ({ ...item }));
    this.economy.transactions = data.player.transactions.map((entry) => ({ ...entry }));
    this.quests.restore({
      states: data.player.quests,
      activeQuestIds: data.player.activeQuestIds,
      completedQuestIds: data.player.completedQuests,
      flags: data.player.flags,
      counters: data.player.counters,
      dayCounters: data.player.dayCounters,
    });
    this.npcs.relationships = Object.fromEntries(Object.entries(data.player.relationships).map(([id, value]) => [id, value.score]));
    this.player.moveTo(data.player.position.x, data.player.position.z);
    this.player.facing = data.player.position.facing;
    this.player.character.group.rotation.y = this.player.facing;
    this.player.sleeping = false;
    this.player.sitting = false;
    this.player.character.setState('idle');
    this.player.session = null;
    this.discovered = [...data.player.discovered];
    this.messages = data.player.messages.map((message) => ({ ...message }));
    for (const flag of Object.keys(data.player.flags)) this.flags[flag] = true;
    this.settings.preset = data.player.settings?.preset ?? this.settings.preset;
    this.settings.sfx = data.player.settings?.sfx ?? this.settings.sfx;
    this.engine.setPreset(this.settings.preset);
    this.state = 'playing';
    this.paused = false;
    this.panels.close();
    this.playerStartedInsideBedroom = insideZone(this.player.position, ZONES.bedroom, 0.1);
    this.minutesSinceSave = 0;
    this.hud.toast(`Save loaded · Day ${data.world.day}`, 'success');
    return true;
  }

  startNewGame() {
    this.clock.setTime(7 * 60, 1);
    this.clock.speed = 1;
    this.simulation = new Simulation();
    this.quests = new QuestSystem();
    this.quests.startQuest('welcome');
    this.economy.wallet = 250000;
    this.economy.inventory = [];
    this.economy.transactions = [];
    this.npcs = new NPCSystem(this.clock, this.player, this.quests);
    for (const npc of this.npcs.instances) this.npcGroup.add(npc.group);
    this.relationships = {};
    this.messages = INITIAL_MESSAGES.map((message) => ({ ...message }));
    this.flags = {};
    this.discovered = ['kost'];
    this.player.moveTo(LAYOUT.playerStart.x, LAYOUT.playerStart.z);
    this.player.facing = Math.PI / 2;
    this.player.character.group.rotation.y = this.player.facing;
    this.player.sleeping = false;
    this.player.sitting = false;
    this.player.session = null;
    this.player.character.setState('idle');
    this.playerStartedInsideBedroom = true;
    this.minutesSinceSave = 0;
    this.nightOwlAnnounced = false;
    this.state = 'playing';
    this.paused = false;
    this.panels.close();
    this.hud.setController(this.controller?.status === 'connected' ? 'connected' : 'connecting');
    this.hud.toast('Selamat datang di Kost Seri Kenanga.', 'success');
  }

  setPreset(preset: 'low' | 'medium' | 'high') {
    this.settings.preset = preset;
    this.engine.setPreset(preset);
    this.persistSettings();
  }

  toggleSfx() {
    this.settings.sfx = !this.settings.sfx;
    this.persistSettings();
    this.hud.toast(this.settings.sfx ? 'Sound on' : 'Sound muted', 'info');
  }

  private loadSettings(): { preset: 'low' | 'medium' | 'high'; sfx: boolean } {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && ['low', 'medium', 'high'].includes(parsed.preset)) {
          return { preset: parsed.preset, sfx: parsed.sfx !== false };
        }
      }
    } catch {
      // Ignore malformed settings.
    }
    return { preset: 'high', sfx: true };
  }

  private persistSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Storage may be unavailable in private mode.
    }
  }

  openPhone() {
    if (this.state === 'playing') this.panels.openPhone();
  }

  closeOverlays() {
    this.paused = false;
    this.panels.close();
  }

  openInventory() {
    if (this.state === 'playing') this.panels.openInventory();
  }

  openQuests() {
    if (this.state === 'playing') this.panels.openQuests();
  }

  openMap() {
    if (this.state === 'playing') this.panels.openMap();
  }

  openCharacter() {
    if (this.state === 'playing') this.panels.openCharacter();
  }

  openSettings() {
    if (this.state === 'playing') this.panels.openSettings();
  }

  openController() {
    if (this.state === 'playing') this.panels.openController();
  }

  startWork(type: 'study' | 'code' | 'freelance' | 'class') {
    if (this.state !== 'playing') return false;
    return this.beginWork(type);
  }

  endSession() {
    this.cancelSession();
  }

  useItem(entryId: string) {
    const entry = this.economy.inventory.find((item) => item.id === entryId);
    if (!entry) return false;
    if (entry.category === 'personal') {
      if (entryId === 'toothpaste' || entryId === 'soap') {
        this.economy.inventory = this.economy.inventory.filter((item) => item.id !== entryId);
        this.simulation.adjust('hygiene', 18);
        this.hud.toast('Barang persisa dipakai. +18 kebersihan.', 'success');
        return true;
      }
    }
    if (this.economy.consume(entryId)) {
      this.hud.toast(`${entry.name} dimakan`, 'success');
      return true;
    }
    return false;
  }

  buyFood(itemId: string, vendorId?: string) {
    return this.economy.buy(itemId, vendorId);
  }

  payLaundry() {
    if (this.economy.wallet < 8000) return false;
    this.doLaundry();
    return true;
  }

  showDialogue(npcId: string) {
    const npc = this.npcs.instances.find((instance) => instance.id === npcId);
    if (!npc) return;
    this.npcs.openDialogue(npc.id);
    this.panels.showDialogue();
  }

  closeDialogue() {
    this.npcs.closeDialogue();
    this.panels.closeDialoguePanel();
  }

  dialogue() {
    const line = this.npcs.dialogue;
    if (!line) return null;
    const npc = this.npcs.instances.find((instance) => instance.id === line.npcId);
    return {
      npcName: line.npcName,
      role: line.role,
      text: line.text,
      topics: line.topics,
      relationship: npc?.relationship ?? 0,
    };
  }

  dialogueTopic(id: string) {
    this.npcs.topic(id);
    this.panels.showDialogue();
  }

  discover(id: string, label: string) {
    this.addDiscovery(id, label);
  }

  pushMessage(from: string, text: string) {
    this.addMessage(from, text);
  }

  notify(message: string, tone: 'info' | 'success' | 'warn' = 'info') {
    this.hud.toast(message, tone);
  }

  notifyQuest(name: string) {
    this.hud.toast(name, 'info');
  }
}

function hash01(seed: number) {
  let x = Math.imul(seed ^ (seed >>> 16), 2246822507);
  x = Math.imul(x ^ (x >>> 13), 3266489909);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function createProxy(radius: number, id: string) {
  const material = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), material);
  mesh.userData.interactableId = id;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

export { PLAYER_HEIGHT };
