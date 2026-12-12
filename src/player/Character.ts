import * as THREE from 'three';
import { addBoxY, addCylinder, addSphere } from '../world/WorldKit';

export type CharacterState = 'idle' | 'walk' | 'run' | 'sit' | 'sleep' | 'talk';

export interface CharacterPalette {
  skin: number;
  hair: number;
  shirt: number;
  pants: number;
  shoes: number;
  backpack: number;
}

const DEFAULT_PALETTE: CharacterPalette = {
  skin: 0xb98a63,
  hair: 0x2b2119,
  shirt: 0x6f8f71,
  pants: 0x3d4652,
  shoes: 0x2c2c31,
  backpack: 0xb9825a,
};

interface RigRefs {
  body: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  shoulderL: THREE.Group;
  shoulderR: THREE.Group;
  thighL: THREE.Group;
  thighR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  blanket: THREE.Mesh;
  sleeping: boolean;
}

/**
 * A small, hand-rigged character built from capsules and boxes. It is animated
 * procedurally (limb swing, breathing, sitting, lying) rather than skinned, so
 * it stays lightweight and shares the same silhouette for NPCs.
 */
export class Character {
  readonly group = new THREE.Group();
  private readonly refs: RigRefs;
  private readonly palette: CharacterPalette;
  private phase = 0;
  private time = 0;
  private currentState: CharacterState = 'idle';
  private sitting = false;
  private lying = false;
  private lean = 0;

