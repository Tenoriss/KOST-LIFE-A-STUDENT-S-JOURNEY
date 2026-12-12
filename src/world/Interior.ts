import * as THREE from 'three';
import type { MaterialFactory } from './Materials';
import { hash2 } from './Materials';
import { addBox, addBoxY, addCylinder, addSphere, addPlane, contactShadow, labelTexture } from './WorldKit';

/* ------------------------------------------------------------------ */
/* Furniture                                                          */
/* ------------------------------------------------------------------ */

export function buildBed(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, lengthAlongZ = true) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const wood = m.woodMaterial(0x7a5a3d, 0.7);
  const dark = m.woodMaterial(0x5b412b, 0.75);
  const fabric = m.fabricMaterial(0xb9a88f);
  const mattress = m.fabricMaterial(0xe3dccd);
  const frameH = 0.34;
  // frame
  addBoxY(group, 1.1, frameH, 2.0, wood, 0, frameH / 2, 0);
  // headboard
  addBoxY(group, 1.1, 0.62, 0.12, dark, 0, 0.34 + 0.31, -1.02);
  // mattress
  addBoxY(group, 1.02, 0.22, 1.9, mattress, 0, frameH + 0.11, 0);
  // blanket
  const blanket = addBoxY(group, 1.0, 0.16, 1.2, fabric, 0, frameH + 0.3, 0.35);
  blanket.rotation.x = 0.04;
  // pillow
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.5), mattress);
  pillow.position.set(0, frameH + 0.32, -0.68);
  pillow.rotation.x = -0.06;
  group.add(pillow);
  contactShadow(group, 1.35, 0.5);
  return group;
}

export function buildDesk(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, width = 1.2, depth = 0.6, height = 0.74) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const wood = m.woodMaterial(0x8a6744, 0.7);
  const dark = m.woodMaterial(0x6a4d33, 0.8);
  addBoxY(group, width, 0.05, depth, wood, 0, height - 0.025, 0);
  addBoxY(group, 0.05, height - 0.05, depth, dark, -width / 2 + 0.05, (height - 0.05) / 2, -0.02);
  addBoxY(group, 0.05, height - 0.05, depth, dark, width / 2 - 0.05, (height - 0.05) / 2, -0.02);
  addBoxY(group, 0.05, 0.35, depth * 0.5, dark, -width / 2 + 0.05, 0.175, -depth / 2 + 0.02);
  addBoxY(group, 0.05, 0.35, depth * 0.5, dark, width / 2 - 0.05, 0.175, -depth / 2 + 0.02);
  contactShadow(group, 0.9, 0.45);
  return group;
}

export function buildChair(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, ry = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = ry;
  parent.add(group);
  const fabric = m.fabricMaterial(0x9d8a72);
  const metal = m.metalMaterial(0x9a9a9c, 0.45);
  addBoxY(group, 0.42, 0.46, 0.44, fabric, 0, 0.23, -0.18);
  addBoxY(group, 0.42, 0.04, 0.44, fabric, 0, 0.48, -0.18);
  const back = addBoxY(group, 0.4, 0.46, 0.05, fabric, 0, 0.23, -0.4);
  back.rotation.x = 0.12;
  addCylinder(group, 0.022, 0.022, 0.46, 8, metal, -0.18, 0.23, -0.16);
  addCylinder(group, 0.022, 0.022, 0.46, 8, metal, 0.18, 0.23, -0.16);
  addCylinder(group, 0.022, 0.022, 0.46, 8, metal, -0.18, 0.23, 0.16);
  addCylinder(group, 0.022, 0.022, 0.46, 8, metal, 0.18, 0.23, 0.16);
  contactShadow(group, 0.45, 0.35);
  return group;
}

export function buildWardrobe(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, width = 2.0, depth = 0.6) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const wood = m.woodMaterial(0x9c7a52, 0.7);
  const dark = m.woodMaterial(0x5b412b, 0.8);
  addBoxY(group, width, 2.0, depth, wood, 0, 1.0, 0);
  addBoxY(group, 0.05, 2.0, depth, m.metalMaterial(0x8e8e90, 0.5), -width / 2 + 0.05, 1.0, 0);
  addBoxY(group, 0.05, 2.0, depth, m.metalMaterial(0x8e8e90, 0.5), width / 2 - 0.05, 1.0, 0);
  const handle = addCylinder(group, 0.012, 0.012, 0.3, 6, m.metalMaterial(0xcfc9bd, 0.4), 0, 0.95, depth / 2 + 0.012);
  handle.rotation.x = Math.PI / 2;
  addBoxY(group, width + 0.02, 0.03, depth + 0.02, dark, 0, 2.015, 0);
  contactShadow(group, width * 0.55, 0.5);
  return group;
}

