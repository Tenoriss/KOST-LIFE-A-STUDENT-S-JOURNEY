import * as THREE from 'three';
import type { MaterialFactory } from './Materials';
import { CollisionWorld } from './Collision';
import { LAYOUT } from './Layout';
import {
  addBox,
  addBoxY,
  addCylinder,
  addSphere,
  contactShadow,
  labelTexture,
  RoomBuilder,
  roof,
  signPlane,
} from './WorldKit';
import {
  buildBed,
  buildBookshelf,
  buildChair,
  buildWallClock,
  buildDesk,
  buildFan,
  buildFridge,
  buildKettle,
  buildLaptop,
  buildLightFixture,
  buildMirror,
  buildNoticeboard,
  buildPhone,
  buildPoster,
  buildRug,
  buildShelf,
  buildShower,
  buildSink,
  buildShoeRack,
  buildStool,
  buildStove,
  buildTable,
  buildToilet,
  buildWaterDispenser,
  buildWardrobe,
} from './Interior';
import { createProxy, type InteractableSpec } from '../systems/Interaction';

export interface BoardHouseResult {
  group: THREE.Group;
  interactables: InteractableSpec[];
  doors: Record<string, THREE.Object3D>;
}

function interiorLight(parent: THREE.Object3D, x: number, y: number, z: number, intensity = 14) {
  const light = new THREE.PointLight(0xffd9a4, intensity, 14, 2);
  light.position.set(x, y, z);
  light.castShadow = false;
  parent.add(light);
  return light;
}