  constructor(palette: Partial<CharacterPalette> = {}, readonly name = 'character') {
    this.palette = { ...DEFAULT_PALETTE, ...palette };
    this.group.name = `character:${name}`;
    const p = this.palette;
    const skin = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.55 });
    const hair = new THREE.MeshStandardMaterial({ color: p.hair, roughness: 0.95 });
    const shirt = new THREE.MeshStandardMaterial({ color: p.shirt, roughness: 0.86 });
    const pants = new THREE.MeshStandardMaterial({ color: p.pants, roughness: 0.9 });
    const shoes = new THREE.MeshStandardMaterial({ color: p.shoes, roughness: 0.85 });
    const packMat = new THREE.MeshStandardMaterial({ color: p.backpack, roughness: 0.9 });
    const strap = new THREE.MeshStandardMaterial({ color: 0xb9b6ad, roughness: 0.45 });

    const body = new THREE.Group();
    this.group.add(body);

    const hips = new THREE.Group();
    hips.position.y = 0.9;
    body.add(hips);

    const torso = new THREE.Group();
    torso.position.y = 0.45;
    hips.add(torso);

    // Torso + backpack
    addBoxY(torso, 0.38, 0.5, 0.23, shirt, 0, 0.25, 0);
    addBoxY(torso, 0.3, 0.16, 0.2, shirt, 0, 0.5, -0.02);
    const pack = addBoxY(torso, 0.3, 0.4, 0.22, packMat, 0, 0.36, -0.18);
    pack.rotation.x = 0.06;
    addBoxY(torso, 0.05, 0.36, 0.05, strap, 0, 0.36, -0.3);
    addBoxY(torso, 0.05, 0.36, 0.05, strap, 0, 0.36, -0.1);

    // Neck and head
    const neck = addCylinder(torso, 0.045, 0.055, 0.1, 8, skin, 0, 0.46, 0);
    neck.rotation.x = 0.04;
    const head = new THREE.Group();
    head.position.y = 0.56;
    torso.add(head);
    const skull = addSphere(head, 0.135, 18, skin, 0, 0.03, 0);
    skull.scale.set(0.95, 1.05, 0.92);
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.143, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
    hairCap.position.set(0, 0.035, -0.012);
    head.add(hairCap);
    addBoxY(head, 0.012, 0.035, 0.09, hair, 0, 0.0, 0.1);
    const eyeL = addSphere(head, 0.012, 8, new THREE.MeshStandardMaterial({ color: 0x2a211b }), -0.048, 0.02, 0.115);
    const eyeR = addSphere(head, 0.012, 8, new THREE.MeshStandardMaterial({ color: 0x2a211b }), 0.048, 0.02, 0.115);
    eyeL.scale.set(1, 1.4, 0.8);
    eyeR.scale.set(1, 1.4, 0.8);
    const mouth = addBoxY(head, 0.045, 0.008, 0.012, new THREE.MeshStandardMaterial({ color: 0x6b4a3a }), 0, -0.05, 0.118);

    // Arms
    const shoulderL = new THREE.Group();
    shoulderL.position.set(-0.18, 0.38, 0);
    torso.add(shoulderL);
    const upperArmL = addCylinder(shoulderL, 0.055, 0.045, 0.3, 10, shirt, 0, -0.15, 0);
    upperArmL.rotation.x = Math.PI / 2;
    const armL = new THREE.Group();
    armL.position.y = -0.3;
    shoulderL.add(armL);
    addCylinder(armL, 0.045, 0.038, 0.27, 10, shirt, 0, -0.135, 0);
    addSphere(armL, 0.042, 10, skin, 0, -0.3, 0);

    const shoulderR = new THREE.Group();
    shoulderR.position.set(0.18, 0.38, 0);
    torso.add(shoulderR);
    const upperArmR = addCylinder(shoulderR, 0.055, 0.045, 0.3, 10, shirt, 0, -0.15, 0);
    upperArmR.rotation.x = Math.PI / 2;
    const armR = new THREE.Group();
    armR.position.y = -0.3;
    shoulderR.add(armR);
    addCylinder(armR, 0.045, 0.038, 0.27, 10, shirt, 0, -0.135, 0);
    addSphere(armR, 0.042, 10, skin, 0, -0.3, 0);

    // Legs
    const thighL = new THREE.Group();
    thighL.position.set(0.085, 0, 0.05);
    hips.add(thighL);
    addCylinder(thighL, 0.085, 0.065, 0.4, 10, pants, 0, -0.2, 0);
    const shinL = new THREE.Group();
    shinL.position.y = -0.4;
    thighL.add(shinL);
    addCylinder(shinL, 0.06, 0.045, 0.38, 10, pants, 0, -0.19, 0);
    addBoxY(shinL, 0.09, 0.035, 0.22, shoes, 0, -0.4, 0.06);

    const thighR = new THREE.Group();
    thighR.position.set(-0.085, 0, 0.05);
    hips.add(thighR);
    addCylinder(thighR, 0.085, 0.065, 0.4, 10, pants, 0, -0.2, 0);
    const shinR = new THREE.Group();
    shinR.position.y = -0.4;
    thighR.add(shinR);
    addCylinder(shinR, 0.06, 0.045, 0.38, 10, pants, 0, -0.19, 0);
    addBoxY(shinR, 0.09, 0.035, 0.22, shoes, 0, -0.4, 0.06);

    // Blanket (visible while sleeping)
    const blanket = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.5, 1.7),
      new THREE.MeshStandardMaterial({ color: 0xc9bda9, roughness: 0.95 }),
    );
    blanket.position.set(0, 0.52, 0.05);
    blanket.visible = false;
    torso.add(blanket);

    this.refs = {
      body,
      hips,
      torso,
      head,
      shoulderL,
      shoulderR,
      thighL,
      thighR,
      shinL,
      shinR,
      armL,
      armR,
      blanket,
      sleeping: false,
    };
    this.applyPose(0);
  }

  setState(state: CharacterState, speed = 0) {
    this.currentState = state;
    this.sitting = state === 'sit';
    this.lying = state === 'sleep';
    this.refs.blanket.visible = this.lying;
    this.refs.sleeping = this.lying;
  }

  update(dt: number, speed = 0, moving = false) {
    this.time += dt;
    const walking = this.currentState === 'walk' || this.currentState === 'run';
    if (walking && moving) this.phase += dt * (this.currentState === 'run' ? 11 : 8.5);
    else this.phase += dt * 1.6;
    const amplitude = this.currentState === 'run' ? 0.62 : this.currentState === 'walk' ? 0.42 : 0;
    const speedFactor = this.currentState === 'run' ? 1.15 : 1;
    this.applyPose(amplitude * speedFactor);
  }

  /** Snap to a seated pose (used by desks, beds and the lab). */
  sit(ry = 0) {
    this.group.rotation.y = ry;
    this.setState('sit');
    this.refs.hips.position.y = 0;
    this.group.position.y = 0.45;
  }

  /** Lie down along the bed, head toward the given direction. */
  sleep(heading = 0) {
    this.group.rotation.set(0, heading, -1.5);
    this.setState('sleep');
    this.refs.hips.position.y = 0;
    this.group.position.y = 0.38;
  }

  get poseOffsetY() {
    if (this.lying) return 0.38;
    if (this.sitting) return 0.45;
    return 0;
  }

  get isSleeping() {
    return this.lying;
  }

  get isSitting() {
    return this.sitting;
  }

  private applyPose(amplitude: number) {
    const t = this.time;
    const walking = amplitude > 0;
    const swing = Math.sin(this.phase) * amplitude;
    const swing2 = Math.sin(this.phase + Math.PI) * amplitude;

    if (this.lying) {
      this.refs.thighL.rotation.x = 0;
      this.refs.thighR.rotation.x = 0;
      this.refs.shinL.rotation.x = 0;
      this.refs.shinR.rotation.x = 0;
      this.refs.shoulderL.rotation.x = 0.15;
      this.refs.shoulderR.rotation.x = 0.15;
      this.refs.armL.rotation.x = 0.1;
      this.refs.armR.rotation.x = 0.1;
      this.refs.head.rotation.x = 0;
      return;
    }
    if (this.sitting) {
      this.refs.thighL.rotation.x = -Math.PI / 2 + 0.04;
      this.refs.thighR.rotation.x = -Math.PI / 2 + 0.04;
      this.refs.shinL.rotation.x = Math.PI / 2 - 0.06;
      this.refs.shinR.rotation.x = Math.PI / 2 - 0.06;
      this.refs.shoulderL.rotation.x = 0.12;
      this.refs.shoulderR.rotation.x = 0.12;
      this.refs.armL.rotation.x = 0.16;
      this.refs.armR.rotation.x = 0.16;
      this.refs.head.rotation.x = Math.sin(t * 1.4) * 0.02;
      this.refs.torso.rotation.x = 0;
      this.refs.hips.position.y = 0;
      return;
    }

    this.refs.hips.position.y = 0.9 + (walking ? Math.abs(Math.sin(this.phase)) * 0.018 : Math.sin(t * 2.2) * 0.006);
    this.refs.thighL.rotation.x = swing;
    this.refs.thighR.rotation.x = swing2;
    const kneeL = walking ? Math.max(0, Math.sin(this.phase + 1.1)) * 0.55 : 0;
    const kneeR = walking ? Math.max(0, Math.sin(this.phase + Math.PI + 1.1)) * 0.55 : 0;
    this.refs.shinL.rotation.x = kneeL;
    this.refs.shinR.rotation.x = kneeR;
    this.refs.shoulderL.rotation.x = -swing * 0.8;
    this.refs.shoulderR.rotation.x = -swing2 * 0.8;
    this.refs.armL.rotation.x = -swing * 0.7 + (this.currentState === 'talk' ? Math.sin(t * 6) * 0.12 : 0);
    this.refs.armR.rotation.x = -swing2 * 0.7 + (this.currentState === 'talk' ? Math.sin(t * 6 + 1) * 0.12 : 0);
    this.refs.head.rotation.x = walking ? Math.sin(this.phase * 2) * 0.03 : Math.sin(t * 1.2) * 0.02;
    this.refs.head.rotation.z = Math.sin(t * 0.8) * 0.01;
    this.refs.torso.rotation.x = this.currentState === 'run' ? -0.13 : walking ? -0.04 : 0;
    this.refs.body.rotation.z = walking ? Math.sin(this.phase * 2) * 0.012 : Math.sin(t * 1.1) * 0.004;
    this.refs.armL.rotation.z = Math.sin(t * 1.3) * 0.02;
    this.refs.armR.rotation.z = Math.sin(t * 1.3 + 0.6) * 0.02;
  }
}
