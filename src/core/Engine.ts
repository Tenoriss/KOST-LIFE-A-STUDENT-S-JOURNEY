import * as THREE from 'three';

export type GraphicsPreset = 'low' | 'medium' | 'high';

export type SkyPhase = 'night' | 'dawn' | 'morning' | 'midday' | 'afternoon' | 'sunset';

const DEG = Math.PI / 180;

export class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);

  readonly hemi: THREE.HemisphereLight;
  readonly sun: THREE.DirectionalLight;
  readonly moon: THREE.DirectionalLight;
  readonly fill: THREE.DirectionalLight;
  readonly ambient: THREE.AmbientLight;

  private preset: GraphicsPreset = 'high';
  private focus = new THREE.Vector3(0, 0, 0);
  private targetPosition = new THREE.Vector3(0, 22, 22);
  private azimuth = 36 * DEG;
  private elevation = 38 * DEG;
  private orbitDistance = 30;
  private viewHeight = 24;
  private targetViewHeight = 24;

  private current: {
    sunIntensity: number;
    sunColor: THREE.Color;
    hemiIntensity: number;
    hemiSky: THREE.Color;
    hemiGround: THREE.Color;
    ambientIntensity: number;
    fogColor: THREE.Color;
    background: THREE.Color;
    moonIntensity: number;
    exposure: number;
    windowGlow: number;
  };

  private readonly skyColors = new THREE.Color();
  private readonly sunColorTmp = new THREE.Color();
  weatherSun = 1;
  weatherHemi = 1;

  readonly stars: THREE.Points;
  private readonly starMaterial: THREE.PointsMaterial;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setSize(1, 1);

    this.hemi = new THREE.HemisphereLight(0xdce8f2, 0x9d8d7c, 0.55);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffe2bd, 2.0);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 120;
    this.sun.shadow.camera.left = -34;
    this.sun.shadow.camera.right = 34;
    this.sun.shadow.camera.top = 34;
    this.sun.shadow.camera.bottom = -34;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.moon = new THREE.DirectionalLight(0x9fb8e0, 0.5);
    this.scene.add(this.moon);

    this.fill = new THREE.DirectionalLight(0xbfd4e8, 0.25);
    this.fill.position.set(-30, 12, -20);
    this.scene.add(this.fill);

    this.ambient = new THREE.AmbientLight(0xffffff, 0.18);
    this.scene.add(this.ambient);

    // Camera
    this.camera.position.copy(this.targetPosition);
    this.camera.up.set(0, 0, -1);
    this.camera.lookAt(0, 0, 0);
    this.camera.zoom = 2 / this.viewHeight;
    this.camera.near = 0.1;
    this.camera.far = 400;

    // Stars
    const starCount = 260;
    const positions = new Float32Array(starCount * 3);
    const rng = mulberry32(1337);
    for (let i = 0; i < starCount; i++) {
      const u = rng() * 2 - 1;
      const theta = rng() * Math.PI * 2;
      const r = 110;
      positions[i * 3] = Math.sqrt(1 - u * u) * Math.cos(theta) * r;
      positions[i * 3 + 1] = Math.abs(u) * r * 1.35;
      positions[i * 3 + 2] = Math.sqrt(1 - u * u) * Math.sin(theta) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.starMaterial = new THREE.PointsMaterial({
      color: 0xdbe7ff,
      size: 1.1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.stars = new THREE.Points(starGeo, this.starMaterial);
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);

    this.current = {
      sunIntensity: 1.8,
      sunColor: new THREE.Color(0xffe4c2),
      hemiIntensity: 0.7,
      hemiSky: new THREE.Color(0xdbe7f2),
      hemiGround: new THREE.Color(0x9c8b79),
      ambientIntensity: 0.3,
      fogColor: new THREE.Color(0xd6e2ec),
      background: new THREE.Color(0xcfe0ec),
      moonIntensity: 0,
      exposure: 1.05,
      windowGlow: 0,
    };
    this.scene.fog = new THREE.Fog(this.current.fogColor.getHex(), 24, 78);
    this.applyTimeOfDay(7);
  }

  setPreset(preset: GraphicsPreset) {
    this.preset = preset;
    const shadowMap = preset === 'low' ? 512 : preset === 'medium' ? 1024 : 2048;
    this.sun.shadow.mapSize.set(shadowMap, shadowMap);
    const dpr = preset === 'low' ? 1 : preset === 'medium' ? 1.25 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dpr));
    if (preset === 'low') {
      this.renderer.shadowMap.autoUpdate = false;
    } else {
      this.renderer.shadowMap.autoUpdate = true;
    }
  }

  get graphicsPreset(): GraphicsPreset {
    return this.preset;
  }

  setFocus(x: number, z: number) {
    this.focus.set(x, 0, z);
  }

  setOrbit(azimuthRadians: number, elevationRadians: number, distance: number) {
    this.azimuth = THREE.MathUtils.clamp(azimuthRadians, 18 * DEG, 58 * DEG);
    this.elevation = THREE.MathUtils.clamp(elevationRadians, 24 * DEG, 52 * DEG);
    this.orbitDistance = THREE.MathUtils.clamp(distance, 14, 60);
    this.recomputeTargetPosition();
  }

  zoomBy(factor: number) {
    this.targetViewHeight = THREE.MathUtils.clamp(this.targetViewHeight * factor, 9, 52);
  }

  get viewHeightMeters() {
    return this.viewHeight;
  }

  applyTimeOfDay(hour: number) {
    const h = ((hour % 24) + 24) % 24;
    const dayProgress = THREE.MathUtils.clamp((h - 6) / 12, 0, 1);
    const elevation = Math.sin(dayProgress * Math.PI) * 1.22;
    const azimuth = THREE.MathUtils.lerp(34 * DEG, 146 * DEG, dayProgress);
    const sunHeight = Math.sin(elevation);
    const dayFactor = smoothstep(-0.16, 0.1, sunHeight);
    const warmth = THREE.MathUtils.clamp(1 - Math.abs(sunHeight) * 5.2, 0, 1);

    const sunPos = new THREE.Vector3(
      Math.cos(elevation) * Math.sin(azimuth) * 140,
      Math.max(Math.sin(elevation), -0.15) * 140,
      Math.cos(elevation) * Math.cos(azimuth) * 140,
    );
    this.sun.position.copy(sunPos);
    this.sun.target.position.set(0, 0, 0);
    this.sun.target.updateMatrixWorld(true);

    // Moon roughly opposite the sun, visible after dusk.
    const moonAz = azimuth + Math.PI;
    const moonEl = Math.max(0.18, Math.sin(elevation + 0.6));
    this.moon.position.set(
      Math.cos(moonEl) * Math.sin(moonAz) * 120,
      Math.sin(moonEl) * 120,
      Math.cos(moonEl) * Math.cos(moonAz) * 120,
    );

    const skyDay = new THREE.Color(0xd9e6f1);
    const skyWarm = new THREE.Color(0xf3b98f);
    const skyNight = new THREE.Color(0x16203a);
    this.skyColors.copy(skyDay).lerp(skyWarm, warmth * 0.85);
    this.skyColors.lerp(skyNight, (1 - dayFactor) * 0.95);

    const groundDay = new THREE.Color(0xa2917c);
    const groundNight = new THREE.Color(0x1a2233);

    this.targetLighting = {
      sunIntensity: (dayFactor * 2.35 + 0.02) * this.weatherSun,
      sunColor: new THREE.Color(0xffd9a8).lerp(new THREE.Color(0xff9f6e), warmth),
      hemiIntensity: (0.16 + dayFactor * 0.62) * this.weatherHemi,
      hemiSky: this.skyColors.clone(),
      hemiGround: groundDay.clone().lerp(groundNight, 1 - dayFactor),
      ambientIntensity: 0.05 + dayFactor * 0.24,
      fogColor: this.skyColors.clone(),
      background: this.skyColors.clone(),
      moonIntensity: (1 - dayFactor) * 0.55,
      exposure: 1.05 + warmth * 0.12,
      windowGlow: 1 - dayFactor,
    };
    this.skyPhase = phaseForHour(h);
  }

  private targetLighting: {
    sunIntensity: number;
    sunColor: THREE.Color;
    hemiIntensity: number;
    hemiSky: THREE.Color;
    hemiGround: THREE.Color;
    ambientIntensity: number;
    fogColor: THREE.Color;
    background: THREE.Color;
    moonIntensity: number;
    exposure: number;
    windowGlow: number;
  } | null = null;

  private skyPhase: SkyPhase = 'morning';

  get phase(): SkyPhase {
    return this.skyPhase;
  }

  updateLighting(dt: number) {
    if (!this.targetLighting) return;
    const t = this.targetLighting;
    const k = 1 - Math.exp(-dt * 2.2);
    const c = this.current;
    c.sunIntensity = THREE.MathUtils.lerp(c.sunIntensity, t.sunIntensity, k);
    c.sunColor.lerp(t.sunColor, k);
    c.hemiIntensity = THREE.MathUtils.lerp(c.hemiIntensity, t.hemiIntensity, k);
    c.hemiSky.lerp(t.hemiSky, k);
    c.hemiGround.lerp(t.hemiGround, k);
    c.ambientIntensity = THREE.MathUtils.lerp(c.ambientIntensity, t.ambientIntensity, k);
    c.fogColor.lerp(t.fogColor, k);
    c.background.lerp(t.background, k);
    c.moonIntensity = THREE.MathUtils.lerp(c.moonIntensity, t.moonIntensity, k);
    c.exposure = THREE.MathUtils.lerp(c.exposure, t.exposure, k);
    c.windowGlow = THREE.MathUtils.lerp(c.windowGlow, t.windowGlow, k);

    this.sun.intensity = c.sunIntensity;
    this.sun.color.copy(c.sunColor);
    this.hemi.intensity = c.hemiIntensity;
    this.hemi.color.copy(c.hemiSky);
    this.hemi.groundColor.copy(c.hemiGround);
    this.ambient.intensity = c.ambientIntensity;
    this.moon.intensity = c.moonIntensity;
    this.fill.intensity = c.ambientIntensity * 1.1;
    this.renderer.toneMappingExposure = c.exposure;
    (this.scene.fog as THREE.Fog).color.copy(c.fogColor);
    this.scene.background = c.background;
    this.starMaterial.opacity = THREE.MathUtils.clamp((1 - c.sunIntensity / 1.2) * 1.1, 0, 0.95);
  }

  get windowGlow() {
    return this.current.windowGlow;
  }

  updateCamera(dt: number) {
    this.recomputeTargetPosition();
    const k = 1 - Math.exp(-dt * 7);
    this.targetPosition.lerp(this.camera.position, 1 - k);
    this.viewHeight = THREE.MathUtils.lerp(this.viewHeight, this.targetViewHeight, k);
    this.camera.zoom = 2 / this.viewHeight;
    this.camera.lookAt(this.focus);
    this.camera.updateProjectionMatrix();
  }

  private recomputeTargetPosition() {
    const dir = new THREE.Vector3(
      Math.sin(this.azimuth) * Math.cos(this.elevation),
      Math.sin(this.elevation),
      Math.cos(this.azimuth) * Math.cos(this.elevation),
    ).normalize();
    this.targetPosition.copy(this.focus).addScaledVector(dir, this.orbitDistance);
  }

  getRay(clientX: number, clientY: number, rect: DOMRect) {
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, this.camera);
    return raycaster;
  }

  screenToWorld(clientX: number, clientY: number, rect: DOMRect, y = 0) {
    const ray = this.getRay(clientX, clientY, rect);
    const point = new THREE.Vector3();
    if (ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), point)) {
      return point;
    }
    return null;
  }

  dispose() {
    this.renderer.dispose();
  }
}

export function smoothstep(edge0: number, edge1: number, x: number) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function phaseForHour(hour: number): SkyPhase {
  if (hour < 5.5) return 'night';
  if (hour < 7.5) return 'dawn';
  if (hour < 11) return 'morning';
  if (hour < 14) return 'midday';
  if (hour < 17) return 'afternoon';
  if (hour < 19.5) return 'sunset';
  return 'night';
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
