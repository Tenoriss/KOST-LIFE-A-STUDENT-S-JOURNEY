import * as THREE from 'three';
import type { Engine } from '../core/Engine';

/* ------------------------------------------------------------------ */
/* Deterministic noise helpers                                        */
/* ------------------------------------------------------------------ */

export function hash2(x: number, y: number, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise(x: number, y: number, seed = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, u), THREE.MathUtils.lerp(c, d, u), v);
}

export function fbm(x: number, y: number, octaves = 4, seed = 0) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = x;
  let fy = y;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(fx, fy, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    fx *= 2.03;
    fy *= 2.01;
  }
  return sum / norm;
}

/* ------------------------------------------------------------------ */
/* Texture helpers                                                    */
/* ------------------------------------------------------------------ */

export interface TextureOptions {
  repeatX?: number;
  repeatY?: number;
  srgb?: boolean;
  anisotropy?: number;
}

export function canvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  options: TextureOptions = {},
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  texture.colorSpace = options.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = options.anisotropy ?? 4;
  texture.needsUpdate = true;
  return texture;
}

function noiseCanvas(
  size: number,
  fn: (x: number, y: number) => number,
  options: { gamma?: boolean } = {},
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(size, size);
  const data = image.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = fn(x, y);
      if (options.gamma) v = Math.pow(Math.max(0, v), 1 / 2.2);
      const c = Math.max(0, Math.min(255, Math.round(v * 255)));
      const i = (y * size + x) * 4;
      data[i] = c;
      data[i + 1] = c;
      data[i + 2] = c;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/* ------------------------------------------------------------------ */
/* Material factory                                                   */
/* ------------------------------------------------------------------ */

export interface StandardMaterialOptions {
  roughness?: number;
  metalness?: number;
  envMapIntensity?: number;
  map?: THREE.Texture | null;
  normalMap?: THREE.Texture | null;
  bumpMap?: THREE.Texture | null;
  bumpScale?: number;
  flatShading?: boolean;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  vertexColors?: boolean;
}

export class MaterialFactory {
  readonly renderer: THREE.WebGLRenderer;
  readonly envMap: THREE.Texture;
  private readonly cache = new Map<string, THREE.MeshStandardMaterial>();
  private readonly textures = new Map<string, THREE.Texture>();
  private readonly roughness = new Map<string, THREE.Texture>();

  readonly concrete: THREE.Texture;
  readonly concreteRoughness: THREE.Texture;
  readonly plaster: THREE.Texture;
  readonly plasterRoughness: THREE.Texture;
  readonly tile: THREE.Texture;
  readonly tileRoughness: THREE.Texture;
  readonly wood: THREE.Texture;
  readonly woodRoughness: THREE.Texture;
  readonly fabric: THREE.Texture;
  readonly fabricRoughness: THREE.Texture;
  readonly metal: THREE.Texture;
  readonly metalRoughness: THREE.Texture;
  readonly corrugated: THREE.Texture;
  readonly corrugatedRoughness: THREE.Texture;

  constructor(engine: Engine) {
    this.renderer = engine.renderer;

    const concrete = (base: number, seed: number, blotch: number) =>
      canvasTexture(512, (ctx, size) => {
        const image = ctx.createImageData(size, size);
        const data = image.data;
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const macro = fbm(x / size * 5.5, y / size * 5.5, 4, seed);
            const fine = hash2(x, y, seed + 3);
            const streak = Math.sin(y * 0.42 + macro * 2.4) * 1.2;
            let v = base + (macro - 0.5) * blotch + (fine - 0.5) * 16 + streak;
            if (hash2(x, y, seed + 11) > 0.9972) v -= 16;
            const i = (y * size + x) * 4;
            data[i] = v;
            data[i + 1] = v * 0.994;
            data[i + 2] = v * 0.972;
            data[i + 3] = 255;
          }
        }
        ctx.putImageData(image, 0, 0);
      }, { repeatX: 4, repeatY: 4 });

    this.concrete = concrete(188, 7, 26);
    this.concreteRoughness = noiseCanvas(256, (x, y) => 0.78 + (fbm(x / 256, y / 256, 3, 19) - 0.5) * 0.22);
    this.plaster = canvasTexture(512, (ctx, size) => {
      const image = ctx.createImageData(size, size);
      const data = image.data;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const macro = fbm(x / size * 4, y / size * 4, 3, 31);
          const fine = hash2(x, y, 41);
          let v = 214 + (macro - 0.5) * 12 + (fine - 0.5) * 10;
          if (hash2(x, y, 53) > 0.998) v -= 10;
          const i = (y * size + x) * 4;
          data[i] = v;
          data[i + 1] = v * 0.982;
          data[i + 2] = v * 0.94;
          data[i + 3] = 255;
        }
      }
      ctx.putImageData(image, 0, 0);
    }, { repeatX: 5, repeatY: 5 });
    this.plasterRoughness = noiseCanvas(256, (x, y) => 0.9 - fbm(x / 256, y / 256, 3, 37) * 0.08);

    // Ceramic floor tiles
    this.tile = canvasTexture(512, (ctx, size) => {
      const tiles = 8;
      const cell = size / tiles;
      ctx.fillStyle = '#cfc7b8';
      ctx.fillRect(0, 0, size, size);
      for (let ty = 0; ty < tiles; ty++) {
        for (let tx = 0; tx < tiles; tx++) {
          const jitter = (hash2(tx, ty, 71) - 0.5) * 7;
          const shade = 226 + jitter;
          ctx.fillStyle = `rgb(${shade + 4},${shade},${shade - 6})`;
          const inset = 2.2;
          ctx.fillRect(tx * cell + inset, ty * cell + inset, cell - inset * 2, cell - inset * 2);
          ctx.strokeStyle = 'rgba(120,112,102,0.28)';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx * cell + inset, ty * cell + inset, cell - inset * 2, cell - inset * 2);
          // faint glaze variation
          const g = ctx.createRadialGradient(tx * cell + cell * 0.3, ty * cell + cell * 0.25, 1, tx * cell + cell * 0.5, ty * cell + cell * 0.5, cell * 0.8);
          g.addColorStop(0, 'rgba(255,255,255,0.16)');
          g.addColorStop(1, 'rgba(140,132,120,0.06)');
          ctx.fillStyle = g;
          ctx.fillRect(tx * cell, ty * cell, cell, cell);
        }
      }
      for (let i = 0; i < 900; i++) {
        const x = hash2(i, 3, 9) * size;
        const y = hash2(i, 7, 9) * size;
        ctx.fillStyle = `rgba(90,84,76,${0.05 + hash2(i, 13, 9) * 0.1})`;
        ctx.fillRect(x, y, 1 + hash2(i, 17, 9) * 1.5, 1);
      }
    }, { repeatX: 6, repeatY: 6 });
    this.tileRoughness = noiseCanvas(256, (x, y) => 0.62 + fbm(x / 256, y / 256, 3, 61) * 0.16);

    // Wood planks
    this.wood = canvasTexture(512, (ctx, size) => {
      const planks = 8;
      const cell = size / planks;
      for (let p = 0; p < planks; p++) {
        const base = 152 + hash2(p, 5, 83) * 26;
        const grad = ctx.createLinearGradient(p * cell, 0, (p + 1) * cell, 0);
        grad.addColorStop(0, `rgb(${base + 12},${base + 6},${base - 2})`);
        grad.addColorStop(0.5, `rgb(${base + 4},${base},${base - 12})`);
        grad.addColorStop(1, `rgb(${base + 10},${base + 4},${base - 6})`);
        ctx.fillStyle = grad;
        ctx.fillRect(p * cell, 0, cell + 1, size);
        ctx.strokeStyle = 'rgba(70,52,36,0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(p * cell, 0);
        ctx.lineTo(p * cell, size);
        ctx.stroke();
        // grain
        for (let g = 0; g < 16; g++) {
          const y = hash2(p, g, 83) * size;
          ctx.strokeStyle = `rgba(80,58,40,${0.06 + hash2(g, p, 83) * 0.14})`;
          ctx.lineWidth = 0.7 + hash2(p, g, 89) * 0.8;
          ctx.beginPath();
          ctx.moveTo(0, y);
          for (let x = 0; x <= size; x += 32) {
            ctx.lineTo(x, y + Math.sin((x / size) * Math.PI * 3 + g) * (2 + g * 0.4));
          }
          ctx.stroke();
        }
        if (hash2(p, 2, 83) > 0.72) {
          const kx = p * cell + cell * (0.35 + hash2(p, 9, 83) * 0.3);
          const ky = hash2(p, 11, 83) * size;
          ctx.fillStyle = 'rgba(60,42,28,0.35)';
          ctx.beginPath();
          ctx.ellipse(kx, ky, cell * 0.13, cell * 0.35, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }, { repeatX: 5, repeatY: 1 });
    this.woodRoughness = noiseCanvas(256, (x, y) => 0.55 + (fbm(x / 256, y / 256, 3, 91) - 0.5) * 0.2);

    // Woven fabric
    this.fabric = canvasTexture(256, (ctx, size) => {
      const image = ctx.createImageData(size, size);
      const data = image.data;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const warp = Math.sin((x / size) * Math.PI * 2 * 48) * 0.5 + 0.5;
          const weft = Math.sin((y / size) * Math.PI * 2 * 48) * 0.5 + 0.5;
          const weave = (warp * weft) * 0.16;
          const fine = (hash2(x, y, 113) - 0.5) * 12;
          const v = 196 + weave * 40 + fine;
          const i = (y * size + x) * 4;
          data[i] = v * 0.98;
          data[i + 1] = v * 0.95;
          data[i + 2] = v * 0.9;
          data[i + 3] = 255;
        }
      }
      ctx.putImageData(image, 0, 0);
    }, { repeatX: 6, repeatY: 6 });
    this.fabricRoughness = noiseCanvas(128, (x, y) => 0.92 + (hash2(x, y, 121) - 0.5) * 0.06);

    // Brushed metal
    this.metal = canvasTexture(512, (ctx, size) => {
      const image = ctx.createImageData(size, size);
      const data = image.data;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const line = Math.sin(y * 0.9) * 0.5 + 0.5;
          const fine = hash2(x, y, 131);
          let v = 176 + line * 12 + (fine - 0.5) * 16;
          const i = (y * size + x) * 4;
          data[i] = v;
          data[i + 1] = v * 0.99;
          data[i + 2] = v * 0.96;
          data[i + 3] = 255;
        }
      }
      ctx.putImageData(image, 0, 0);
    }, { repeatX: 8, repeatY: 1 });
    this.metalRoughness = noiseCanvas(256, (x, y) => 0.32 + (fbm(x / 256, y / 256, 3, 141) - 0.5) * 0.18);

    // Corrugated sheet
    this.corrugated = canvasTexture(512, (ctx, size) => {
      const ridges = 24;
      const cell = size / ridges;
      for (let i = 0; i < ridges; i++) {
        const shade = 158 + Math.sin((i / ridges) * Math.PI) * 18 + hash2(i, 3, 161) * 8;
        ctx.fillStyle = `rgb(${shade + 6},${shade + 2},${shade - 4})`;
        ctx.fillRect(i * cell, 0, cell + 1, size);
      }
      for (let i = 0; i < ridges; i++) {
        ctx.fillStyle = 'rgba(52,44,36,0.28)';
        ctx.fillRect(i * cell, 0, 1.4, size);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(i * cell + 1.4, 0, 1, size);
      }
      for (let i = 0; i < 700; i++) {
        const x = hash2(i, 1, 161) * size;
        const y = hash2(i, 2, 161) * size;
        ctx.fillStyle = `rgba(60,54,46,${0.05 + hash2(i, 3, 161) * 0.12})`;
        ctx.fillRect(x, y, 1 + hash2(i, 4, 161) * 2, 1);
      }
    }, { repeatX: 6, repeatY: 1 });
    this.corrugatedRoughness = noiseCanvas(256, (x, y) => 0.5 + (fbm(x / 256, y / 256, 3, 173) - 0.5) * 0.16);

    this.envMap = this.buildEnvironment();
    this.windowMaterial = this.glassMaterial();
  }

  private buildEnvironment(): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#b9d3ee');
    grad.addColorStop(0.42, '#dce8f1');
    grad.addColorStop(0.62, '#eef0ea');
    grad.addColorStop(0.72, '#cfc7b9');
    grad.addColorStop(1, '#9d9384');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);
    const rng = mulberry32(2026);
    for (let i = 0; i < 90; i++) {
      const x = rng() * 1024;
      const y = rng() * 300;
      const r = 40 + rng() * 120;
      const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
      cloud.addColorStop(0, `rgba(255,255,255,${0.05 + rng() * 0.08})`);
      cloud.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = cloud;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const result = pmrem.fromEquirectangular(texture);
    texture.dispose();
    pmrem.dispose();
    result.texture.generateMipmaps = true;
    return result.texture;
  }

  standard(color: THREE.ColorRepresentation, options: StandardMaterialOptions = {}): THREE.MeshStandardMaterial {
    const key = `${color}|${options.roughness ?? 0.8}|${options.metalness ?? 0}|${options.envMapIntensity ?? 0}|${options.flatShading ? 'flat' : ''}|${options.emissive ?? ''}|${options.emissiveIntensity ?? 0}|${options.vertexColors ? 'vc' : ''}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: options.roughness ?? 0.8,
      metalness: options.metalness ?? 0,
      envMap: options.metalness && options.metalness > 0 ? this.envMap : null,
      envMapIntensity: options.envMapIntensity ?? 1,
      map: options.map ?? null,
      normalMap: options.normalMap ?? null,
      bumpMap: options.bumpMap ?? null,
      bumpScale: options.bumpScale ?? 0.02,
      flatShading: options.flatShading ?? false,
      emissive: options.emissive ?? 0x000000,
      emissiveIntensity: options.emissiveIntensity ?? 0,
      vertexColors: options.vertexColors ?? false,
    });
    this.cache.set(key, material);
    return material;
  }

  concreteMaterial(tint = 0xbfb6a7, roughness = 0.9) {
    return this.standard(tint, { roughness, map: this.concrete, bumpMap: this.concrete, bumpScale: 0.03 });
  }

  plasterMaterial(tint = 0xe2d8c4) {
    return this.standard(tint, { roughness: 0.92, map: this.plaster, bumpMap: this.plaster, bumpScale: 0.02 });
  }

  tileMaterial(tint = 0xded6c7) {
    return this.standard(tint, { roughness: 0.68, map: this.tile, bumpMap: this.tileRoughness, bumpScale: 0.01 });
  }

  woodMaterial(tint = 0x8a6a49, roughness = 0.72) {
    return this.standard(tint, { roughness, map: this.wood, bumpMap: this.woodRoughness, bumpScale: 0.02 });
  }

  fabricMaterial(tint = 0xb8a992) {
    return this.standard(tint, { roughness: 0.95, map: this.fabric });
  }

  metalMaterial(tint = 0x8d8f92, roughness = 0.34) {
    return this.standard(tint, { roughness, metalness: 0.7, envMapIntensity: 0.9, map: this.metal, bumpMap: this.metalRoughness, bumpScale: 0.03 });
  }

  paintedMaterial(tint: THREE.ColorRepresentation, roughness = 0.86) {
    return this.standard(tint, { roughness });
  }

  glassMaterial() {
    return this.standard(0x33465a, {
      roughness: 0.08,
      metalness: 0.18,
      envMapIntensity: 1.4,
      emissive: 0xffcf9a,
      emissiveIntensity: 0.05,
    });
  }

  foliageMaterial(tint = 0x54704a) {
    return this.standard(tint, { roughness: 0.92, flatShading: false });
  }

  leafLitMaterial() {
    return this.standard(0x6f8f5f, { roughness: 0.85 });
  }

  waterMaterial() {
    return this.standard(0x3c5a63, { roughness: 0.12, metalness: 0.1, envMapIntensity: 1.2 });
  }

  /** Shared emissive material used for windows; glow is driven by Engine.windowGlow. */
  windowMaterial: THREE.MeshStandardMaterial;

  setWindowGlow(glow: number) {
    const g = THREE.MathUtils.clamp(glow, 0, 1);
    this.windowMaterial.emissiveIntensity = 0.08 + g * 1.5;
  }
}

export function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