export function buildBookshelf(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, width = 0.8, height = 1.4, depth = 0.35) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const wood = m.woodMaterial(0x7d5c3d, 0.75);
  addBoxY(group, width, height, depth, wood, 0, height / 2, 0);
  const shelves = 3;
  for (let i = 1; i < shelves; i++) {
    addBoxY(group, width - 0.04, 0.025, depth, wood, 0, (height / shelves) * i, 0);
  }
  const colors = [0xb4543f, 0x4f6d52, 0xd0a34e, 0x5b6f8a, 0x8a5a44, 0x6d6a8a];
  for (let s = 0; s < shelves; s++) {
    const count = 3 + Math.floor(hash2(s, 4, 3) * 3);
    for (let b = 0; b < count; b++) {
      const bw = 0.05 + hash2(b, s, 5) * 0.03;
      const bh = 0.16 + hash2(b, s + 3, 6) * 0.12;
      const bx = -width / 2 + 0.12 + b * 0.09;
      const by = (height / shelves) * s + 0.08 + bh / 2;
      const book = addBoxY(group, bw, bh, depth - 0.08, m.paintedMaterial(colors[b % colors.length], 0.8), bx, by, 0.02);
      book.rotation.z = (hash2(b, s, 7) - 0.5) * 0.12;
    }
  }
  contactShadow(group, width * 0.6, 0.45);
  return group;
}

export function buildFan(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, radius = 0.42) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const metal = m.metalMaterial(0x9a9a9c, 0.5);
  addCylinder(group, 0.035, 0.06, 0.5, 10, metal, 0, 0.25, 0);
  addBoxY(group, 0.34, 0.03, 0.12, metal, 0, 0.5, 0);
  const head = new THREE.Group();
  head.position.y = 0.5;
  group.add(head);
  addCylinder(group, 0.04, 0.05, 0.36, 10, metal, 0, 0.68, 0);
  const cage = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.98, 18, 10, true), m.metalMaterial(0x8e8e90, 0.55));
  cage.scale.y = 0.62;
  cage.position.y = 0.68;
  head.add(cage);
  const blades = new THREE.Group();
  blades.position.y = 0.68;
  for (let i = 0; i < 3; i++) {
    const blade = addBoxY(blades, radius * 0.86, 0.02, 0.16, m.paintedMaterial(0xc9bda9, 0.9), 0, 0, 0);
    blade.rotation.y = (i * Math.PI * 2) / 3;
  }
  head.add(blades);
  return { group, blades };
}

export function buildLaptop(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, ry = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = ry;
  parent.add(group);
  const dark = m.metalMaterial(0x4a4a50, 0.35);
  addBoxY(group, 0.36, 0.025, 0.25, dark, 0, 0.012, 0);
  const screen = addBoxY(group, 0.33, 0.2, 0.025, dark, 0, 0.22, -0.12);
  screen.rotation.x = -0.12;
  const panel = addBoxY(group, 0.29, 0.17, 0.01, m.paintedMaterial(0x2d3a44, 0.6), 0, 0.225, -0.135);
  panel.rotation.x = -0.12;
  panel.userData.screen = true;
  addBoxY(group, 0.16, 0.01, 0.02, m.metalMaterial(0xbdb8ae, 0.4), 0, 0.018, 0.1);
  return group;
}

export function buildPhone(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, ry = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = ry;
  parent.add(group);
  const body = m.metalMaterial(0x2f3338, 0.3);
  addBoxY(group, 0.16, 0.009, 0.085, body, 0, 0.012, 0);
  addBoxY(group, 0.145, 0.002, 0.07, m.paintedMaterial(0x1b2733, 0.5), 0, 0.017, 0.003);
  return group;
}

export function buildRug(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, w: number, d: number) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const tex = labelTexture('', { width: 128, height: 128, background: '#a98d6c' });
  const material = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  const mesh = addPlane(group, w, d, material, 0, 0.008, 0);
  mesh.receiveShadow = true;
  return group;
}

export function buildPoster(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, w = 0.42, h = 0.56, hue = '#c9a87a', ry = 0) {
  const texture = labelTexture('', { width: 128, height: 160, background: hue });
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(x, 1.18, z);
  mesh.rotation.y = ry;
  parent.add(mesh);
  return mesh;
}

