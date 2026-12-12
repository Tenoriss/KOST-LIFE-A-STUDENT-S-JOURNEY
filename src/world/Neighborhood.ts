import * as THREE from 'three';
import type { MaterialFactory } from './Materials';
import { CollisionWorld } from './Collision';
import { LAYOUT } from './Layout';
import {
  addBox,
  addBoxY,
  addCylinder,
  addInstanced,
  addPlane,
  addSphere,
  contactShadow,
  labelTexture,
  signPlane,
  roof,
} from './WorldKit';
import { createProxy, type InteractableSpec } from '../systems/Interaction';
import { buildStool } from './Interior';

export interface NeighborhoodResult {
  group: THREE.Group;
  interactables: InteractableSpec[];
}

const STREET = LAYOUT.street;

function makeTreeCanopyGeometry(radius: number, squash: number) {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  geo.scale(1.08, squash, 1.08);
  return geo;
}

function addTree(
  parent: THREE.Object3D,
  m: MaterialFactory,
  x: number,
  z: number,
  scale: number,
  variant: number,
  trunkMesh: THREE.InstancedMesh | null,
  canopyMesh: THREE.InstancedMesh | null,
  trunkIndex: number,
) {
  const matrix = new THREE.Matrix4();
  matrix.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(scale, scale, scale));
  if (trunkMesh) trunkMesh.setMatrixAt(trunkIndex, matrix);
  if (canopyMesh) canopyMesh.setMatrixAt(trunkIndex, matrix);
}


export function plantTrees(
  parent: THREE.Object3D,
  m: MaterialFactory,
  spots: Array<[number, number, number, number]>,
  collision: CollisionWorld,
) {
  const transforms = spots.map(([x, z, scale, variant]) => ({
    position: new THREE.Vector3(x, 0, z),
    rotationY: (x * 13 + variant * 2) % 7,
    scale: new THREE.Vector3(scale, scale, scale),
  }));
  const trunkGeo = new THREE.CylinderGeometry(0.09, 0.16, 2.2, 8);
  trunkGeo.translate(0, 1.1, 0);
  const trunkMesh = addInstanced(parent, trunkGeo, m.woodMaterial(0x7a5a3d, 0.8), transforms);
  const canopyA = addInstanced(parent, makeTreeCanopyGeometry(0.95, 0.72), m.foliageMaterial(0x4f6d48), transforms.map((t) => ({ ...t, position: t.position.clone().add(new THREE.Vector3(0, 2.15, 0)) })));
  const canopyB = addInstanced(parent, makeTreeCanopyGeometry(0.62, 0.6), m.foliageMaterial(0x5c7d52), transforms.map((t) => ({ ...t, position: t.position.clone().add(new THREE.Vector3(0, 2.65, 0)) })));
  canopyA.material.flatShading = true;
  canopyB.material.flatShading = true;
  canopyA.castShadow = false;
  canopyB.castShadow = false;
  for (let i = 0; i < transforms.length; i++) {
    const shade = 0.86 + ((i * 37) % 11) / 11 * 0.28;
    canopyA.setColorAt(i, new THREE.Color(shade, shade * 1.06, shade * 0.9));
    canopyB.setColorAt(i, new THREE.Color(shade * 1.05, shade * 1.12, shade * 0.92));
    canopyA.instanceColor.needsUpdate = true;
    canopyB.instanceColor.needsUpdate = true;
  }
  for (const [x, z, scale] of spots) collision.addCircle(x, z, 0.34 * scale, 'tree');
}