export function buildBoardingHouse(m: MaterialFactory, collision: CollisionWorld): BoardHouseResult {
  const group = new THREE.Group();
  group.name = 'boarding-house';
  const B = LAYOUT.boardingHouse;
  const specs: InteractableSpec[] = [];
  const doors: Record<string, THREE.Object3D> = {};

  const concreteGround = new THREE.MeshStandardMaterial({
    map: m.concrete,
    roughness: 0.96,
    bumpMap: m.concrete,
    bumpScale: 0.035,
  });
  concreteGround.map.repeat.set(10, 10);

  // Ground slab
  addBox(group, B.x2 - B.x1 + 0.4, 0.2, B.z2 - B.z1 + 0.4, concreteGround, 0, -0.1, 0, { castShadow: false });

  const exteriorWall = m.plasterMaterial(0xd3c3a9);
  const interiorWall = m.plasterMaterial(0xe7ddcc);
  const ceilingMat = m.plasterMaterial(0xd9cfbe);
  const woodFloor = m.woodMaterial(0xa9835a, 0.7);
  const tileFloor = m.tileMaterial(0xd8cfbf);
  const baseboard = m.woodMaterial(0x6f5136, 0.85);

  // ---------------------------------------------------------------- shell
  const wallH = B.height;
  // End walls
  addBox(group, 0.6, wallH, B.z2 - B.z1, exteriorWall, -13.1, wallH / 2, 0, { name: 'wall-west-end' });
  addBox(group, 0.6, wallH, B.z2 - B.z1, exteriorWall, 12.7, wallH / 2, 0, { name: 'wall-east-end' });
  // Facade pilasters between units
  for (const px of [-8.4, -4.0, 1.6, 5.2]) {
    addBox(group, 0.22, wallH, 0.28, exteriorWall, px - 0.11, wallH / 2, -5.06, { name: 'pilaster' });
  }

  // Roof slab + parapet
  roof(group, B.x1 - 0.25, B.z1 - 0.25, B.x2 + 0.25, B.z2 + 0.25, B.height, exteriorWall, { parapet: true, parapetHeight: 0.34 });
  // Roof details: water tank, vents
  addCylinder(group, 0.42, 0.46, 0.9, 16, m.metalMaterial(0xb9b6ad, 0.45), 7.5, B.height + 0.45, 1.2);
  addCylinder(group, 0.46, 0.46, 0.06, 16, m.paintedMaterial(0xcfc7b8, 0.9), 7.5, B.height + 0.93, 1.2);
  addBox(group, 0.5, 0.3, 0.4, m.paintedMaterial(0xd8d2c4, 0.9), -6.8, B.height + 0.15, -3.2);
  addCylinder(group, 0.09, 0.09, 0.3, 10, m.metalMaterial(0xb9b6ad, 0.5), 3.2, B.height + 0.15, 3.4);

  // ---------------------------------------------------------------- porch
  const porchRoofMat = m.paintedMaterial(0xb9b3a5, 0.9);
  addBox(group, B.x2 - B.x1 + 0.4, 0.14, 1.6, porchRoofMat, 0, B.height - 0.22, -4.4);
  addBox(group, B.x2 - B.x1 + 0.4, 0.05, 0.1, m.paintedMaterial(0xd8d0c2, 0.9), 0, B.height - 0.28, -3.72);
  for (const px of [-13.0, -8.4, -4.0, 1.6, 5.2, 12.4]) {
    addBox(group, 0.14, B.height - 0.22, 0.14, m.paintedMaterial(0xd8cdb4, 0.9), px, (B.height - 0.22) / 2, -5.07);
  }
  // Porch ceiling slats for depth
  for (let x = -12.6; x < 12.6; x += 1.2) {
    addBox(group, 0.02, 0.02, 1.5, m.paintedMaterial(0xcbc0a9, 0.9), x, B.height - 0.24, -4.4);
  }

  // ---------------------------------------------------------------- corridor
  const corridor = new RoomBuilder(-13.4, -1.8, 13.4, 1.2, 2.8, {
    floorMaterial: tileFloor,
    wallMaterial: interiorWall,
    ceilingMaterial: ceilingMat,
    baseboardMaterial: baseboard,
    windowMaterial: m.windowMaterial,
    openings: [
      { wall: 'north', offset: 0, width: 26.8, kind: 'passage' },
      { wall: 'south', offset: 3.8, width: 1.2, kind: 'window', sill: 0.95 },
      { wall: 'south', offset: 8.6, width: 1.2, kind: 'window', sill: 0.95 },
      { wall: 'south', offset: 13.0, width: 1.2, kind: 'window', sill: 0.95 },
    ],
  });
  corridor.build();
  group.add(corridor.group);
  for (const c of corridor.colliders) collision.addBox(c.minX, c.maxX, c.minZ, c.maxZ, c.y0, c.y1, 'interior-wall');

  // Vestibule floor
  addBox(group, 4.8, 0.06, 3.4, tileFloor, -1.6, 0.03, -3.5, { castShadow: false });

  // ---------------------------------------------------------------- units
  const unitA = new RoomBuilder(-12.8, -5.2, -8.4, -1.8, 2.7, {
    floorMaterial: woodFloor,
    wallMaterial: interiorWall,
    ceilingMaterial: ceilingMat,
    baseboardMaterial: baseboard,
    windowMaterial: m.windowMaterial,
    openings: [
      { wall: 'south', offset: 2.4, width: 0.86, kind: 'door' },
      { wall: 'north', offset: 2.6, width: 1.2, kind: 'window', sill: 0.95 },
    ],
  });
  unitA.build();
  group.add(unitA.group);
  for (const c of unitA.colliders) collision.addBox(c.minX, c.maxX, c.minZ, c.maxZ, c.y0, c.y1, 'unit-wall');

  const unitB = new RoomBuilder(-8.4, -5.2, -4.0, -1.8, 2.7, {
    floorMaterial: woodFloor,
    wallMaterial: interiorWall,
    ceilingMaterial: ceilingMat,
    baseboardMaterial: baseboard,
    windowMaterial: m.windowMaterial,
    openings: [
      { wall: 'south', offset: 2.0, width: 0.86, kind: 'door', closed: true },
      { wall: 'north', offset: 1.9, width: 1.2, kind: 'window', sill: 0.95 },
    ],
  });
  unitB.build();
  group.add(unitB.group);
  for (const c of unitB.colliders) collision.addBox(c.minX, c.maxX, c.minZ, c.maxZ, c.y0, c.y1, 'unit-wall');

  const unitC = new RoomBuilder(1.6, -5.2, 5.2, -1.8, 2.7, {
    floorMaterial: woodFloor,
    wallMaterial: interiorWall,
    ceilingMaterial: ceilingMat,
    baseboardMaterial: baseboard,
    windowMaterial: m.windowMaterial,
    openings: [
      { wall: 'south', offset: 2.0, width: 0.86, kind: 'door', closed: true },
      { wall: 'north', offset: 2.2, width: 1.2, kind: 'window', sill: 0.95 },
    ],
  });
  unitC.build();
  group.add(unitC.group);
  for (const c of unitC.colliders) collision.addBox(c.minX, c.maxX, c.minZ, c.maxZ, c.y0, c.y1, 'unit-wall');

  const kitchen = new RoomBuilder(6.2, -1.8, 12.4, 1.2, 2.8, {
    floorMaterial: tileFloor,
    wallMaterial: interiorWall,
    ceilingMaterial: ceilingMat,
    baseboardMaterial: baseboard,
    windowMaterial: m.windowMaterial,
    openings: [
      { wall: 'north', offset: 3.1, width: 6.2, kind: 'passage' },
      { wall: 'west', offset: 1.5, width: 3.0, kind: 'passage' },
      { wall: 'south', offset: 1.8, width: 1.1, kind: 'window', sill: 0.95 },
      { wall: 'south', offset: 4.8, width: 1.1, kind: 'window', sill: 0.95 },
    ],
  });
  kitchen.build();
  group.add(kitchen.group);
  for (const c of kitchen.colliders) collision.addBox(c.minX, c.maxX, c.minZ, c.maxZ, c.y0, c.y1, 'interior-wall');

  const bathroom = new RoomBuilder(0.8, -1.8, 4.0, 1.2, 2.6, {
    floorMaterial: m.tileMaterial(0xd3cabb),
    wallMaterial: m.tileMaterial(0xe2dccf),
    ceilingMaterial: ceilingMat,
    baseboardMaterial: m.tileMaterial(0xd3cabb),
    windowMaterial: m.windowMaterial,
    openings: [
      { wall: 'north', offset: 1.6, width: 3.2, kind: 'passage' },
      { wall: 'west', offset: 1.5, width: 0.8, kind: 'door' },
      { wall: 'south', offset: 1.6, width: 0.8, kind: 'window', sill: 0.95 },
    ],
  });
  bathroom.build();
  group.add(bathroom.group);
  for (const c of bathroom.colliders) collision.addBox(c.minX, c.maxX, c.minZ, c.maxZ, c.y0, c.y1, 'interior-wall');

  // ---------------------------------------------------------------- furniture
  // Unit A (player)
  buildBed(group, m, -12.25, -3.6);
  buildDesk(group, m, -10.2, -4.8, 1.2, 0.6, 0.74);
  buildChair(group, m, -10.2, -4.35, Math.PI);
  buildWardrobe(group, m, -8.75, -3.9, 2.0, 0.6);
  buildBookshelf(group, m, -12.2, -5.0, 0.8, 1.4, 0.35);
  const fan = buildFan(group, m, -11.9, -2.55, 0.42);
  buildRug(group, m, -10.8, -3.4, 1.9, 1.35);
  buildPoster(group, m, -8.46, -2.75, 0.4, 0.55, '#b98d63', Math.PI / 2);
  buildPoster(group, m, -12.46, -2.9, 0.34, 0.46, '#7f9b84');
  buildWallClock(group, m, -8.46, -3.65, Math.PI / 2);
  buildLaptop(group, m, -10.2, -4.72, Math.PI);
  buildPhone(group, m, -9.8, -4.72, 0);
  buildShelf(group, m, -11.4, -4.85, 0.7, 2);
  const deskLamp = addSphere(group, 0.055, 10, m.paintedMaterial(0xfff0cf, 0.95), -10.75, 0.78, -4.78);
  deskLamp.material.emissive = new THREE.Color(0xffd9a0);
  deskLamp.material.emissiveIntensity = 0.8;

  // Unit B (Dimas)
  buildBed(group, m, -6.4, -3.6);
  buildDesk(group, m, -5.8, -4.8, 1.0, 0.55, 0.74);
  buildChair(group, m, -5.8, -4.3, Math.PI);
  buildBookshelf(group, m, -7.9, -5.0, 0.7, 1.3, 0.3);
  buildPoster(group, m, -8.46, -2.8, 0.34, 0.46, '#8a7a9a', Math.PI / 2);
  buildShelf(group, m, -7.2, -4.9, 0.6, 2);

  // Unit C
  buildBed(group, m, 3.4, -3.6);
  buildDesk(group, m, 2.9, -4.8, 1.0, 0.55, 0.74);
  buildChair(group, m, 2.9, -4.3, Math.PI);
  buildBookshelf(group, m, 1.9, -5.0, 0.7, 1.3, 0.3);

  // Kitchen
  const counterTop = m.paintedMaterial(0xe6e0d4, 0.85);
  addBox(group, 0.5, 0.05, 3.0, counterTop, 12.15, 0.9, -0.3);
  addBox(group, 0.5, 0.86, 3.0, m.woodMaterial(0x9c7a52, 0.7), 12.15, 0.43, -0.3);
  for (let z = -1.5; z <= 0.9; z += 0.6) {
    addBox(group, 0.02, 0.86, 0.03, m.metalMaterial(0xb8b4aa, 0.4), 11.95, 0.43, z);
  }
  addBox(group, 0.9, 0.03, 0.08, m.metalMaterial(0xcfc9bd, 0.5), 11.9, 1.9, 0.3);
  buildSink(group, m, 12.15, -0.6);
  buildStove(group, m, 12.15, 0.55);
  buildFridge(group, m, 11.1, 0.75);
  buildTable(group, m, 9.7, -0.2, 0.45);
  buildStool(group, m, 9.15, -0.2, 0.45);
  buildStool(group, m, 10.25, -0.2, 0.45);
  buildWaterDispenser(group, m, 8.4, 0.8);
  buildKettle(group, m, 11.95, 0.15);
  addBox(group, 0.18, 0.2, 0.12, m.paintedMaterial(0x8d7a5f, 0.9), 11.95, 1.95, -1.0);
  addBox(group, 0.18, 0.2, 0.12, m.paintedMaterial(0x8d7a5f, 0.9), 11.95, 1.95, -0.2);
  const trash = addCylinder(group, 0.14, 0.16, 0.34, 16, m.paintedMaterial(0x5f6660, 0.9), 12.05, 0.17, 0.95);
  trash.rotation.z = 0.02;

  // Bathroom
  buildShower(group, m, 1.25, -1.25);
  buildToilet(group, m, 2.55, -1.25);
  buildSink(group, m, 1.25, 0.55);
  buildMirror(group, m, 1.25, -1.78, 0.46, 0.62);

  // Corridor details
  buildShoeRack(group, m, -2.55, -1.35);
  buildNoticeboard(group, m, 2.6, 1.18, 1.0, 0.7, Math.PI);
  addCylinder(group, 0.05, 0.05, 0.34, 10, m.metalMaterial(0x9a9a9c, 0.5), -1.0, 0.17, 1.0);
  const umbrella = addCylinder(group, 0.06, 0.07, 0.5, 10, m.paintedMaterial(0x7a5a44, 0.9), -1.0, 0.4, 1.0);
  umbrella.rotation.z = 0.18;
  buildLightFixture(group, m, -10.0, -0.3, 2.8);
  buildLightFixture(group, m, -3.0, -0.3, 2.8);
  buildLightFixture(group, m, 4.0, -0.3, 2.8);
  buildLightFixture(group, m, 11.0, -0.3, 2.8);
  buildLightFixture(group, m, -10.2, -3.5, 2.7);
  buildLightFixture(group, m, 11.4, 0.4, 2.8);
  buildLightFixture(group, m, 2.4, 0.5, 2.6);
  for (const [lx, lz] of [[-10.0, -0.3], [-3.0, -0.3], [4.0, -0.3], [11.0, -0.3], [-10.2, -3.5], [11.4, 0.4], [2.4, 0.5]]) {
    interiorLight(group, lx, 2.62, lz, 16);
  }

  // Entrance
  const doorFrameMat = m.woodMaterial(0x6f5136, 0.85);
  addBox(group, 0.08, 2.3, 0.12, doorFrameMat, -2.24, 1.15, -5.14);
  addBox(group, 0.08, 2.3, 0.12, doorFrameMat, -0.36, 1.15, -5.14);
  addBox(group, 1.88, 0.08, 0.12, doorFrameMat, -1.3, 2.26, -5.14);
  const glassDoor = m.glassMaterial();
  const leafA = addBox(group, 0.86, 2.15, 0.06, glassDoor, -2.18, 1.08, -5.1);
  leafA.rotation.y = -Math.PI / 2.05;
  const leafB = addBox(group, 0.86, 2.15, 0.06, glassDoor, -0.42, 1.08, -5.1);
  leafB.rotation.y = Math.PI / 2.05;
  addBox(group, 1.8, 0.28, 0.05, glassDoor, -1.3, 2.42, -5.1);
  // Steps
  addBox(group, 2.0, 0.16, 1.2, m.concreteMaterial(0xb5aea2, 0.95), -1.3, -0.08, -5.35);
  addBox(group, 2.0, 0.16, 1.2, m.concreteMaterial(0xb5aea2, 0.95), -1.3, -0.24, -5.55);
  // Door light
  const porchLight = new THREE.PointLight(0xffd9a4, 26, 10, 2);
  porchLight.position.set(-1.3, 2.5, -5.05);
  group.add(porchLight);
  addSphere(group, 0.07, 12, m.paintedMaterial(0xfff0cf, 0.95), -1.3, 2.42, -5.12).material.emissive = new THREE.Color(0xffd9a0);

  // Signage
  const signTex = labelTexture('KOST SERI KENANGA', { width: 768, height: 160, background: '#efe2c8', foreground: '#4a3826', font: 'bold 74px Georgia, serif', border: '#a98d63' });
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), signMat);
  sign.position.set(-1.3, 2.62, -5.21);
  group.add(sign);
  const roomSign = signPlane(group, '3A', 0.36, 0.2, { width: 256, height: 128, background: '#f3ead9', foreground: '#5a4632', font: 'bold 72px Georgia, serif' }, -9.62, 1.35, -1.81, 0);
  doors['unit-a'] = roomSign;
  signPlane(group, '3B', 0.36, 0.2, { width: 256, height: 128, background: '#f3ead9', foreground: '#5a4632', font: 'bold 72px Georgia, serif' }, -6.42, 1.35, -1.81, 0);
  signPlane(group, '3C', 0.36, 0.2, { width: 256, height: 128, background: '#f3ead9', foreground: '#5a4632', font: 'bold 72px Georgia, serif' }, 2.62, 1.35, -1.81, 0);
  // Drainpipes
  for (const px of [-13.15, 13.15]) {
    addCylinder(group, 0.06, 0.06, 3.2, 10, m.metalMaterial(0xb8b4aa, 0.5), px, 1.6, -5.1);
    addCylinder(group, 0.06, 0.06, 3.2, 10, m.metalMaterial(0xb8b4aa, 0.5), px, 1.6, 5.0);
  }
  // AC units under windows
  for (const [ax, az] of [[-10.2, -5.05], [-6.4, -5.05], [3.2, -5.05]]) {
    addBox(group, 0.72, 0.28, 0.3, m.paintedMaterial(0xd9d4c8, 0.9), ax, 1.25, az);
    addCylinder(group, 0.06, 0.06, 0.24, 10, m.metalMaterial(0xb8b4aa, 0.5), ax, 1.39, az + 0.08);
  }
  // Potted plants near entrance
  for (const [px, pz, flip] of [[-3.2, -5.1, 0], [2.9, -5.1, Math.PI]] as const) {
    addCylinder(group, 0.13, 0.16, 0.18, 12, m.paintedMaterial(0xa4714f, 0.9), px, 0.09, pz);
    for (let i = 0; i < 4; i++) {
      const leaf = addSphere(group, 0.16, 10, m.foliageMaterial(0x5f7d52), px + Math.cos(i * 2.1 + flip) * 0.12, 0.34 + Math.sin(i) * 0.05, pz + Math.sin(i * 2.1 + flip) * 0.12);
      leaf.scale.set(0.8, 1.1, 0.8);
    }
  }

  // ---------------------------------------------------------------- interactables
  const add = (id: string, label: string, prompt: string, x: number, z: number, radius: number, action: string, payload?: unknown) => {
    const proxy = createProxy(radius, id);
    proxy.position.set(x, 0.9, z);
    specs.push({ id, label, prompt, position: new THREE.Vector3(x, 0, z), radius, action, payload, proxy });
  };
  add('bed', 'Bed', 'E · Sleep', -12.25, -3.6, 1.1, 'sleep');
  add('desk', 'Study desk', 'E · Work', -10.2, -4.8, 0.8, 'work');
  add('laptop', 'Laptop', 'E · Work', -10.2, -4.72, 0.7, 'work');
  add('phone', 'Smartphone', 'E · Open phone', -9.8, -4.72, 0.55, 'phone');
  add('wardrobe', 'Wardrobe', 'E · Inspect', -8.75, -3.9, 0.7, 'inspect', { kind: 'wardrobe' });
  add('bookshelf', 'Bookshelf', 'E · Inspect', -12.2, -5.0, 0.6, 'inspect', { kind: 'bookshelf' });
  add('fan', 'Standing fan', 'E · Toggle fan', -11.9, -2.55, 0.55, 'fan');
  add('window', 'Window', 'E · Look outside', -10.2, -5.05, 0.7, 'inspect', { kind: 'window' });
  add('shower', 'Shower', 'E · Shower', 1.25, -1.25, 0.7, 'shower');
  add('kitchen', 'Kitchen counter', 'E · Kitchen', 11.6, -0.4, 0.8, 'kitchen');
  add('fridge', 'Fridge', 'E · Check fridge', 11.1, 0.75, 0.6, 'fridge');
  add('water', 'Water dispenser', 'E · Drink water', 8.4, 0.8, 0.55, 'water');
  add('kettle', 'Kettle', 'E · Brew coffee', 11.95, 0.15, 0.45, 'kettle');

  return { group, interactables: specs, doors };
}