export function buildWallClock(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, ry = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = ry;
  parent.add(group);
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 20),
    m.paintedMaterial(0xf2e9d8, 0.9),
  );
  face.position.z = 0.005;
  group.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.012, 8, 20), m.metalMaterial(0x8d8d90, 0.4));
  group.add(rim);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.1, 0.006), m.metalMaterial(0x4a4a4e, 0.3));
  hand.position.y = 0.05;
  group.add(hand);
  return group;
}

export function buildShelf(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, w = 0.9, levels = 3) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const wood = m.woodMaterial(0x7d5c3d, 0.8);
  addBoxY(group, 0.04, 1.9, 0.2, wood, -w / 2 + 0.02, 0.95, 0);
  addBoxY(group, 0.04, 1.9, 0.2, wood, w / 2 - 0.02, 0.95, 0);
  for (let i = 1; i <= levels; i++) {
    addBoxY(group, w, 0.03, 0.25, wood, 0, (1.9 / levels) * i, 0);
  }
  return group;
}

export function buildKettle(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const metal = m.metalMaterial(0xc9c6bd, 0.35);
  addCylinder(group, 0.09, 0.075, 0.18, 14, metal, 0, 0.09, 0);
  addBoxY(group, 0.05, 0.16, 0.05, metal, 0.09, 0.16, 0);
  addCylinder(group, 0.012, 0.012, 0.08, 8, metal, 0, 0.18, 0);
  return group;
}

export function buildWaterDispenser(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const white = m.paintedMaterial(0xe8e4d8, 0.85);
  addBoxY(group, 0.34, 0.46, 0.34, white, 0, 0.23, 0);
  addBoxY(group, 0.28, 0.16, 0.28, m.paintedMaterial(0xc9d6d2, 0.8), 0, 0.44, 0);
  addCylinder(group, 0.02, 0.02, 0.06, 8, m.metalMaterial(0x9a9a9c, 0.5), 0, 0.36, 0.16);
  const bottle = addCylinder(group, 0.09, 0.1, 0.16, 14, m.glassMaterial(), 0, 0.52, 0);
  bottle.material = m.glassMaterial();
  return group;
}

export function buildFridge(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const white = m.paintedMaterial(0xe9e5db, 0.8);
  addBoxY(group, 0.62, 1.55, 0.62, white, 0, 0.775, 0);
  addBoxY(group, 0.62, 0.02, 0.62, m.metalMaterial(0xb8b4aa, 0.4), 0, 1.53, 0);
  addBoxY(group, 0.03, 0.5, 0.03, m.metalMaterial(0x9a9a9c, 0.5), -0.28, 1.25, 0.32);
  addBoxY(group, 0.03, 0.5, 0.03, m.metalMaterial(0x9a9a9c, 0.5), -0.28, 0.4, 0.32);
  return group;
}

export function buildSink(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const counter = m.paintedMaterial(0xe6e0d4, 0.85);
  addBoxY(group, 0.9, 0.06, 0.5, counter, 0, 0.9, 0);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.08, 20), m.tileMaterial(0xf0ebe0));
  basin.position.set(0, 0.92, 0);
  group.add(basin);
  const tap = m.metalMaterial(0xb9b6ad, 0.4);
  addCylinder(group, 0.012, 0.012, 0.12, 8, tap, 0.06, 1.02, 0);
  const spout = addCylinder(group, 0.012, 0.012, 0.1, 8, tap, 0.06, 1.08, 0.06);
  spout.rotation.z = -0.5;
  return group;
}

export function buildStove(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const body = m.paintedMaterial(0x565b60, 0.8);
  addBoxY(group, 0.6, 0.86, 0.6, body, 0, 0.43, 0);
  for (let i = 0; i < 2; i++) {
    const burner = addCylinder(group, 0.075, 0.075, 0.02, 16, m.metalMaterial(0x3f4247, 0.5), (i - 0.5) * 0.24, 0.87, 0);
    const pan = addCylinder(group, 0.1, 0.1, 0.05, 14, m.metalMaterial(0x4a4a4e, 0.35), (i - 0.5) * 0.24, 0.9, 0);
  }
  addBoxY(group, 0.5, 0.02, 0.03, m.metalMaterial(0xcfc9bd, 0.4), 0, 0.86, 0.3);
  return group;
}