export function buildNeighborhood(m: MaterialFactory, collision: CollisionWorld): NeighborhoodResult {
  const group = new THREE.Group();
  group.name = 'neighborhood';
  const specs: InteractableSpec[] = [];
  const concreteGround = new THREE.MeshStandardMaterial({ map: m.concrete, roughness: 0.95, bumpMap: m.concrete, bumpScale: 0.03 });
  concreteGround.map.repeat.set(9, 9);
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x4a4a4c, roughness: 0.96, bumpMap: m.concrete, bumpScale: 0.02 });
  const curbMat = m.concreteMaterial(0xb7b0a5, 0.95);

  // ------------------------------------------------------------ sidewalks
  addBox(group, 34, 0.12, 3.4, concreteGround, 0, -0.06, -6.9, { castShadow: false });
  addBox(group, 34, 0.12, 3.4, concreteGround, 0, -0.06, -14.1, { castShadow: false });
  // Expansion joints
  for (let x = -16; x <= 16; x += 3) {
    addBox(group, 0.03, 0.12, 3.4, m.paintedMaterial(0x8f887d, 0.95), x, -0.06, -6.9, { castShadow: false });
    addBox(group, 0.03, 0.12, 3.4, m.paintedMaterial(0x8f887d, 0.95), x, -0.06, -14.1, { castShadow: false });
  }
  // Curbs and gutter
  addBox(group, 34, 0.18, 0.22, curbMat, 0, 0.09, -8.5, {});
  addBox(group, 34, 0.18, 0.22, curbMat, 0, 0.09, -12.5, {});
  addBox(group, 34, 0.12, 3.8, asphalt, 0, -0.06, -10.5, { castShadow: false });
  // Lane markings
  for (let x = -16; x < 16; x += 2.4) {
    addBox(group, 1.4, 0.02, 0.1, m.paintedMaterial(0xd8d2c2, 0.95), x, 0.015, -10.5, { castShadow: false });
  }
  // Crosswalk near the campus gate
  for (let i = 0; i < 6; i++) {
    addBox(group, 0.55, 0.02, 3.6, m.paintedMaterial(0xe4dfd2, 0.9), -3.4 + i * 0.7, 0.015, -10.5);
  }

  // ------------------------------------------------------------ opposite houses
  const houseDefs = [
    { x: -13.2, z: -15.9, w: 8.4, d: 6.6, h: 2.7, color: 0xd9cbb2 },
    { x: -3.2, z: -15.9, w: 7.6, d: 6.6, h: 3.1, color: 0xcfc0a8 },
    { x: 4.8, z: -15.9, w: 8.8, d: 6.6, h: 2.9, color: 0xdfd2bb },
  ];
  for (const h of houseDefs) {
    const g = new THREE.Group();
    g.position.set(h.x, 0, h.z);
    group.add(g);
    const wall = m.paintedMaterial(h.color, 0.92);
    addBox(g, h.w, h.h, h.d, wall, 0, h.h / 2, 0);
    roof(g, -h.w / 2, -h.d / 2, h.w / 2, h.d / 2, h.h, m.paintedMaterial(0x9a9284, 0.9), { parapet: true, parapetHeight: 0.3 });
    // Windows on the street facade
    for (let i = 0; i < 3; i++) {
      const wx = -h.w / 2 + 1.2 + i * 2.3;
      const frame = addBox(g, 0.08, 0.9, 0.1, m.woodMaterial(0x7a5a3d, 0.8), wx, 1.45, -h.d / 2 + 0.02);
      const pane = addBox(g, 0.8, 0.8, 0.02, m.windowMaterial, wx + 0.4, 1.45, -h.d / 2 + 0.06);
      pane.renderOrder = 2;
      addBox(g, 0.9, 0.04, 0.12, m.woodMaterial(0x7a5a3d, 0.8), wx + 0.4, 0.95, -h.d / 2 + 0.02);
      addBox(g, 0.9, 0.04, 0.12, m.woodMaterial(0x7a5a3d, 0.8), wx + 0.4, 1.95, -h.d / 2 + 0.02);
    }
    // Door
    addBox(g, 0.9, 1.9, 0.12, m.woodMaterial(0x6f5136, 0.85), h.w / 2 - 1.1, 0.95, -h.d / 2 + 0.02);
    addBox(g, 0.06, 1.95, 0.14, m.paintedMaterial(0x8d7a5f, 0.9), h.w / 2 - 1.1, 0.975, -h.d / 2 + 0.08);
    // Small front yard wall
    addBox(g, h.w - 0.4, 0.7, 0.1, m.concreteMaterial(0xb9b2a6, 0.95), 0, 0.35, -h.d / 2 - 0.35);
    for (let i = 0; i < 4; i++) {
      const px = -h.w / 2 + 0.8 + i * 2.2;
      addCylinder(g, 0.08, 0.08, 0.7, 8, m.metalMaterial(0x9a9a9c, 0.5), px, 0.35, -h.d / 2 - 0.35);
    }
  }

  // ------------------------------------------------------------ minimarket
  const mini = new THREE.Group();
  mini.position.set(-11.6, 0, -18.6);
  group.add(mini);
  addBox(mini, 6.4, 2.9, 5.4, m.paintedMaterial(0xc9b79b, 0.92), 0, 1.45, 0);
  roof(mini, -3.2, -2.7, 3.2, 2.7, 2.9, m.paintedMaterial(0x8f887d, 0.9), { parapet: true, parapetHeight: 0.28 });
  // Storefront glass
  const glass = m.glassMaterial();
  addBox(mini, 5.4, 1.9, 0.06, glass, 0, 0.95, -2.72);
  addBox(mini, 0.08, 1.9, 5.4, m.woodMaterial(0x7a5a3d, 0.8), -2.66, 0.95, -2.72);
  addBox(mini, 0.08, 1.9, 5.4, m.woodMaterial(0x7a5a3d, 0.8), 2.66, 0.95, -2.72);
  // Interior shelves and products
  for (let i = 0; i < 3; i++) {
    addBox(mini, 4.6, 0.06, 0.9, m.woodMaterial(0x9c7a52, 0.8), 0, 0.7 + i * 0.55, -1.9);
    for (let j = 0; j < 12; j++) {
      const px = -2 + j * 0.38;
      const ph = 0.12 + ((j * 7 + i * 3) % 5) * 0.03;
      addBox(mini, 0.24, ph, 0.2, m.paintedMaterial([0xd9a05b, 0x7f9b6a, 0xc46b4a, 0x6b8aa8][j % 4], 0.85), px, 0.76 + i * 0.55 + ph / 2, -1.94);
    }
  }
  // Awning
  const awning = new THREE.Group();
  awning.position.set(0, 2.75, -2.75);
  mini.add(awning);
  addBox(awning, 6.2, 0.12, 0.3, m.paintedMaterial(0xd8d2c2, 0.9), 0, 0, 0);
  for (let i = 0; i < 8; i++) {
    addBox(awning, 0.75, 0.5, 0.16, m.paintedMaterial(i % 2 ? 0xd96a4f : 0xf1e7d4, 0.9), -2.6 + i * 0.75, -0.25, 0);
  }
  // Sign
  signPlane(mini, 'MINIMARKET', 1.9, 0.42, { width: 512, height: 128, background: '#f2e6cf', foreground: '#5a3d28', font: 'bold 64px Georgia, serif', border: '#b08a5a' }, 0, 2.55, -2.74);
  addCylinder(mini, 0.05, 0.05, 0.35, 8, m.metalMaterial(0x9a9a9c, 0.5), 0, 0.17, -2.74);

  // ------------------------------------------------------------ laundry
  const laundry = new THREE.Group();
  laundry.position.set(11.2, 0, -18.6);
  group.add(laundry);
  addBox(laundry, 5.6, 2.7, 5.2, m.paintedMaterial(0xbfd0c6, 0.92), 0, 1.35, 0);
  roof(laundry, -2.8, -2.6, 2.8, 2.6, 2.7, m.paintedMaterial(0x9a9284, 0.9), { parapet: true, parapetHeight: 0.28 });
  addBox(laundry, 4.8, 1.7, 0.06, m.glassMaterial(), 0, 0.85, -2.62);
  addBox(laundry, 0.08, 1.7, 4.8, m.woodMaterial(0x7a5a3d, 0.8), -2.46, 0.85, -2.62);
  addBox(laundry, 0.08, 1.7, 4.8, m.woodMaterial(0x7a5a3d, 0.8), 2.46, 0.85, -2.62);
  // Washing machines visible inside
  for (let i = 0; i < 3; i++) {
    addBox(laundry, 0.7, 0.85, 0.65, m.paintedMaterial(0xe8e6df, 0.9), -1.4 + i * 1.4, 0.42, -2.15);
    addCylinder(laundry, 0.2, 0.2, 0.04, 16, m.glassMaterial(), -1.4 + i * 1.4, 0.42, -1.82);
    addBox(laundry, 0.02, 0.12, 0.5, m.paintedMaterial(0x5a6266, 0.9), -1.4 + i * 1.4, 0.8, -1.82);
  }
  signPlane(laundry, 'LAUNDRY', 1.6, 0.4, { width: 512, height: 128, background: '#eef3f0', foreground: '#2f4a44', font: 'bold 64px Georgia, serif', border: '#8aa39a' }, 0, 2.35, -2.64);
  addCylinder(laundry, 0.05, 0.05, 0.35, 8, m.metalMaterial(0x9a9a9c, 0.5), 0, 0.17, -2.64);

  // ------------------------------------------------------------ food stalls
  const stalls = [
    { id: 'stall_rina', x: 2.1, z: -7.9, label: "BU RINA", sub: 'Warung nasi & kopi' },
    { id: 'stall_warung', x: 9.2, z: -7.9, label: 'WARUNG SEJAHTERA', sub: 'Makan & minum' },
  ];
  for (const stall of stalls) {
    const g = new THREE.Group();
    g.position.set(stall.x, 0, stall.z);
    group.add(g);
    // Canopy
    addBox(g, 2.8, 0.1, 2.0, m.paintedMaterial(0xd8cbb2, 0.9), 0, 2.75, 0);
    for (const sx of [-1.35, 1.35]) {
      addBox(g, 0.12, 2.7, 0.12, m.metalMaterial(0xa8a29a, 0.5), sx, 1.35, 0.8);
    }
    addBox(g, 2.9, 0.06, 0.12, m.paintedMaterial(0xc96a4f, 0.9), 0, 2.81, -0.2);
    // Counter
    addBox(g, 2.4, 0.95, 0.55, m.woodMaterial(0x8a6744, 0.75), 0, 0.475, 0.95);
    addBox(g, 2.5, 0.05, 0.6, m.paintedMaterial(0xe6e0d4, 0.85), 0, 0.975, 0.95);
    // Back shelf with pots
    addBox(g, 2.2, 0.04, 0.1, m.woodMaterial(0x7d5c3d, 0.8), 0, 1.9, 0.62);
    for (let i = 0; i < 4; i++) {
      const pot = addCylinder(g, 0.09, 0.07, 0.16, 12, m.paintedMaterial(0xb9a08a, 0.9), -0.9 + i * 0.6, 2.08, 0.62);
      pot.rotation.z = 0.05;
      const steam = addSphere(g, 0.05, 8, m.paintedMaterial(0xf2f0ea, 0.9), -0.9 + i * 0.6, 2.25, 0.62);
      steam.material.transparent = true;
      steam.material.opacity = 0.35;
    }
    // Stools
    for (const sx of [-0.7, 0.7]) {
      buildStool(g, m, sx, 1.75, 0.45);
    }
    // Sign board
    signPlane(g, stall.label, 1.7, 0.42, { width: 512, height: 128, background: '#f2e6cf', foreground: '#5a3d28', font: 'bold 58px Georgia, serif', border: '#b08a5a' }, 0, 2.28, -0.95);
    signPlane(g, stall.sub, 1.5, 0.26, { width: 512, height: 128, background: '#efe3cd', foreground: '#7a5a3d', font: 'bold 40px Georgia, serif' }, 0, 1.95, -0.95);
    // Warm lamp
    addSphere(g, 0.05, 10, m.paintedMaterial(0xfff0cf, 0.95), 0, 2.55, 0.35).material.emissive = new THREE.Color(0xffcf8a);
    addSphere(g, 0.05, 10, m.paintedMaterial(0xfff0cf, 0.95), 0, 2.55, -0.35).material.emissive = new THREE.Color(0xffcf8a);
    const lamp = new THREE.PointLight(0xffcf9a, 12, 7, 2);
    lamp.position.set(0, 2.45, 0.2);
    g.add(lamp);
    // Gas cylinders
    addCylinder(g, 0.11, 0.11, 0.34, 12, m.paintedMaterial(0x8d9a8f, 0.9), -1.05, 0.17, 1.15);
    addCylinder(g, 0.11, 0.11, 0.34, 12, m.paintedMaterial(0x8d9a8f, 0.9), 1.05, 0.17, 1.15);
    contactShadow(g, 1.5, 0.5);
  }

  plantTrees(group, m, [
    [-12.4, -7.4, 1.0, 0], [-8.2, -7.3, 0.85, 1], [-4.6, -7.4, 1.15, 0], [1.2, -7.3, 0.95, 1],
    [6.4, -7.4, 1.05, 0], [11.8, -7.3, 0.9, 1], [-14.6, -14.9, 1.0, 0], [-7.4, -14.8, 0.9, 1],
    [2.2, -14.9, 1.1, 0], [9.6, -14.8, 0.95, 1], [15.2, -14.9, 1.0, 0],
  ], collision);
  // Shrubs
  const shrubTransforms = [
    { position: new THREE.Vector3(-12.9, 0, -5.3), scale: new THREE.Vector3(0.9, 0.9, 0.9) },
    { position: new THREE.Vector3(12.9, 0, -5.3), scale: new THREE.Vector3(0.8, 0.8, 0.8) },
    { position: new THREE.Vector3(-13.2, 0, 12.0), scale: new THREE.Vector3(0.7, 0.7, 0.7) },
    { position: new THREE.Vector3(13.2, 0, 12.0), scale: new THREE.Vector3(0.7, 0.7, 0.7) },
    { position: new THREE.Vector3(-11.5, 0, -14.9), scale: new THREE.Vector3(0.8, 0.8, 0.8) },
    { position: new THREE.Vector3(13.5, 0, -14.9), scale: new THREE.Vector3(0.8, 0.8, 0.8) },
  ];
  addInstanced(group, new THREE.SphereGeometry(0.32, 10, 8), m.foliageMaterial(0x55704a), shrubTransforms);

  // ------------------------------------------------------------ streetlights
  const lampTransforms = [];
  for (let x = -12; x <= 12; x += 3) {
    for (const z of [-8.42, -12.58]) {
      lampTransforms.push({ position: new THREE.Vector3(x, 0, z), rotationY: 0 });
    }
  }
  const poleGeo = new THREE.CylinderGeometry(0.045, 0.06, 3.1, 8);
  const poleMesh = addInstanced(group, poleGeo, m.metalMaterial(0x9a9a9c, 0.5), lampTransforms);
  // Lamp heads (separate instanced batch)
  const headTransforms = lampTransforms.map((t) => ({ position: t.position.clone().add(new THREE.Vector3(0, 3.05, 0)), rotationY: 0 }));
  const headGeo = new THREE.BoxGeometry(0.34, 0.08, 0.18);
  const headMesh = addInstanced(group, headGeo, m.paintedMaterial(0xfff0cf, 0.95), headTransforms);
  headMesh.material.emissive = new THREE.Color(0xffcf9a);
  headMesh.material.emissiveIntensity = 0.9;
  for (let i = 0; i < lampTransforms.length; i += 2) {
    const light = new THREE.PointLight(0xffcf9a, 9, 16, 2);
    light.position.set(lampTransforms[i].position.x, 3.0, lampTransforms[i].position.z - 0.1);
    group.add(light);
  }

  // ------------------------------------------------------------ utility poles + wires
  for (const [px, pz] of [[-8.2, -9.55], [1.5, -9.55], [10.4, -9.55]] as const) {
    addCylinder(group, 0.09, 0.12, 3.4, 10, m.woodMaterial(0x6b4d33, 0.9), px, 1.7, pz);
    addBox(group, 0.24, 0.05, 0.08, m.woodMaterial(0x6b4d33, 0.9), px, 3.3, pz);
    addBox(group, 0.24, 0.05, 0.08, m.woodMaterial(0x6b4d33, 0.9), px, 3.0, pz + 0.16);
  }
  const wireMat = new THREE.LineBasicMaterial({ color: 0x3a3a3c, transparent: true, opacity: 0.7 });
  const wireGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-8.2, 3.2, -9.55),
    new THREE.Vector3(1.5, 3.05, -9.55),
    new THREE.Vector3(1.5, 3.05, -9.55),
    new THREE.Vector3(10.4, 3.2, -9.55),
  ]);
  group.add(new THREE.Line(wireGeo, wireMat));

  // ------------------------------------------------------------ motorcycles
  const bikeColors = [0x3f5a72, 0x7a4a3a, 0x47525a];
  for (let i = 0; i < 4; i++) {
    const bike = buildMotorcycle(m, bikeColors[i % 3]);
    const pos = [[-5.6, -5.75], [-3.2, -5.75], [5.4, -5.8], [-12.4, -5.7]][i];
    bike.position.set(pos[0], 0, pos[1]);
    bike.rotation.y = i % 2 ? Math.PI / 2 : -Math.PI / 2;
    group.add(bike);
    collision.addCircle(pos[0], pos[1], 0.42, 'motorcycle');
  }

  // ------------------------------------------------------------ bus shelter
  const shelter = new THREE.Group();
  shelter.position.set(-13.9, 0, -8.15);
  group.add(shelter);
  addBox(shelter, 2.6, 0.08, 1.1, m.metalMaterial(0x9a9a9c, 0.5), 0, 0.04, 0);
  addCylinder(shelter, 0.05, 0.05, 2.2, 8, m.metalMaterial(0x9a9a9c, 0.5), -1.15, 1.1, 0.5);
  addCylinder(shelter, 0.05, 0.05, 2.2, 8, m.metalMaterial(0x9a9a9c, 0.5), 1.15, 1.1, 0.5);
  addBox(shelter, 2.4, 0.06, 0.08, m.paintedMaterial(0xe6e0d4, 0.9), 0, 2.18, 0.5);
  addBox(shelter, 1.8, 0.04, 0.9, m.paintedMaterial(0xcfd8d2, 0.55), 0, 2.2, 0.5);
  addBox(shelter, 1.9, 0.42, 0.45, m.woodMaterial(0x8a6744, 0.8), 0, 0.21, -0.1);
  addCylinder(shelter, 0.05, 0.05, 0.42, 8, m.metalMaterial(0x9a9a9c, 0.5), -0.75, 0.21, -0.1);
  addCylinder(shelter, 0.05, 0.05, 0.42, 8, m.metalMaterial(0x9a9a9c, 0.5), 0.75, 0.21, -0.1);
  signPlane(shelter, 'HALTE', 0.9, 0.24, { width: 512, height: 128, background: '#e8e2d4', foreground: '#4a4a4a', font: 'bold 48px Georgia, serif' }, 0, 1.95, 0.52);

  // ------------------------------------------------------------ banner
  for (const [bx, bz] of [[-8.6, -12.35], [8.6, -12.35]] as const) {
    addCylinder(group, 0.06, 0.08, 3.4, 10, m.metalMaterial(0x9a9a9c, 0.5), bx, 1.7, bz);
  }
  const bannerTex = labelTexture('UNIVERSITAS NEXORA', { width: 1024, height: 256, background: '#f2e8d4', foreground: '#4a3826', font: 'bold 110px Georgia, serif', border: '#b08a5a' });
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.85, side: THREE.DoubleSide });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(17, 0.42), bannerMat);
  banner.position.set(0, 3.0, -12.35);
  banner.rotation.x = -0.02;
  group.add(banner);

  // ------------------------------------------------------------ interactables
  const add = (id: string, label: string, prompt: string, x: number, z: number, radius: number, action: string, payload?: unknown) => {
    const proxy = createProxy(radius, id);
    proxy.position.set(x, 1.1, z);
    specs.push({ id, label, prompt, position: new THREE.Vector3(x, 0, z), radius, action, payload, proxy });
  };
  add('stall_rina', "Bu Rina's warung", 'E · Buy food', 2.1, -7.9, 1.2, 'menu', { vendor: 'stall_rina' });
  add('stall_warung', 'Warung Sejahtera', 'E · Buy food', 9.2, -7.9, 1.2, 'menu', { vendor: 'stall_warung' });
  add('minimarket', 'Minimarket', 'E · Shop', -11.6, -18.6, 1.2, 'menu', { vendor: 'minimarket' });
  add('laundry', 'Laundry', 'E · Laundry', 11.2, -18.6, 1.1, 'laundry');

  return { group, interactables: specs };
}

