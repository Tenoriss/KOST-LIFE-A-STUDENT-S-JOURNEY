import * as THREE from 'three';
import type { MaterialFactory } from './Materials';
import { CollisionWorld, type BoxCollider } from './Collision';

/* ------------------------------------------------------------------ */
/* Small helpers                                                      */
/* ------------------------------------------------------------------ */

const boxGeometryCache = new Map<string, THREE.BoxGeometry>();

export function boxGeometry(w: number, h: number, d: number): THREE.BoxGeometry {
  const key = `${round(w)},${round(h)},${round(d)}`;
  let geo = boxGeometryCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    boxGeometryCache.set(key, geo);
  }
  return geo;
}

function round(v: number) {
  return Math.round(v * 1000) / 1000;
}

export interface MeshOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
  name?: string;
  renderOrder?: number;
}

export function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  options: MeshOptions = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(boxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = options.castShadow ?? true;
  mesh.receiveShadow = options.receiveShadow ?? true;
  mesh.name = options.name ?? 'box';
  mesh.renderOrder = options.renderOrder ?? 0;
  parent.add(mesh);
  return mesh;
}

export function addBoxY(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  ry = 0,
  options: MeshOptions = {},
): THREE.Mesh {
  const mesh = addBox(parent, w, h, d, material, x, y, z, options);
  mesh.rotation.y = ry;
  return mesh;
}

export function addCylinder(
  parent: THREE.Object3D,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  segments: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  options: MeshOptions = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = options.castShadow ?? true;
  mesh.receiveShadow = options.receiveShadow ?? true;
  mesh.name = options.name ?? 'cylinder';
  parent.add(mesh);
  return mesh;
}

export function addSphere(
  parent: THREE.Object3D,
  radius: number,
  segments: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  options: MeshOptions = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, Math.max(4, Math.round(segments * 0.6))), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = options.castShadow ?? true;
  mesh.receiveShadow = options.receiveShadow ?? true;
  mesh.name = options.name ?? 'sphere';
  parent.add(mesh);
  return mesh;
}

export function addPlane(
  parent: THREE.Object3D,
  w: number,
  h: number,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  ry = 0,
  options: MeshOptions = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.rotation.y = ry;
  mesh.position.set(x, y, z);
  mesh.castShadow = options.castShadow ?? false;
  mesh.receiveShadow = options.receiveShadow ?? false;
  mesh.name = options.name ?? 'plane';
  parent.add(mesh);
  return mesh;
}