export function buildTable(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, radius = 0.45) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const wood = m.woodMaterial(0x93714c, 0.75);
  const top = addCylinder(group, radius, radius, 0.05, 18, wood, 0, 0.72, 0);
  top.rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    addCylinder(group, 0.022, 0.022, 0.72, 8, m.metalMaterial(0x8d8d90, 0.5), Math.cos(angle) * radius * 0.7, 0.36, Math.sin(angle) * radius * 0.7);
  }
  contactShadow(group, radius, 0.45);
  return group;
}

export function buildStool(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, height = 0.45) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const wood = m.woodMaterial(0x8a6744, 0.75);
  addCylinder(group, 0.16, 0.16, 0.05, 16, wood, 0, height, 0);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    addCylinder(group, 0.02, 0.02, height, 8, m.metalMaterial(0x8d8d90, 0.5), Math.cos(angle) * 0.12, height / 2, Math.sin(angle) * 0.12);
  }
  return group;
}

export function buildToilet(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, ry = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = ry;
  parent.add(group);
  const ceramic = m.paintedMaterial(0xf2eee6, 0.9);
  const tank = addBoxY(group, 0.38, 0.44, 0.2, ceramic, 0, 0.55, -0.32);
  tank.rotation.x = -0.06;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 14, Math.PI, 0, Math.PI * 1.15, false), ceramic);
  bowl.position.set(0, 0.22, -0.16);
  bowl.scale.set(1, 0.6, 1.1);
  group.add(bowl);
  const seat = addBoxY(group, 0.34, 0.03, 0.16, m.paintedMaterial(0xe6e1d6, 0.9), 0, 0.26, -0.18);
  seat.rotation.x = 0.08;
  return group;
}

export function buildShower(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const metal = m.metalMaterial(0xb9b6ad, 0.4);
  addCylinder(group, 0.015, 0.015, 0.16, 8, metal, 0, 0.08, -0.18);
  const head = addCylinder(group, 0.07, 0.07, 0.02, 12, metal, 0, 0.18, -0.18);
  head.rotation.x = Math.PI / 2;
  addBoxY(group, 0.5, 0.02, 0.06, m.tileMaterial(0xe6dfd1), 0, 0.01, 0);
  return group;
}

export function buildMirror(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, w = 0.5, h = 0.7) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.03, h, w), m.woodMaterial(0x8a6744, 0.8));
  frame.position.z = 0.015;
  group.add(frame);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, h - 0.06), m.glassMaterial());
  glass.position.z = 0.03;
  group.add(glass);
  return group;
}

export function buildNoticeboard(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, w = 1.1, h = 0.75, ry = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = ry;
  parent.add(group);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, w), m.woodMaterial(0x8a6744, 0.8));
  frame.position.z = 0.02;
  group.add(frame);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.08), m.fabricMaterial(0x8d7a5f));
  board.position.z = 0.045;
  group.add(board);
  for (let i = 0; i < 4; i++) {
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.22), m.paintedMaterial(0xf3ecd9, 0.95));
    paper.position.set(-w / 2 + 0.15 + (i % 2) * 0.22, -h / 2 + 0.12 + Math.floor(i / 2) * 0.26, 0.055);
    paper.rotation.y = (hash2(i, 1, 11) - 0.5) * 0.06;
    group.add(paper);
  }
  return group;
}

export function buildShoeRack(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  parent.add(group);
  const wood = m.woodMaterial(0x7d5c3d, 0.8);
  for (let i = 0; i < 2; i++) {
    addBoxY(group, 0.8, 0.03, 0.3, wood, 0, 0.2 + i * 0.22, 0);
    addBoxY(group, 0.03, 0.44 + i * 0.22, 0.3, wood, -0.4, 0.22 + i * 0.22, 0);
  }
  return group;
}

export function buildLightFixture(parent: THREE.Object3D, m: MaterialFactory, x: number, z: number, ceilingHeight = 2.8) {
  const group = new THREE.Group();
  group.position.set(x, ceilingHeight - 0.06, z);
  parent.add(group);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 0.08, 16), m.paintedMaterial(0xe9e2d2, 0.9));
  shade.position.y = -0.05;
  group.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), m.paintedMaterial(0xfff3cf, 0.95));
  bulb.position.y = -0.12;
  bulb.material.emissive = new THREE.Color(0xffd9a0);
  bulb.material.emissiveIntensity = 0.9;
  group.add(bulb);
  return group;
}
