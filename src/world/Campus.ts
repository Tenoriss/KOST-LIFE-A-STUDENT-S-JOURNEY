import * as THREE from 'three';
import type { MaterialFactory } from './Materials';
import { CollisionWorld } from './Collision';
import { plantTrees } from './Neighborhood';
import {
  addBox,
  addBoxY,
  addCylinder,
  addInstanced,
  addPlane,
  addSphere,
  contactShadow,
  labelTexture,
  RoomBuilder,
  signPlane,
  roof,
} from './WorldKit';
import { createProxy, type InteractableSpec } from '../systems/Interaction';
import { buildChair, buildStool } from './Interior';

export interface CampusResult {
  group: THREE.Group;
  interactables: InteractableSpec[];
}

export function buildCampus(m: MaterialFactory, collision: CollisionWorld): CampusResult {
  const group = new THREE.Group();
  group.name = 'campus';
  const specs: InteractableSpec[] = [];
  const concrete = new THREE.MeshStandardMaterial({ map: m.concrete, roughness: 0.92, bumpMap: m.concrete, bumpScale: 0.03 });
  concrete.map.repeat.set(8, 8);
  const glass = m.glassMaterial();
  const frame = m.paintedMaterial(0xd6cdbd, 0.9);

  // ------------------------------------------------------------ paths and plaza
  addBox(group, 36, 0.1, 26, concrete, 0, -0.05, -39, { castShadow: false });
  addBox(group, 30, 0.1, 8, concrete, 0, -0.05, -26.5, { castShadow: false });
  for (let x = -14; x <= 14; x += 2) {
    addBox(group, 0.025, 0.1, 26, m.paintedMaterial(0x9a9386, 0.9), x, -0.05, -39, { castShadow: false });
  }

  // ------------------------------------------------------------ gate
  for (const sx of [-6.6, 6.6]) {
    addBox(group, 0.55, 3.4, 0.55, m.concreteMaterial(0xb9b2a6, 0.95), sx, 1.7, -23.9);
    addBox(group, 0.9, 0.16, 0.9, m.concreteMaterial(0xa9a298, 0.95), sx, 0.08, -23.9);
  }
  const gateSign = signPlane(group, 'UNIVERSITAS NEXORA', 15, 0.55, { width: 1024, height: 256, background: '#f2e8d4', foreground: '#3f3325', font: 'bold 120px Georgia, serif', border: '#a98d63' }, 0, 2.95, -24.25);
  addBox(group, 15.2, 0.08, 0.08, m.metalMaterial(0x9a9a9c, 0.5), 0, 3.52, -24.1);
  addBox(group, 0.2, 0.5, 0.2, m.metalMaterial(0x9a9a9c, 0.5), -6.6, 3.1, -24.1);
  addBox(group, 0.2, 0.5, 0.2, m.metalMaterial(0x9a9a9c, 0.5), 6.6, 3.1, -24.1);

  // ------------------------------------------------------------ main building
  const main = new THREE.Group();
  main.position.set(0, 0, -38);
  group.add(main);
  const mainW = 30;
  const mainD = 15;
  const floors = 3;
  const floorH = 3.4;
  const totalH = floors * floorH;
  addBox(main, mainW, totalH, mainD, frame, 0, totalH / 2, 0);
  // Floor slabs and ceiling
  for (let f = 1; f < floors; f++) {
    addBox(main, mainW + 0.1, 0.28, mainD + 0.1, m.concreteMaterial(0xb7b0a5, 0.95), 0, f * floorH, 0);
  }
  // Glass curtain wall on the south facade
  for (let f = 0; f < floors; f++) {
    const y = f * floorH + 0.2;
    const h = floorH - 0.4;
    addBox(main, mainW - 2.2, h, 0.08, glass, 0, y + h / 2, -mainD / 2 + 0.04);
    // Mullions
    for (let i = -6; i <= 6; i++) {
      addBox(main, 0.12, h, 0.12, m.concreteMaterial(0xc7beb1, 0.95), i * 4.2, y + h / 2, -mainD / 2 + 0.06);
    }
    addBox(main, mainW - 2.2, 0.18, 0.18, m.concreteMaterial(0xc7beb1, 0.95), 0, y + h + 0.1, -mainD / 2 + 0.06);
    // Interior silhouettes behind the glass
    for (let i = 0; i < 5; i++) {
      addBox(main, 1.6, h * 0.6, 0.06, m.paintedMaterial(0xb8a98f, 0.9), -8 + i * 3.6, y + h * 0.18, -mainD / 2 + 0.5);
    }
  }
  // Entrance canopy and doors
  addBox(main, 10, 0.2, 1.6, m.concreteMaterial(0xb9b2a6, 0.95), 0, 3.9, -mainD / 2 - 0.9);
  for (const sx of [-5, 5]) {
    addCylinder(main, 0.12, 0.16, 3.9, 12, m.metalMaterial(0x9a9a9c, 0.5), sx, 1.95, -mainD / 2 - 0.75);
  }
  addBox(main, 4.4, 2.2, 0.08, glass, 0, 1.1, -mainD / 2 + 0.04);
  addBox(main, 0.1, 2.2, 4.4, m.concreteMaterial(0xc7beb1, 0.95), 0, 1.1, -mainD / 2 + 0.06);
  addBox(main, 4.4, 0.12, 0.12, m.concreteMaterial(0xb9b2a6, 0.95), 0, 2.22, -mainD / 2 + 0.06);
  // Lobby furniture
  addBox(main, 2.4, 0.05, 0.9, m.woodMaterial(0x8a6744, 0.8), 0, 1.05, 4.2);
  for (const sx of [-1.0, 1.0]) addCylinder(main, 0.03, 0.03, 1.05, 8, m.metalMaterial(0x8d8d90, 0.5), sx, 0.525, 4.2);
  buildChair(main, m, -1.6, 3.4, Math.PI / 2);
  buildChair(main, m, 1.6, 3.4, -Math.PI / 2);
  addSphere(main, 0.22, 10, m.foliageMaterial(0x55704a), -2.8, 0.5, 3.2);
  addCylinder(main, 0.12, 0.16, 0.34, 12, m.paintedMaterial(0xa4714f, 0.9), -2.8, 0.17, 3.2);
  // Steps
  for (let i = 0; i < 3; i++) {
    addBox(main, 7, 0.16, 1.6, m.concreteMaterial(0xb9b2a6, 0.95), 0, 0.08 + i * 0.16, -mainD / 2 - 0.5 - i * 0.55);
  }
  // Rooftop details
  addBox(main, 3, 1.2, 2.4, m.paintedMaterial(0xc9c1b3, 0.9), -8, totalH + 0.6, 2);
  addCylinder(main, 0.5, 0.5, 1.4, 12, m.metalMaterial(0xb9b6ad, 0.45), 6.5, totalH + 0.7, -4);

  // ------------------------------------------------------------ computer lab
  const lab = new THREE.Group();
  lab.position.set(-11.2, 0, -51);
  group.add(lab);
  const labW = 16;
  const labD = 10;
  const labH = 6.4;
  addBox(lab, labW, labH, labD, frame, 0, labH / 2, 0);
  for (let f = 1; f < 2; f++) addBox(lab, labW + 0.1, 0.26, labD + 0.1, m.concreteMaterial(0xb7b0a5, 0.95), 0, f * 3.2, 0);
  // Glass facade
  for (let f = 0; f < 2; f++) {
    const y = f * 3.2 + 0.2;
    addBox(lab, labW - 1.4, 2.8, 0.08, glass, 0, y + 1.4, -labD / 2 + 0.04);
    for (let i = -3; i <= 3; i++) {
      addBox(lab, 0.12, 2.8, 0.12, m.concreteMaterial(0xc7beb1, 0.95), i * 2.4, y + 1.4, -labD / 2 + 0.06);
    }
  }
  // Interior (ground floor room)
  const labRoom = new RoomBuilder(-labW / 2 + 0.18, -labD / 2 + 0.18, labW / 2 - 0.18, labD / 2 - 0.18, 3.2, {
    floorMaterial: m.tileMaterial(0xded6c7),
    wallMaterial: m.plasterMaterial(0xe9e1d3),
    ceilingMaterial: m.paintedMaterial(0xf1ece1, 0.9),
    windowMaterial: glass,
    openings: [{ wall: 'south', offset: 13.42, width: 1.1, kind: 'door' }],
  });
  labRoom.build();
  lab.add(labRoom.group);
  for (const c of labRoom.colliders) collision.addBox(c.minX, c.maxX, c.minZ, c.maxZ, c.y0, c.y1, 'lab-wall');
  // Desks in rows
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const x = -5.6 + col * 2.6;
      const z = -2.6 + row * 2.2;
      addBox(lab, 1.1, 0.04, 0.55, m.woodMaterial(0x9c7a52, 0.75), x, 0.72, z);
      for (const sx of [-0.42, 0.42]) {
        addCylinder(lab, 0.025, 0.025, 0.72, 8, m.metalMaterial(0x8d8d90, 0.5), x + sx, 0.36, z - 0.2);
      }
      const monitor = addBox(lab, 0.03, 0.34, 0.5, m.metalMaterial(0x3a3a40, 0.4), x, 1.06, z + 0.2);
      const screen = addBox(lab, 0.012, 0.28, 0.44, m.paintedMaterial(0x2f4a5a, 0.7), x + 0.016, 1.06, z + 0.2);
      screen.material.emissive = new THREE.Color(0x7fb4d8);
      screen.material.emissiveIntensity = 0.35;
      addBox(lab, 0.2, 0.01, 0.05, m.metalMaterial(0x55555a, 0.4), x, 1.24, z + 0.36);
      buildChair(lab, m, x, z + 0.55, Math.PI);
    }
  }
  addBox(lab, 2.4, 0.04, 0.5, m.paintedMaterial(0xe9e4d8, 0.9), -labW / 2 + 0.3, 1.1, -labD / 2 + 0.3);
  addBox(lab, 2.4, 0.03, 0.5, m.paintedMaterial(0xcfd8d2, 0.9), -labW / 2 + 0.3, 1.35, -labD / 2 + 0.3);
  const board = addBox(lab, 3.4, 1.6, 0.04, m.paintedMaterial(0xf4f0e6, 0.95), 0, 1.8, labD / 2 - 0.1);
  addBox(lab, 3.5, 0.06, 0.06, m.woodMaterial(0x7a5a3d, 0.8), 0, 2.62, labD / 2 - 0.1);
  // Door on the south facade
  addBox(lab, 1.1, 2.3, 0.08, m.woodMaterial(0x6f5136, 0.85), 5.6, 1.15, -labD / 2 + 0.04);
  addBox(lab, 1.1, 2.3, 0.08, glass, 5.6, 1.15, -labD / 2 + 0.1);
  addCylinder(lab, 0.03, 0.03, 0.12, 8, m.metalMaterial(0xcfc9bd, 0.5), 5.05, 1.15, -labD / 2 + 0.13);

  // ------------------------------------------------------------ library
  const lib = new THREE.Group();
  lib.position.set(11.5, 0, -38);
  group.add(lib);
  const libW = 14;
  const libD = 11;
  const libH = 6.2;
  addBox(lib, libW, libH, libD, m.paintedMaterial(0xcdbfa8, 0.92), 0, libH / 2, 0);
  roof(lib, -libW / 2, -libD / 2, libW / 2, libD / 2, libH, m.paintedMaterial(0x9a9284, 0.9), { parapet: true, parapetHeight: 0.3 });
  // Reading room glass
  addBox(lib, libW - 2, 2.6, 0.08, glass, 0, 2.4, -libD / 2 + 0.04);
  for (let i = -3; i <= 3; i++) addBox(lib, 0.1, 2.6, 0.1, m.concreteMaterial(0xc7beb1, 0.95), i * 2.2, 2.4, -libD / 2 + 0.06);
  const libRoom = new RoomBuilder(-libW / 2 + 0.18, -libD / 2 + 0.18, libW / 2 - 0.18, libD / 2 - 0.18, 3.0, {
    floorMaterial: m.woodMaterial(0xa9835a, 0.7),
    wallMaterial: m.paintedMaterial(0xe4d6c0, 0.95),
    ceilingMaterial: m.paintedMaterial(0xefe6d6, 0.9),
    windowMaterial: glass,
    openings: [{ wall: 'south', offset: 0.02, width: 1.1, kind: 'door' }],
  });
  libRoom.build();
  lib.add(libRoom.group);
  for (const c of libRoom.colliders) collision.addBox(c.minX, c.maxX, c.minZ, c.maxZ, c.y0, c.y1, 'library-wall');
  // Shelves
  for (let i = 0; i < 4; i++) {
    const sx = -5.2 + i * 2.4;
    addBox(lib, 0.35, 2.4, 1.6, m.woodMaterial(0x7d5c3d, 0.8), sx, 1.2, -libD / 2 + 0.35);
    for (let s = 0; s < 4; s++) {
      for (let b = 0; b < 8; b++) {
        const bh = 0.14 + ((b + s) % 4) * 0.03;
        addBox(lib, 0.045, bh, 0.18, m.paintedMaterial([0xb4543f, 0x4f6d52, 0xd0a34e, 0x5b6f8a][b % 4], 0.8), sx - 0.13 + b * 0.03, 0.15 + s * 0.6 + bh / 2, -libD / 2 + 0.35);
      }
    }
  }
  // Reading tables
  for (let i = 0; i < 3; i++) {
    const x = 2.4 + i * 3.2;
    addBox(lib, 1.8, 0.05, 0.8, m.woodMaterial(0xa9835a, 0.75), x, 0.72, -0.2);
    for (const sx of [-0.8, 0.8]) {
      for (const sz of [-0.3, 0.3]) {
        addCylinder(lib, 0.025, 0.025, 0.72, 8, m.metalMaterial(0x8d8d90, 0.5), x + sx, 0.36, sz);
      }
    }
    buildChair(lib, m, x + 1.1, -0.2, Math.PI / 2);
    const lamp = addSphere(lib, 0.05, 10, m.paintedMaterial(0xfff0cf, 0.95), x, 0.85, -0.1);
    lamp.material.emissive = new THREE.Color(0xffd9a0);
    lamp.material.emissiveIntensity = 0.8;
  }
  // Door
  addBox(lib, 1.1, 2.3, 0.08, m.woodMaterial(0x6f5136, 0.85), -libW / 2 + 0.2, 1.15, -libD / 2 + 0.04);
  addBox(lib, 1.1, 2.3, 0.08, glass, -libW / 2 + 0.2, 1.15, -libD / 2 + 0.1);

  // ------------------------------------------------------------ classroom
  const cls = new THREE.Group();
  cls.position.set(2.5, 0, -51);
  group.add(cls);
  const clsW = 9;
  const clsD = 9;
  const clsH = 6;
  addBox(cls, clsW, clsH, clsD, frame, 0, clsH / 2, 0);
  for (let f = 1; f < 2; f++) addBox(cls, clsW + 0.1, 0.26, clsD + 0.1, m.concreteMaterial(0xb7b0a5, 0.95), 0, f * 3, 0);
  addBox(cls, clsW - 1, 2.6, 0.08, glass, 0, 2.3, -clsD / 2 + 0.04);
  for (let i = -2; i <= 2; i++) addBox(cls, 0.1, 2.6, 0.1, m.concreteMaterial(0xc7beb1, 0.95), i * 2, 2.3, -clsD / 2 + 0.06);
  const clsRoom = new RoomBuilder(-clsW / 2 + 0.18, -clsD / 2 + 0.18, clsW / 2 - 0.18, clsD / 2 - 0.18, 3.0, {
    floorMaterial: m.tileMaterial(0xd8cfbf),
    wallMaterial: m.plasterMaterial(0xe9e1d3),
    ceilingMaterial: m.paintedMaterial(0xf1ece1, 0.9),
    windowMaterial: glass,
    openings: [{ wall: 'south', offset: 0.02, width: 1.1, kind: 'door' }],
  });
  clsRoom.build();
  cls.add(clsRoom.group);
  for (const c of clsRoom.colliders) collision.addBox(c.minX, c.maxX, c.minZ, c.maxZ, c.y0, c.y1, 'classroom-wall');
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const x = -3.2 + col * 1.8;
      const z = -2.2 + row * 1.8;
      addBox(cls, 1.0, 0.04, 0.5, m.woodMaterial(0x9c7a52, 0.75), x, 0.72, z);
      for (const sx of [-0.4, 0.4]) addCylinder(cls, 0.022, 0.022, 0.72, 8, m.metalMaterial(0x8d8d90, 0.5), x + sx, 0.36, z - 0.18);
      buildChair(cls, m, x, z + 0.5, Math.PI);
    }
  }
  addBox(cls, 3.2, 1.4, 0.04, m.paintedMaterial(0xf4f0e6, 0.95), 0, 1.9, clsD / 2 - 0.1);
  addBox(cls, 0.2, 0.45, 0.2, m.woodMaterial(0x6f5136, 0.85), -3.4, 0.22, clsD / 2 - 0.1);
  addBox(cls, 1.1, 2.3, 0.08, m.woodMaterial(0x6f5136, 0.85), -clsW / 2 + 0.2, 1.15, -clsD / 2 + 0.04);
  addBox(cls, 1.1, 2.3, 0.08, glass, -clsW / 2 + 0.2, 1.15, -clsD / 2 + 0.1);

  // ------------------------------------------------------------ cafeteria
  const cafe = new THREE.Group();
  cafe.position.set(-5.5, 0, -29);
  group.add(cafe);
  const cafeW = 11;
  const cafeD = 7;
  addBox(cafe, cafeW, 3.4, cafeD, m.paintedMaterial(0xd9c7a9, 0.92), 0, 1.7, 0);
  roof(cafe, -cafeW / 2, -cafeD / 2, cafeW / 2, cafeD / 2, 3.4, m.paintedMaterial(0x9a9284, 0.9), { parapet: true, parapetHeight: 0.28 });
  addBox(cafe, cafeW - 0.6, 1.7, 0.06, glass, 0, 0.85, -cafeD / 2 + 0.04);
  for (let i = -3; i <= 3; i++) addBox(cafe, 0.1, 1.7, 0.1, m.concreteMaterial(0xc7beb1, 0.95), i * 2.2, 0.85, -cafeD / 2 + 0.06);
  addBox(cafe, 8.6, 0.9, 0.5, m.paintedMaterial(0xe6e0d4, 0.85), 0, 0.45, -cafeD / 2 + 0.5);
  for (let i = 0; i < 4; i++) addCylinder(cafe, 0.03, 0.03, 0.45, 8, m.metalMaterial(0x9a9a9c, 0.5), -3 + i * 2, 0.22, -cafeD / 2 + 0.5);
  // Outdoor tables
  for (let i = 0; i < 3; i++) {
    const x = -3.6 + i * 2.6;
    addCylinder(cafe, 0.42, 0.42, 0.05, 18, m.woodMaterial(0x9c7a52, 0.8), x, 0.72, -cafeD / 2 - 0.9);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.3;
      addCylinder(cafe, 0.02, 0.02, 0.72, 8, m.metalMaterial(0x8d8d90, 0.5), x + Math.cos(a) * 0.28, 0.36, -cafeD / 2 - 0.9 + Math.sin(a) * 0.28);
    }
    buildStool(cafe, m, x + 0.5, -cafeD / 2 - 1.15, 0.45);
    buildStool(cafe, m, x - 0.5, -cafeD / 2 - 1.15, 0.45);
  }

  // ------------------------------------------------------------ courtyard
  plantTrees(group, m, [
    [-13.5, -40.5, 0.95, 0], [-10.8, -34.8, 0.85, 1], [-5.4, -41.5, 1.05, 0],
    [1.2, -35.2, 0.9, 1], [6.4, -41.8, 1.0, 0], [15.2, -34.6, 0.9, 1], [-15.4, -30.4, 0.85, 1],
    [14.6, -30.6, 0.9, 0], [4.2, -46.5, 0.85, 1], [-12.6, -46.8, 0.9, 0],
  ], collision);
  // Benches
  for (const [bx, bz, ry] of [[-9.5, -35.2, 0], [4.5, -40.8, Math.PI / 2], [13.4, -36.0, 0]] as const) {
    const bench = new THREE.Group();
    bench.position.set(bx, 0, bz);
    bench.rotation.y = ry;
    group.add(bench);
    addBox(bench, 1.8, 0.05, 0.45, m.woodMaterial(0x8a6744, 0.8), 0, 0.45, 0);
    addBox(bench, 1.8, 0.05, 0.45, m.woodMaterial(0x8a6744, 0.8), 0, 0.72, 0);
    for (const sx of [-0.85, 0.85]) addCylinder(bench, 0.03, 0.03, 0.72, 8, m.metalMaterial(0x8d8d90, 0.5), sx, 0.36, 0.12);
  }
  // Flagpole
  addCylinder(group, 0.05, 0.07, 7, 10, m.metalMaterial(0x9a9a9c, 0.5), -2.2, 3.5, -34.5);
  const flagTex = labelTexture('NX', { width: 256, height: 128, background: '#b4543f', foreground: '#f6ecd9', font: 'bold 96px Georgia, serif' });
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide }));
  flag.position.set(-2.2, 6.6, -34.5);
  flag.rotation.y = 0.15;
  group.add(flag);
  // Bike racks
  for (let i = 0; i < 3; i++) {
    for (const sx of [-0.25, 0.25]) addCylinder(group, 0.025, 0.025, 0.6, 8, m.metalMaterial(0x9a9a9c, 0.5), -13.2 + i * 0.9 + sx, 0.3, -30.2);
    addCylinder(group, 0.025, 0.025, 0.3, 8, m.metalMaterial(0x9a9a9c, 0.5), -13.2 + i * 0.9, 0.6, -30.2);
  }
  // Campus lamps
  for (const [lx, lz] of [[-14.5, -29.5], [14.5, -29.5], [-9.0, -43.0], [13.0, -43.0]] as const) {
    addCylinder(group, 0.05, 0.07, 3.2, 10, m.metalMaterial(0x9a9a9c, 0.5), lx, 1.6, lz);
    addSphere(group, 0.06, 12, m.paintedMaterial(0xfff0cf, 0.95), lx, 3.15, lz).material.emissive = new THREE.Color(0xffcf9a);
    const light = new THREE.PointLight(0xffcf9a, 7, 14, 2);
    light.position.set(lx, 3.0, lz);
    group.add(light);
  }
  // Noticeboard in courtyard
  const nb = new THREE.Group();
  nb.position.set(2.2, 0, -30.4);
  group.add(nb);
  addBox(nb, 1.2, 0.9, 0.05, m.woodMaterial(0x8a6744, 0.85), 0, 0.45, 0);
  addBox(nb, 1.1, 0.78, 0.02, m.fabricMaterial(0x8d7a5f), 0, 0.45, 0.03);
  for (let i = 0; i < 4; i++) {
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.28), m.paintedMaterial(0xf3ecd9, 0.95));
    paper.position.set(-0.38 + (i % 2) * 0.34, -0.22 + Math.floor(i / 2) * 0.3, 0.045);
    nb.add(paper);
  }

  // ------------------------------------------------------------ interactables
  const add = (id: string, label: string, prompt: string, x: number, z: number, radius: number, action: string, payload?: unknown) => {
    const proxy = createProxy(radius, id);
    proxy.position.set(x, 1.1, z);
    specs.push({ id, label, prompt, position: new THREE.Vector3(x, 0, z), radius, action, payload, proxy });
  };
  add('gate', 'Campus gate', 'E · Enter campus', 0, -23.9, 1.4, 'discover', { id: 'campus' });
  add('lab_door', 'Computer laboratory', 'E · Enter lab', -11.2 + 5.6, -51 + 5.04, 0.9, 'enter', { location: 'lab' });
  add('lab_workstation', 'Workstation', 'E · Code', -11.2 - 5.6 + 2.6, -51 - 2.6 + 2.2, 0.8, 'code');
  add('library_door', 'Library', 'E · Enter library', 11.5 - 7 + 0.2, -38 + 5.54, 0.9, 'enter', { location: 'library' });
  add('classroom_door', 'Lecture hall', 'E · Attend class', 2.5 - 4.5 + 0.2, -51 + 4.54, 0.9, 'enter', { location: 'classroom' });

  return { group, interactables: specs };
}