export function addInstanced(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  transforms: Array<{ position: THREE.Vector3; rotationY?: number; scale?: THREE.Vector3 }>,
  colors?: THREE.Color[],
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, transforms.length));
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0);
  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    const scale = t.scale ?? new THREE.Vector3(1, 1, 1);
    matrix.compose(t.position, quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rotationY ?? 0), scale);
    mesh.setMatrixAt(i, matrix);
    if (colors && colors[i]) {
      mesh.setColorAt(i, colors[i]);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (colors && colors.length) {
    mesh.instanceColor.needsUpdate = true;
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'instanced';
  parent.add(mesh);
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Contact shadows                                                    */
/* ------------------------------------------------------------------ */

let contactTexture: THREE.CanvasTexture | null = null;

function getContactTexture() {
  if (contactTexture) return contactTexture;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(38,30,22,0.55)');
  grad.addColorStop(0.45, 'rgba(38,30,22,0.28)');
  grad.addColorStop(1, 'rgba(38,30,22,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  contactTexture = new THREE.CanvasTexture(canvas);
  contactTexture.colorSpace = THREE.NoColorSpace;
  return contactTexture;
}

export function contactShadow(parent: THREE.Object3D, radius: number, opacity = 0.55) {
  const material = new THREE.MeshBasicMaterial({
    map: getContactTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.MultiplyBlending,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.004;
  mesh.renderOrder = 1;
  parent.add(mesh);
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Room construction                                                  */
/* ------------------------------------------------------------------ */

export type WallName = 'north' | 'south' | 'east' | 'west';

export interface Opening {
  wall: WallName;
  offset: number;
  width: number;
  kind: 'door' | 'window' | 'passage';
  sill?: number;
  closed?: boolean;
}

export interface RoomOptions {
  floorMaterial: THREE.Material;
  wallMaterial: THREE.Material;
  ceilingMaterial?: THREE.Material;
  baseboardMaterial?: THREE.Material;
  openings?: Opening[];
  skylight?: boolean;
  windowMaterial?: THREE.Material;
}

interface WallSpec {
  name: WallName;
  start: number;
  length: number;
  thickness: number;
  isX: boolean;
}

export class RoomBuilder {
  readonly group = new THREE.Group();
  readonly colliders: BoxCollider[] = [];
  private readonly x1: number;
  private readonly z1: number;
  private readonly x2: number;
  private readonly z2: number;
  private readonly height: number;
  private readonly thickness = 0.18;

  constructor(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    height: number,
    private readonly options: RoomOptions,
  ) {
    this.x1 = Math.min(x1, x2);
    this.x2 = Math.max(x1, x2);
    this.z1 = Math.min(z1, z2);
    this.z2 = Math.max(z1, z2);
    this.height = height;
  }

  build() {
    const w = this.x2 - this.x1;
    const d = this.z2 - this.z1;
    const cx = (this.x1 + this.x2) / 2;
    const cz = (this.z1 + this.z2) / 2;
    const t = this.thickness;

    // Floor slab (top surface at y = 0)
    addBox(this.group, w, 0.14, d, this.options.floorMaterial, cx, -0.07, cz, {
      castShadow: false,
      name: 'floor',
    });
    this.colliders.push({ minX: this.x1, maxX: this.x2, minZ: this.z1, maxZ: this.z2, y0: -1, y1: 0 });

    // Ceiling
    const ceilingMat = this.options.ceilingMaterial ?? this.options.wallMaterial;
    addBox(this.group, w, 0.1, d, ceilingMat, cx, this.height - 0.05, cz, {
      castShadow: false,
      name: 'ceiling',
    });

    const walls: WallSpec[] = [
      { name: 'north', start: this.x1, length: w, thickness: t, isX: true },
      { name: 'south', start: this.x1, length: w, thickness: t, isX: true },
      { name: 'west', start: this.z1, length: d, thickness: t, isX: false },
      { name: 'east', start: this.z1, length: d, thickness: t, isX: false },
    ];

    for (const wall of walls) {
      const openings = (this.options.openings ?? [])
        .filter((o) => o.wall === wall.name)
        .sort((a, b) => a.offset - b.offset);

      let cursor = 0;
      for (const opening of openings) {
        const start = opening.offset - opening.width / 2;
        const end = opening.offset + opening.width / 2;
        if (start > cursor + 0.05) this.buildWallSegment(wall, cursor, start);
        cursor = Math.max(cursor, end);
      }
      if (cursor < wall.length - 0.05) this.buildWallSegment(wall, cursor, wall.length);

      for (const opening of openings) {
        if (opening.kind === 'door') this.buildDoor(wall, opening);
        else this.buildWindow(wall, opening);
      }
    }

    // Baseboards
    const baseMat = this.options.baseboardMaterial ?? this.options.wallMaterial;
    const baseH = 0.05;
    addBox(this.group, w, baseH, 0.03, baseMat, cx, baseH / 2, this.z1 + t + 0.015, { castShadow: false });
    addBox(this.group, w, baseH, 0.03, baseMat, cx, baseH / 2, this.z2 - t - 0.015, { castShadow: false });
    addBox(this.group, 0.03, baseH, d, baseMat, this.x1 + t + 0.015, baseH / 2, cz, { castShadow: false });
    addBox(this.group, 0.03, baseH, d, baseMat, this.x2 - t - 0.015, baseH / 2, cz, { castShadow: false });

    return this;
  }

  private buildWallSegment(wall: WallSpec, from: number, to: number) {
    const length = to - from;
    if (length <= 0.02) return;
    const offset = from + length / 2;
    if (wall.isX) {
      const z = wall.name === 'north' ? this.z1 + wall.thickness / 2 : this.z2 - wall.thickness / 2;
      addBox(this.group, length, this.height, wall.thickness, this.options.wallMaterial, wall.start + offset, this.height / 2, z, {
        name: `wall-${wall.name}`,
      });
    } else {
      const x = wall.name === 'west' ? this.x1 + wall.thickness / 2 : this.x2 - wall.thickness / 2;
      addBox(this.group, wall.thickness, this.height, length, this.options.wallMaterial, x, this.height / 2, wall.start + offset, {
        name: `wall-${wall.name}`,
      });
    }
    this.colliders.push({
      minX: wall.isX ? wall.start + from : wall.name === 'west' ? this.x1 : this.x2 - wall.thickness,
      maxX: wall.isX ? wall.start + to : wall.name === 'west' ? this.x1 + wall.thickness : this.x2,
      minZ: wall.isX ? (wall.name === 'north' ? this.z1 : this.z2 - wall.thickness) : wall.start + from,
      maxZ: wall.isX ? (wall.name === 'north' ? this.z1 + wall.thickness : this.z2) : wall.start + to,
      y0: 0,
      y1: this.height,
    });
  }

  private openingCollider(wall: WallSpec, opening: Opening) {
    // Replaced below; kept for readability of the wall builder.
    this.colliders.push({
      minX: wall.isX ? wall.start + opening.offset - opening.width / 2 : this.x1,
      maxX: wall.isX ? wall.start + opening.offset + opening.width / 2 : this.x2,
      minZ: wall.isX ? (wall.name === 'north' ? this.z1 : this.z2) : wall.start + opening.offset - opening.width / 2,
      maxZ: wall.isX ? (wall.name === 'north' ? this.z1 + this.thickness : this.z2) : wall.start + opening.offset + opening.width / 2,
      y0: 0,
      y1: this.height,
    });
  }

  private buildDoor(wall: WallSpec, opening: Opening) {
    const half = opening.width / 2;
    const start = opening.offset - half;
    const end = opening.offset + half;
    if (wall.isX) {
      const zFace = wall.name === 'north' ? this.z1 + this.thickness : this.z2 - this.thickness;
      const hx = wall.start + start;
      // Door leaf, hinged at the left jamb and swung open into the room.
      const leaf = addBox(
        this.group,
        0.055,
        this.height - 0.05,
        opening.width,
        this.options.wallMaterial,
        hx + 0.055,
        (this.height - 0.05) / 2,
        zFace + 0.04,
        { castShadow: true },
      );
      leaf.rotation.y = opening.closed ? 0 : -Math.PI / 2.15;
      addBox(this.group, 0.06, this.height, 0.09, this.options.wallMaterial, hx, this.height / 2, zFace + 0.03);
      addBox(this.group, 0.06, this.height, 0.09, this.options.wallMaterial, hx + opening.width - 0.06, this.height / 2, zFace + 0.03);
    } else {
      const xFace = wall.name === 'west' ? this.x1 + this.thickness : this.x2 - this.thickness;
      const hz = wall.start + start;
      const leaf = addBox(
        this.group,
        0.055,
        this.height - 0.05,
        opening.width,
        this.options.wallMaterial,
        xFace + 0.04,
        (this.height - 0.05) / 2,
        hz + 0.055,
      );
      leaf.rotation.y = opening.closed ? 0 : -Math.PI / 2.15;
      addBox(this.group, 0.09, this.height, 0.06, this.options.wallMaterial, xFace + 0.03, this.height / 2, hz);
      addBox(this.group, 0.09, this.height, 0.06, this.options.wallMaterial, xFace + 0.03, this.height / 2, hz + opening.width - 0.06);
    }
    this.openingCollider(wall, opening);
  }

  private buildWindow(wall: WallSpec, opening: Opening) {
    const half = opening.width / 2;
    const start = opening.offset - half;
    const sill = opening.sill ?? 0.95;
    const glassH = this.height - sill - 0.25;
    if (glassH <= 0.2) return;
    if (wall.isX) {
      const zFace = wall.name === 'north' ? this.z1 + this.thickness : this.z2 - this.thickness;
      const x = wall.start + opening.offset;
      // frame
      addBox(this.group, 0.06, glassH + 0.3, 0.1, this.options.wallMaterial, x - half + 0.03, sill + glassH / 2 + 0.15, zFace + 0.02);
      addBox(this.group, 0.06, glassH + 0.3, 0.1, this.options.wallMaterial, x + half - 0.03, sill + glassH / 2 + 0.15, zFace + 0.02);
      addBox(this.group, opening.width + 0.06, 0.07, 0.1, this.options.wallMaterial, x, sill + glassH + 0.16, zFace + 0.02);
      addBox(this.group, opening.width + 0.06, 0.07, 0.1, this.options.wallMaterial, x, sill - 0.02, zFace + 0.02);
      // glass
      const glass = addBox(this.group, opening.width - 0.06, glassH, 0.02, this.options.windowMaterial, x, sill + glassH / 2 + 0.02, zFace + 0.055);
      glass.renderOrder = 2;
      // sill
      addBox(this.group, opening.width + 0.14, 0.05, 0.16, this.options.floorMaterial, x, sill - 0.03, zFace + 0.08);
    } else {
      const xFace = wall.name === 'west' ? this.x1 + this.thickness : this.x2 - this.thickness;
      const z = wall.start + opening.offset;
      addBox(this.group, 0.1, glassH + 0.3, 0.06, this.options.wallMaterial, xFace + 0.02, sill + glassH / 2 + 0.15, z - half + 0.03);
      addBox(this.group, 0.1, glassH + 0.3, 0.06, this.options.wallMaterial, xFace + 0.02, sill + glassH / 2 + 0.15, z + half - 0.03);
      addBox(this.group, 0.1, 0.07, opening.width + 0.06, this.options.wallMaterial, xFace + 0.02, sill + glassH + 0.16, z);
      addBox(this.group, 0.1, 0.07, opening.width + 0.06, this.options.wallMaterial, xFace + 0.02, sill - 0.02, z);
      const glass = addBox(this.group, 0.02, glassH, opening.width - 0.06, this.options.windowMaterial, xFace + 0.055, sill + glassH / 2 + 0.02, z);
      glass.renderOrder = 2;
      addBox(this.group, 0.16, 0.05, opening.width + 0.14, this.options.floorMaterial, xFace + 0.08, sill - 0.03, z);
    }
    this.openingCollider(wall, opening);
  }
}

export function roof(
  parent: THREE.Object3D,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  y: number,
  material: THREE.Material,
  options: { parapet?: boolean; parapetHeight?: number; overhang?: number } = {},
) {
  const overhang = options.overhang ?? 0.15;
  addBox(parent, x2 - x1 + overhang * 2, 0.14, z2 - z1 + overhang * 2, material, (x1 + x2) / 2, y - 0.07, (z1 + z2) / 2, {
    castShadow: true,
    name: 'roof',
  });
  if (options.parapet) {
    const ph = options.parapetHeight ?? 0.35;
    addBox(parent, x2 - x1 + 0.04, ph, 0.24, material, (x1 + x2) / 2, y + ph / 2, z1 + 0.02);
    addBox(parent, x2 - x1 + 0.04, ph, 0.24, material, (x1 + x2) / 2, y + ph / 2, z2 - 0.02);
    addBox(parent, 0.24, ph, z2 - z1 + 0.04, material, x1 + 0.02, y + ph / 2, (z1 + z2) / 2);
    addBox(parent, 0.24, ph, z2 - z1 + 0.04, material, x2 - 0.02, y + ph / 2, (z1 + z2) / 2);
  }
}

export function addColliderBox(world: CollisionWorld, minX: number, maxX: number, minZ: number, maxZ: number, y0 = 0, y1 = Infinity, kind = '') {
  world.addBox(minX, maxX, minZ, maxZ, y0, y1, kind);
}


/* ------------------------------------------------------------------ */
/* Signage                                                            */
/* ------------------------------------------------------------------ */

export interface LabelOptions {
  width?: number;
  height?: number;
  background?: string;
  foreground?: string;
  font?: string;
  align?: 'left' | 'center';
  border?: string;
}

export function labelTexture(text: string, options: LabelOptions = {}): THREE.CanvasTexture {
  const width = options.width ?? 512;
  const height = options.height ?? 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = options.background ?? '#efe3cd';
  ctx.fillRect(0, 0, width, height);
  if (options.border) {
    ctx.strokeStyle = options.border;
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, width - 16, height - 16);
  }
  ctx.fillStyle = options.foreground ?? '#4a3a28';
  ctx.font = options.font ?? 'bold 46px Georgia, serif';
  ctx.textAlign = options.align ?? 'center';
  ctx.textBaseline = 'middle';
  const padding = options.align === 'center' ? 24 : 28;
  if (options.align === 'center') {
    ctx.fillText(text, width / 2, height / 2 + 2);
  } else {
    wrapText(ctx, text, padding, height / 2 - 10, width - padding * 2, 46);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const words = text.split(' ');
  let line = '';
  let cursorY = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cursorY);
}

export function signPlane(
  parent: THREE.Object3D,
  text: string,
  width: number,
  height: number,
  options: LabelOptions = {},
  x = 0,
  y = 0,
  z = 0,
  ry = 0,
): THREE.Mesh {
  const texture = labelTexture(text, options);
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.7,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  parent.add(mesh);
  return mesh;
}
