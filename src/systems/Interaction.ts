import * as THREE from 'three';
import type { Engine } from '../core/Engine';
import type { InputManager } from '../core/Input';
import { events } from '../core/Events';

export interface InteractableSpec {
  id: string;
  label: string;
  prompt: string;
  position: THREE.Vector3;
  radius: number;
  action: string;
  payload?: unknown;
  proxy: THREE.Mesh;
  highlightColor?: number;
}

export function createProxy(radius: number, id: string): THREE.Mesh {
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), material);
  mesh.userData.interactableId = id;
  mesh.name = `proxy:${id}`;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

/**
 * Central interaction router. The mouse/hover state is resolved here; pressing
 * E (or the controller's A button) emits an `interact` event that GameCore
 * turns into the concrete action (sleep, buy, talk, work...).
 */
export class InteractionSystem {
  private readonly specs = new Map<string, InteractableSpec>();
  private readonly proxies: THREE.Mesh[] = [];
  hovered: InteractableSpec | null = null;
  private readonly ring: THREE.Mesh;
  private readonly promptEl: HTMLElement;
  private readonly tagEl: HTMLElement;
  private pointer = { x: 0, y: 0 };
  private pulse = 0;

  constructor(
    private readonly engine: Engine,
    private readonly input: InputManager,
    private readonly player: { position: THREE.Vector3; facing: number },
    domRoot: HTMLElement,
  ) {
    const prompt = document.createElement('div');
    prompt.className = 'interaction-prompt hidden';
    prompt.innerHTML = '<span class="interaction-key">E</span><span class="interaction-label"></span>';
    domRoot.appendChild(prompt);
    this.promptEl = prompt;

    const tag = document.createElement('div');
    tag.className = 'interaction-tag hidden';
    tag.innerHTML = '<span class="tag-dot"></span><span class="tag-label"></span>';
    domRoot.appendChild(tag);
    this.tagEl = tag;

    const ringGeo = new THREE.TorusGeometry(1, 0.018, 8, 48);
    this.ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.ring.renderOrder = 5;
    engine.scene.add(this.ring);
  }

  register(spec: InteractableSpec) {
    this.specs.set(spec.id, spec);
    this.proxies.push(spec.proxy);
    this.engine.scene.add(spec.proxy);
  }

  unregister(id: string) {
    const spec = this.specs.get(id);
    if (!spec) return;
    this.specs.delete(id);
    this.proxies.splice(this.proxies.indexOf(spec.proxy), 1);
    this.engine.scene.remove(spec.proxy);
    if (this.hovered?.id === id) this.hovered = null;
  }

  clear() {
    for (const spec of this.specs.values()) this.engine.scene.remove(spec.proxy);
    this.proxies.length = 0;
    this.specs.clear();
    this.hovered = null;
  }

  update(dt: number) {
    const rect = this.engine.renderer.domElement.getBoundingClientRect();
    this.pointer.x = this.input.mouse.x;
    this.pointer.y = this.input.mouse.y;

    let hit: THREE.Intersection | null = null;
    const ray = this.engine.getRay(this.pointer.x, this.pointer.y, rect);
    if (this.proxies.length) {
      const intersections = ray.intersectObjects(this.proxies, false);
      if (intersections.length) hit = intersections[0];
    }

    let next: InteractableSpec | null = null;
    if (hit && hit.object.userData.interactableId) {
      next = this.specs.get(hit.object.userData.interactableId) ?? null;
    }
    if (!next) next = this.nearestInCone();
    this.hovered = next;

    if (this.hovered) {
      const spec = this.hovered;
      this.ring.visible = true;
      this.ring.position.set(spec.position.x, 0.03, spec.position.z);
      const pulse = 0.65 + Math.sin(this.pulse * 4) * 0.18;
      this.ring.scale.setScalar(Math.max(0.35, spec.radius * 1.6));
      (this.ring.material as THREE.MeshBasicMaterial).opacity = pulse;
      this.promptEl.classList.remove('hidden');
      this.promptEl.querySelector('.interaction-label')!.textContent = spec.prompt;
      this.tagEl.classList.remove('hidden');
      this.tagEl.querySelector('.tag-label')!.textContent = spec.label;
      this.positionTag(spec);
    } else {
      this.ring.visible = false;
      this.promptEl.classList.add('hidden');
      this.tagEl.classList.add('hidden');
    }
    this.pulse += dt;
  }

  private nearestInCone() {
    const p = this.player;
    let best: InteractableSpec | null = null;
    let bestDist = Infinity;
    for (const spec of this.specs.values()) {
      const dx = spec.position.x - p.position.x;
      const dz = spec.position.z - p.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 4.6 || dist < 0.4) continue;
      const dot = (dx * Math.cos(p.facing) + dz * Math.sin(p.facing)) / dist;
      if (dot < 0.25) continue;
      if (dist < bestDist) {
        bestDist = dist;
        best = spec;
      }
    }
    return best;
  }

  private positionTag(spec: InteractableSpec) {
    const camera = this.engine.camera;
    const v = spec.position.clone().add(new THREE.Vector3(0, 1.35, 0));
    v.project(camera);
    const rect = this.engine.renderer.domElement.getBoundingClientRect();
    const x = (v.x * 0.5 + 0.5) * rect.width;
    const y = (-v.y * 0.5 + 0.5) * rect.height;
    const visible = v.z > -1 && v.z < 1 && x > 40 && x < rect.width - 40 && y > 60 && y < rect.height - 80;
    this.tagEl.style.transform = `translate(-50%, -140%) translate(${x}px, ${y}px)`;
    if (!visible) this.tagEl.classList.add('hidden');
    else this.tagEl.classList.remove('hidden');
  }

  interact() {
    if (!this.hovered) return;
    events.emit('interact', {
      id: this.hovered.id,
      action: this.hovered.action,
      payload: this.hovered.payload,
      label: this.hovered.label,
    });
  }

  setHover(spec: InteractableSpec | null) {
    this.hovered = spec;
  }
}