export function buildMotorcycle(m: MaterialFactory, color: number) {
  const g = new THREE.Group();
  const dark = m.metalMaterial(0x3a3a3e, 0.4);
  const body = m.paintedMaterial(color, 0.82);
  const rubber = m.paintedMaterial(0x2a2a2c, 0.95);
  for (const sx of [-0.22, 0.22]) {
    addCylinder(g, 0.13, 0.13, 0.06, 16, rubber, sx, 0.13, 0);
    addCylinder(g, 0.07, 0.07, 0.16, 10, dark, sx, 0.13, 0);
    addCylinder(g, 0.035, 0.035, 0.12, 8, dark, sx, 0.13, 0.12);
  }
  addBox(g, 0.3, 0.12, 0.5, body, 0, 0.55, 0);
  addBox(g, 0.22, 0.08, 0.6, body, 0, 0.42, 0.02);
  addBox(g, 0.26, 0.06, 0.3, m.paintedMaterial(0x2f3136, 0.9), 0, 0.66, -0.12);
  addCylinder(g, 0.025, 0.025, 0.35, 8, dark, 0, 0.62, -0.2);
  addCylinder(g, 0.025, 0.025, 0.3, 8, dark, 0, 0.62, 0.25);
  addCylinder(g, 0.02, 0.02, 0.18, 8, dark, 0, 0.95, -0.2);
  addCylinder(g, 0.02, 0.02, 0.18, 8, dark, 0, 0.95, 0.25);
  const mirror = addSphere(g, 0.04, 10, m.glassMaterial(), 0, 1.12, -0.3);
  addBox(g, 0.02, 0.02, 0.12, m.metalMaterial(0xcfc9bd, 0.5), 0, 0.95, -0.3);
  const head = addSphere(g, 0.06, 12, m.paintedMaterial(0xfff0cf, 0.95), 0, 0.62, 0.34);
  head.material.emissive = new THREE.Color(0xffe6b0);
  head.material.emissiveIntensity = 0.6;
  return g;
}
