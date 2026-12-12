import * as THREE from 'three';

/**
 * Lightweight rain particles. Positions are animated on the CPU (a few thousand
 * points is cheap) and the effect fades with the weather state.
 */
export class Weather {
  readonly points: THREE.Points;
  private material: THREE.PointsMaterial;
  private positions: Float32Array;
  private readonly speed = 42;
  private readonly height = 34;
  private readonly area = 46;
  private rain = 0;

  constructor(scene: THREE.Scene) {
    const count = 1800;
    const positions = new Float32Array(count * 3);
    const rng = mulberry32(77);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rng() - 0.5) * this.area * 2;
      positions[i * 3 + 1] = rng() * this.height;
      positions[i * 3 + 2] = (rng() - 0.5) * this.area * 2;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.positions = positions;
    this.material = new THREE.PointsMaterial({
      color: 0xb9cfe2,
      size: 0.09,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    scene.add(this.points);
  }

  setRain(amount: number) {
    this.rain = Math.max(0, Math.min(1, amount));
    this.material.opacity = this.rain * 0.5;
    this.points.visible = this.rain > 0.02;
  }

  get intensity() {
    return this.rain;
  }

  update(dt: number) {
    if (this.rain <= 0.02) return;
    for (let i = 0; i < this.positions.length / 3; i++) {
      this.positions[i * 3 + 1] -= this.speed * dt * (0.6 + (i % 5) * 0.1);
      if (this.positions[i * 3 + 1] < -1) {
        this.positions[i * 3 + 1] = this.height + 1;
      }
    }
    (this.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
