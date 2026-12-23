import * as THREE from 'three';
import { BotanicalTextureSet } from './botanicalTextures';
import { BouquetId } from '../data/bouquets';

// Deterministic PRNG for repeatable, harmonious floral arrangements
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * Builds a sculpted 3D botanical petal geometry pivoted at its base (0,0,0),
 * growing upward along +Y with curvature in Z.
 */
function createPetalGeo(opts: {
  width: number;
  length: number;
  cup: number;
  curl: number;
  ruffle?: number;
  tipPoint?: number;
  segX?: number;
  segY?: number;
}): THREE.BufferGeometry {
  const { width, length, cup, curl, ruffle = 0, tipPoint = 0, segX = 8, segY = 10 } = opts;
  const geo = new THREE.PlaneGeometry(1, 1, segX, segY);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2; // -1 .. 1
    const v = pos.getY(i) + 0.5; // 0 (base) .. 1 (tip)

    // Rounded teardrop / heart / pointed silhouette
    let profile: number;
    if (tipPoint > 0) {
      // Dahlia / pointed petal
      profile = Math.sin(Math.pow(v, 0.72) * Math.PI) * (1 - tipPoint * Math.pow(v, 2.2) * 0.45);
      profile = Math.max(0.06, profile);
    } else {
      // Broad rounded ranunculus / poppy / anemone petal
      profile = Math.sin(Math.pow(v, 0.58) * Math.PI * 0.96);
      profile = Math.max(0.08, profile * (0.28 + 0.78 * Math.pow(v, 0.35)));
    }

    const x = u * width * 0.5 * profile;
    const y = v * length;

    // Bowl cup across width + outward/inward curl along length + optional margin ruffle
    const crossCup = (1 - u * u) * -cup * Math.sin(v * Math.PI);
    const lengthCurl = -curl * Math.pow(v, 1.85);
    const edgeRuffle =
      ruffle > 0 ? Math.sin(u * Math.PI * 3.0 + v * 2.5) * ruffle * Math.pow(v, 1.5) * Math.abs(u) : 0;

    const z = crossCup + lengthCurl + edgeRuffle;
    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

function createLeafGeo(width: number, length: number, arch = 0.08, point = true): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, 5, 8);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2;
    const v = pos.getY(i) + 0.5;
    const profile = point
      ? Math.sin(Math.pow(v, 0.65) * Math.PI)
      : Math.sin(Math.pow(v, 0.55) * Math.PI * 0.96) * (0.7 + 0.3 * v);
    const x = u * width * 0.5 * Math.max(0.04, profile);
    const y = v * length;
    const z = -arch * v * v + Math.abs(u) * width * 0.08 * Math.sin(v * Math.PI);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export class BotanicalFactory {
  private geos: Record<string, THREE.BufferGeometry> = {};
  private matCache = new Map<string, THREE.Material>();
  private textures: BotanicalTextureSet;

  constructor(textures: BotanicalTextureSet) {
    this.textures = textures;
    this.geos.ranunc = createPetalGeo({ width: 0.25, length: 0.26, cup: 0.075, curl: -0.04, ruffle: 0.014 });
    this.geos.anemone = createPetalGeo({ width: 0.30, length: 0.32, cup: 0.045, curl: 0.03, ruffle: 0.012 });
    this.geos.dahlia = createPetalGeo({ width: 0.14, length: 0.31, cup: 0.042, curl: 0.055, tipPoint: 0.85, segX: 6, segY: 8 });
    this.geos.poppy = createPetalGeo({ width: 0.38, length: 0.31, cup: 0.088, curl: -0.01, ruffle: 0.032, segX: 10, segY: 10 });
    this.geos.hydrangea = createPetalGeo({ width: 0.115, length: 0.125, cup: 0.016, curl: 0.018, segX: 5, segY: 5 });
    this.geos.sweetpea = createPetalGeo({ width: 0.24, length: 0.24, cup: 0.035, curl: 0.05, ruffle: 0.045, segX: 9, segY: 8 });
    this.geos.lisianthus = createPetalGeo({ width: 0.19, length: 0.21, cup: 0.068, curl: -0.015, ruffle: 0.022 });
    this.geos.scabiosa = createPetalGeo({ width: 0.13, length: 0.18, cup: 0.018, curl: 0.025, ruffle: 0.025, segX: 6, segY: 6 });
    this.geos.leafPoint = createLeafGeo(0.16, 0.36, 0.09, true);
    this.geos.leafRound = createLeafGeo(0.19, 0.21, 0.03, false);
    this.geos.leafNarrow = createLeafGeo(0.08, 0.30, 0.06, true);
    this.geos.eye = new THREE.SphereGeometry(0.115, 18, 12);
    this.geos.eye.scale(1, 0.56, 1);
    this.geos.stamen = new THREE.SphereGeometry(0.014, 6, 6);
    this.geos.billyBall = new THREE.IcosahedronGeometry(0.082, 2);
    this.geos.stemSeg = new THREE.CylinderGeometry(0.013, 0.017, 1.0, 6);
    this.geos.stemSeg.translate(0, 0.5, 0);
  }

  getPetalGeo(name: string): THREE.BufferGeometry {
    return this.geos[name] ?? this.geos.ranunc;
  }

  private petalMat(hex: string, opts?: { roughness?: number; poppy?: boolean; sheenColor?: string; opacity?: number }): THREE.MeshPhysicalMaterial {
    const key = `${hex}_${opts?.roughness ?? 0.62}_${opts?.poppy ? 1 : 0}_${opts?.opacity ?? 1}`;
    const cached = this.matCache.get(key);
    if (cached) return cached as THREE.MeshPhysicalMaterial;

    const base = new THREE.Color(hex);
    const sheenColor = opts?.sheenColor ? new THREE.Color(opts.sheenColor) : base.clone().offsetHSL(0, -0.05, 0.18);
    const mat = new THREE.MeshPhysicalMaterial({
      color: base,
      map: this.textures.petalSheenMap,
      bumpMap: opts?.poppy ? this.textures.poppyCrinkleBump : this.textures.petalVeinBump,
      bumpScale: opts?.poppy ? 0.016 : 0.008,
      roughness: opts?.roughness ?? (opts?.poppy ? 0.55 : 0.64),
      metalness: 0.0,
      sheen: opts?.poppy ? 0.4 : 0.72,
      sheenRoughness: opts?.poppy ? 0.6 : 0.52,
      sheenColor,
      side: THREE.DoubleSide,
      transparent: (opts?.opacity ?? 1) < 1,
      opacity: opts?.opacity ?? 1,
    });
    this.matCache.set(key, mat);
    return mat;
  }

  private simpleMat(hex: string, roughness = 0.78): THREE.MeshStandardMaterial {
    const key = `std_${hex}_${roughness}`;
    const cached = this.matCache.get(key);
    if (cached) return cached as THREE.MeshStandardMaterial;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    this.matCache.set(key, mat);
    return mat;
  }

  private anemoneEyeMat(): THREE.MeshStandardMaterial {
    const key = 'anemone_eye';
    const cached = this.matCache.get(key);
    if (cached) return cached as THREE.MeshStandardMaterial;
    const mat = new THREE.MeshStandardMaterial({
      map: this.textures.anemoneEyeMap,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.matCache.set(key, mat);
    return mat;
  }

  /**
   * Builds a hero Scarlet Ranunculus (also used in the dramatic preloader bloom!).
   * Returns petals[] so the preloader can animate each petal spiraling into place.
   */
  buildRanunculus(
    seed: number,
    scale = 1.0,
    colors = ['#6e0d12', '#9d1719', '#c22622', '#d63e30'],
    petalCount = 42,
  ): { group: THREE.Group; petals: THREE.Mesh[] } {
    const rng = mulberry32(seed);
    const group = new THREE.Group();
    const petals: THREE.Mesh[] = [];
    const mats = colors.map((c) => this.petalMat(c, { roughness: 0.56 }));

    // Tiny velvet center eye
    const center = new THREE.Mesh(this.geos.eye, this.simpleMat('#1b1214', 0.9));
    center.scale.set(0.38, 0.42, 0.38);
    center.position.y = 0.02;
    group.add(center);

    for (let i = 0; i < petalCount; i++) {
      const t = i / (petalCount - 1); // 0 (center) -> 1 (outer)
      const angle = i * GOLDEN_ANGLE + (rng() - 0.5) * 0.08;
      const matIdx = Math.min(mats.length - 1, Math.floor(t * mats.length * 0.99));

      const holder = new THREE.Group();
      holder.rotation.y = angle;

      const petal = new THREE.Mesh(this.geos.ranunc, mats[matIdx]);
      // Inner petals stand tight & upright; outer petals flare open like a teacup rose
      const tilt = 0.14 + Math.pow(t, 0.78) * 1.18 + (rng() - 0.5) * 0.08;
      const rad = 0.022 + Math.pow(t, 0.85) * 0.15;
      const sc = 0.42 + Math.pow(t, 0.72) * 0.86;
      petal.position.set(0, -0.01 + (1 - t) * 0.025, rad);
      petal.rotation.x = tilt;
      petal.rotation.z = (rng() - 0.5) * 0.12;
      petal.scale.set(sc * (0.95 + rng() * 0.16), sc * (0.92 + rng() * 0.18), sc);

      holder.add(petal);
      group.add(holder);
      petals.push(petal);
    }

    group.scale.setScalar(scale);
    return { group, petals };
  }

  buildAnemone(seed: number, scale = 1.0, petalColors = ['#c72420', '#b21918']): THREE.Group {
    const rng = mulberry32(seed);
    const group = new THREE.Group();
    const mats = petalColors.map((c) => this.petalMat(c, { roughness: 0.58 }));

    const eye = new THREE.Mesh(this.geos.eye, this.anemoneEyeMat());
    eye.position.y = 0.03;
    group.add(eye);

    // Subtle stamen ring around the dark eye
    const stamenMat = this.simpleMat('#181a24', 0.95);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const dot = new THREE.Mesh(this.geos.stamen, stamenMat);
      dot.position.set(Math.cos(a) * 0.118, 0.048, Math.sin(a) * 0.118);
      dot.scale.setScalar(0.85 + rng() * 0.35);
      group.add(dot);
    }

    const count = 9;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const ring = i % 2;
      const holder = new THREE.Group();
      holder.rotation.y = a;
      const petal = new THREE.Mesh(this.geos.anemone, mats[i % mats.length]);
      petal.position.set(0, ring * 0.008, 0.068);
      petal.rotation.x = 1.24 - ring * 0.12 + (rng() - 0.5) * 0.1;
      const sc = 0.92 + rng() * 0.18;
      petal.scale.set(sc * 1.05, sc, sc);
      holder.add(petal);
      group.add(holder);
    }

    group.scale.setScalar(scale);
    return group;
  }

  buildDahlia(seed: number, scale = 1.0): THREE.Group {
    const rng = mulberry32(seed);
    const group = new THREE.Group();
    const colors = ['#c68f84', '#dbb0a6', '#e7c6bc', '#edd7cd', '#d8a59e'];
    const mats = colors.map((c) => this.petalMat(c, { roughness: 0.62, sheenColor: '#fff0ea' }));

    const center = new THREE.Mesh(this.geos.eye, this.simpleMat('#9a6258', 0.85));
    center.scale.set(0.55, 0.45, 0.55);
    center.position.y = 0.04;
    group.add(center);

    const total = 54;
    for (let i = 0; i < total; i++) {
      const t = i / (total - 1);
      const a = i * GOLDEN_ANGLE;
      const matIdx = Math.min(mats.length - 1, Math.floor(t * mats.length));

      const holder = new THREE.Group();
      holder.rotation.y = a;

      const petal = new THREE.Mesh(this.geos.dahlia, mats[matIdx]);
      petal.position.set(0, 0.04 * (1 - t), 0.025 + Math.pow(t, 0.88) * 0.17);
      petal.rotation.x = 0.25 + Math.pow(t, 0.72) * 1.32 + (rng() - 0.5) * 0.08;
      const sc = 0.46 + Math.pow(t, 0.65) * 0.95;
      petal.scale.set(sc * (0.9 + rng() * 0.2), sc * (0.9 + rng() * 0.2), sc);
      holder.add(petal);
      group.add(holder);
    }
    group.scale.setScalar(scale);
    return group;
  }

  buildLisianthus(seed: number, scale = 1.0, colors = ['#d699a2', '#e5b8be', '#f0d4d8']): THREE.Group {
    const rng = mulberry32(seed);
    const group = new THREE.Group();
    const mats = colors.map((c) => this.petalMat(c, { roughness: 0.56 }));

    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      const a = i * GOLDEN_ANGLE;
      const holder = new THREE.Group();
      holder.rotation.y = a;
      const petal = new THREE.Mesh(this.geos.lisianthus, mats[Math.min(mats.length - 1, Math.floor(t * mats.length))]);
      petal.position.set(0, 0, 0.018 + t * 0.068);
      petal.rotation.x = 0.22 + t * 0.72 + (rng() - 0.5) * 0.08;
      const sc = 0.55 + t * 0.62;
      petal.scale.setScalar(sc);
      holder.add(petal);
      group.add(holder);
    }
    group.scale.setScalar(scale);
    return group;
  }

  buildPoppy(seed: number, scale = 1.0, color = '#f4a135'): THREE.Group {
    const rng = mulberry32(seed);
    const group = new THREE.Group();
    const mainMat = this.petalMat(color, { poppy: true, roughness: 0.52, opacity: 0.94 });
    const innerMat = this.petalMat(new THREE.Color(color).offsetHSL(0, 0.04, -0.06).getStyle(), { poppy: true, roughness: 0.54 });

    // Sculpted lime seedpod center
    const pod = new THREE.Mesh(this.geos.eye, this.simpleMat('#7a8e36', 0.85));
    pod.scale.set(0.58, 0.95, 0.58);
    pod.position.y = 0.055;
    group.add(pod);

    const stamenMat = this.simpleMat('#4b4024', 0.9);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const d = new THREE.Mesh(this.geos.stamen, stamenMat);
      d.position.set(Math.cos(a) * 0.08, 0.06, Math.sin(a) * 0.08);
      group.add(d);
    }

    // Two delicate crinkled whorls of 4 broad tissue petals
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + (rng() - 0.5) * 0.2;
      const holder = new THREE.Group();
      holder.rotation.y = a;
      const petal = new THREE.Mesh(this.geos.poppy, i < 2 ? innerMat : mainMat);
      petal.position.set(0, 0.01 * (i % 2), 0.035);
      petal.rotation.x = 0.72 + (i % 2) * 0.26 + (rng() - 0.5) * 0.14;
      petal.rotation.z = (rng() - 0.5) * 0.18;
      const sc = 0.92 + rng() * 0.18;
      petal.scale.setScalar(sc);
      holder.add(petal);
      group.add(holder);
    }

    group.scale.setScalar(scale);
    return group;
  }

  buildCraspedia(height = 0.9, scale = 1.0): THREE.Group {
    const group = new THREE.Group();
    const stem = new THREE.Mesh(this.geos.stemSeg, this.simpleMat('#6d8338', 0.8));
    stem.scale.set(0.55, height, 0.55);
    group.add(stem);

    const ball = new THREE.Mesh(this.geos.billyBall, this.simpleMat('#f0c83a', 0.92));
    ball.position.y = height;
    ball.scale.setScalar(scale);
    group.add(ball);
    return group;
  }

  buildHydrangea(seed: number, scale = 1.0, colors = ['#7ea0eb', '#95b2f4', '#6d8ee0', '#aac3f7']): THREE.Group {
    const rng = mulberry32(seed);
    const group = new THREE.Group();
    const mats = colors.map((c) => this.petalMat(c, { roughness: 0.62 }));
    const centerMat = this.simpleMat('#eef1fb', 0.8);

    const floretCount = 28;
    const radius = 0.34;
    for (let i = 0; i < floretCount; i++) {
      const y = 1 - (i / (floretCount - 1)) * 1.18; // upper hemisphere + slight wrap
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = GOLDEN_ANGLE * i;

      const fx = Math.cos(theta) * r * radius;
      const fy = y * radius * 0.86;
      const fz = Math.sin(theta) * r * radius;

      const floret = new THREE.Group();
      floret.position.set(fx, fy, fz);
      floret.lookAt(fx * 2.2, fy * 2.2, fz * 2.2);
      floret.rotateX(Math.PI * 0.5);

      const mat = mats[Math.floor(rng() * mats.length)];
      for (let p = 0; p < 4; p++) {
        const pet = new THREE.Mesh(this.geos.hydrangea, mat);
        const pa = (p / 4) * Math.PI * 2 + rng() * 0.25;
        pet.rotation.y = pa;
        pet.rotation.x = 1.28;
        pet.scale.setScalar(0.88 + rng() * 0.28);
        floret.add(pet);
      }
      const dot = new THREE.Mesh(this.geos.stamen, centerMat);
      dot.position.y = 0.015;
      dot.scale.setScalar(0.75);
      floret.add(dot);
      group.add(floret);
    }

    group.scale.setScalar(scale);
    return group;
  }

  buildDelphiniumSpike(seed: number, scale = 1.0): THREE.Group {
    const rng = mulberry32(seed);
    const group = new THREE.Group();
    const stem = new THREE.Mesh(this.geos.stemSeg, this.simpleMat('#516b46', 0.82));
    stem.scale.set(0.75, 1.35, 0.75);
    group.add(stem);

    const mats = [
      this.petalMat('#4857bf', { roughness: 0.58 }),
      this.petalMat('#5d6ed6', { roughness: 0.58 }),
      this.petalMat('#798be8', { roughness: 0.58 }),
    ];
    const centerMat = this.simpleMat('#d7e0fb', 0.85);

    const nodes = 13;
    for (let i = 0; i < nodes; i++) {
      const t = i / (nodes - 1);
      const y = 0.28 + t * 1.02;
      const a = i * GOLDEN_ANGLE;
      const floret = new THREE.Group();
      floret.position.set(Math.cos(a) * 0.065 * (1 - t * 0.4), y, Math.sin(a) * 0.065 * (1 - t * 0.4));
      floret.rotation.y = -a + Math.PI * 0.5;
      floret.rotation.x = 0.55;

      const mat = mats[i % mats.length];
      const sc = 0.96 - t * 0.34;
      for (let p = 0; p < 5; p++) {
        const pet = new THREE.Mesh(this.geos.hydrangea, mat);
        pet.rotation.y = (p / 5) * Math.PI * 2;
        pet.rotation.x = 1.15;
        pet.scale.setScalar(sc * (0.9 + rng() * 0.2));
        floret.add(pet);
      }
      const eye = new THREE.Mesh(this.geos.stamen, centerMat);
      eye.scale.setScalar(0.95);
      floret.add(eye);
      group.add(floret);
    }

    group.scale.setScalar(scale);
    return group;
  }

  buildSweetPea(seed: number, scale = 1.0, colors = ['#c92c63', '#e27aa7', '#f5e8ef']): THREE.Group {
    const rng = mulberry32(seed);
    const group = new THREE.Group();
    const mats = colors.map((c) => this.petalMat(c, { roughness: 0.54, poppy: true }));

    for (let i = 0; i < 6; i++) {
      const holder = new THREE.Group();
      holder.rotation.y = (i / 6) * Math.PI * 2 + (rng() - 0.5) * 0.45;
      const pet = new THREE.Mesh(this.geos.sweetpea, mats[i % mats.length]);
      pet.position.set(0, 0.015 * (i % 3), 0.025);
      pet.rotation.x = 0.45 + (i % 2) * 0.48 + (rng() - 0.5) * 0.2;
      pet.rotation.z = (rng() - 0.5) * 0.3;
      const sc = 0.8 + rng() * 0.35;
      pet.scale.setScalar(sc);
      holder.add(pet);
      group.add(holder);
    }

    group.scale.setScalar(scale);
    return group;
  }

  buildScabiosa(seed: number, scale = 1.0): THREE.Group {
    const rng = mulberry32(seed);
    const group = new THREE.Group();
    const outerMat = this.petalMat('#d8b2cf', { roughness: 0.62 });
    const innerMat = this.petalMat('#e8c9e0', { roughness: 0.62 });
    const pinMat = this.simpleMat('#f6eef4', 0.85);

    const cushion = new THREE.Mesh(this.geos.eye, this.simpleMat('#9a6c8e', 0.88));
    cushion.scale.set(0.88, 0.72, 0.88);
    cushion.position.y = 0.04;
    group.add(cushion);

    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const holder = new THREE.Group();
      holder.rotation.y = a;
      const pet = new THREE.Mesh(this.geos.scabiosa, i % 2 === 0 ? outerMat : innerMat);
      pet.position.set(0, 0.01, 0.075);
      pet.rotation.x = 1.12 + (i % 2) * 0.14;
      holder.add(pet);
      group.add(holder);
    }
    for (let i = 0; i < 12; i++) {
      const a = i * GOLDEN_ANGLE;
      const r = Math.sqrt(i / 12) * 0.085;
      const pin = new THREE.Mesh(this.geos.stamen, pinMat);
      pin.position.set(Math.cos(a) * r, 0.085 + (1 - r / 0.1) * 0.025, Math.sin(a) * r);
      pin.scale.setScalar(0.6 + rng() * 0.25);
      group.add(pin);
    }

    group.scale.setScalar(scale);
    return group;
  }

  buildFoliageSprig(
    type: 'smilax' | 'dusty' | 'fern' | 'eucalyptus' | 'olive' | 'jasmine',
    seed: number,
    length = 0.9,
  ): THREE.Group {
    const rng = mulberry32(seed);
    const group = new THREE.Group();

    const palette: Record<typeof type, { leaf: string; stem: string; geo: THREE.BufferGeometry; count: number; sc: number }> = {
      smilax: { leaf: '#4c672f', stem: '#425928', geo: this.geos.leafPoint, count: 7, sc: 0.72 },
      dusty: { leaf: '#a8b5ab', stem: '#8d9b90', geo: this.geos.leafPoint, count: 6, sc: 0.84 },
      fern: { leaf: '#7b9749', stem: '#617a36', geo: this.geos.leafNarrow, count: 10, sc: 0.68 },
      eucalyptus: { leaf: '#899f94', stem: '#6c7e74', geo: this.geos.leafRound, count: 7, sc: 0.76 },
      olive: { leaf: '#6d7c60', stem: '#5c6650', geo: this.geos.leafNarrow, count: 9, sc: 0.82 },
      jasmine: { leaf: '#4f6e34', stem: '#425c2b', geo: this.geos.leafPoint, count: 8, sc: 0.62 },
    };
    const cfg = palette[type];
    const stem = new THREE.Mesh(this.geos.stemSeg, this.simpleMat(cfg.stem, 0.84));
    stem.scale.set(0.5, length, 0.5);
    group.add(stem);

    const leafMat = this.simpleMat(cfg.leaf, type === 'dusty' || type === 'eucalyptus' ? 0.9 : 0.72);
    for (let i = 0; i < cfg.count; i++) {
      const t = 0.22 + (i / cfg.count) * 0.76;
      const side = i % 2 === 0 ? 1 : -1;
      const leaf = new THREE.Mesh(cfg.geo, leafMat);
      leaf.position.set(0, t * length, 0);
      leaf.rotation.z = side * (0.68 + rng() * 0.35);
      leaf.rotation.x = 0.28 + rng() * 0.25;
      leaf.rotation.y = (rng() - 0.5) * 0.45;
      const s = cfg.sc * (1 - t * 0.28) * (0.85 + rng() * 0.25);
      leaf.scale.setScalar(s);
      group.add(leaf);
    }
    return group;
  }

  /**
   * Populates the full lush floral dome inside the bouquet wrapper for each of the 6 letters.
   */
  buildBouquetFlowers(id: BouquetId, stemCountMultiplier = 1.0): THREE.Group {
    const dome = new THREE.Group();
    dome.position.set(0, 1.08, 0.03); // Nestled inside the Sculta wrap collar

    const place = (
      obj: THREE.Object3D,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
    ) => {
      obj.position.set(x, y, z);
      obj.rotation.set(rx, ry, rz);
      dome.add(obj);
    };

    // Helper: gracefully orient blooms outward from dome center so front-view always looks lush
    const aimOutward = (obj: THREE.Object3D, x: number, y: number, z: number, biasFront = 0.72) => {
      obj.position.set(x, y, z);
      const target = new THREE.Vector3(x * 1.45, y + 0.75, z * 1.2 + biasFront);
      obj.lookAt(target);
      obj.rotateX(Math.PI * 0.5);
      dome.add(obj);
    };

    if (id === 'confession') {
      const heroPositions: [number, number, number, number, 'ran' | 'ane'][] = [
        [0.02, 0.16, 0.36, 1.18, 'ran'],
        [-0.38, 0.04, 0.26, 0.96, 'ran'],
        [0.42, 0.08, 0.24, 0.94, 'ane'],
        [-0.14, 0.42, 0.16, 0.92, 'ran'],
        [0.24, 0.44, 0.16, 0.96, 'ane'],
        [-0.56, 0.34, 0.04, 0.92, 'ane'],
        [0.58, 0.34, 0.04, 0.88, 'ran'],
        [-0.32, -0.22, 0.34, 0.88, 'ane'],
        [0.12, -0.26, 0.36, 0.84, 'ran'],
        [0.46, -0.18, 0.28, 0.82, 'ran'],
        [-0.08, 0.64, -0.08, 0.84, 'ran'],
        [0.34, 0.62, -0.12, 0.80, 'ran'],
        [-0.48, 0.58, -0.16, 0.78, 'ran'],
        [-0.68, 0.02, 0.02, 0.80, 'ran'],
        [0.68, 0.02, -0.02, 0.76, 'ane'],
      ];
      const count = Math.min(heroPositions.length, Math.round(heroPositions.length * stemCountMultiplier));
      heroPositions.slice(0, count).forEach(([x, y, z, s, kind], i) => {
        const flower =
          kind === 'ran'
            ? this.buildRanunculus(101 + i * 17, s, ['#5e0c10', '#8d1617', '#b92420', '#d03c2e'], 36).group
            : this.buildAnemone(201 + i * 13, s, ['#b81e1c', '#d02c27']);
        aimOutward(flower, x, y, z, 0.75);
      });
      // Smilax vine foliage framing the scarlet dome
      [
        [-0.78, -0.02, 0.08, 0.2, 0.1, 0.78],
        [0.74, 0.12, 0.02, 0.1, -0.2, -0.68],
        [-0.22, 0.42, -0.26, -0.2, 0.1, 0.25],
        [0.32, 0.38, -0.28, -0.25, -0.1, -0.32],
        [0.58, -0.22, 0.28, 0.5, 0.2, -1.05],
      ].forEach(([x, y, z, rx, ry, rz], i) => {
        place(this.buildFoliageSprig('smilax', 300 + i * 19, 0.82), x, y, z, rx, ry, rz);
      });
    } else if (id === 'apology') {
      const blooms: [number, number, number, number, 'dah' | 'lis'][] = [
        [0.02, 0.04, 0.38, 1.18, 'dah'],
        [-0.46, 0.16, 0.22, 1.02, 'dah'],
        [0.44, 0.20, 0.20, 0.98, 'dah'],
        [-0.18, 0.48, 0.12, 0.88, 'dah'],
        [0.24, 0.50, 0.12, 0.84, 'lis'],
        [-0.38, -0.16, 0.32, 0.82, 'lis'],
        [0.38, -0.12, 0.32, 0.84, 'lis'],
        [0.06, 0.36, 0.28, 0.78, 'lis'],
        [-0.60, 0.38, -0.02, 0.84, 'lis'],
        [0.60, 0.38, -0.06, 0.80, 'lis'],
        [-0.16, -0.26, 0.36, 0.72, 'lis'],
        [0.20, -0.24, 0.36, 0.74, 'lis'],
        [0.02, 0.68, -0.14, 0.86, 'dah'],
        [-0.34, 0.64, -0.16, 0.78, 'lis'],
      ];
      blooms.slice(0, Math.round(blooms.length * stemCountMultiplier)).forEach(([x, y, z, s, kind], i) => {
        const f = kind === 'dah' ? this.buildDahlia(401 + i * 19, s) : this.buildLisianthus(501 + i * 13, s);
        aimOutward(f, x, y, z, 0.78);
      });
      [
        [-0.76, -0.06, 0.12, 0.2, 0, 0.78],
        [0.74, 0.02, 0.08, 0.2, 0, -0.75],
        [-0.44, 0.44, -0.22, -0.15, 0, 0.45],
        [0.44, 0.44, -0.24, -0.15, 0, -0.45],
        [0.0, 0.48, -0.32, -0.2, 0, 0.05],
      ].forEach(([x, y, z, rx, ry, rz], i) => {
        place(this.buildFoliageSprig('dusty', 600 + i * 11, 0.82), x, y, z, rx, ry, rz);
      });
    } else if (id === 'thankyou') {
      const poppies: [number, number, number, number, string][] = [
        [0.14, 0.62, 0.08, 1.05, '#f27236'],
        [-0.34, 0.44, 0.24, 1.02, '#f5d44b'],
        [0.10, 0.12, 0.36, 1.06, '#f6d854'],
        [-0.40, 0.04, 0.28, 1.02, '#f3a15a'],
        [0.48, 0.16, 0.22, 0.96, '#eb6e42'],
        [-0.14, 0.28, 0.34, 0.92, '#f18f78'],
        [0.34, 0.42, 0.18, 0.94, '#f5ae68'],
        [-0.16, -0.16, 0.38, 0.90, '#ee7842'],
        [0.28, -0.14, 0.36, 0.92, '#f39188'],
        [-0.56, 0.26, 0.04, 0.86, '#f7c14a'],
        [0.62, 0.32, 0.02, 0.88, '#f0864a'],
      ];
      poppies.slice(0, Math.round(poppies.length * stemCountMultiplier)).forEach(([x, y, z, s, color], i) => {
        aimOutward(this.buildPoppy(701 + i * 23, s, color), x, y, z, 0.72);
      });
      // Cheerful golden craspedia billy-balls bobbing above
      [
        [0.44, 0.08, -0.02, 0.15, -0.22, -0.35],
        [-0.44, 0.12, -0.04, 0.1, 0.22, 0.38],
        [0.12, 0.18, -0.16, -0.05, 0, -0.08],
        [-0.18, 0.10, -0.14, -0.1, 0.1, 0.18],
      ].forEach(([x, y, z, rx, ry, rz], i) => {
        place(this.buildCraspedia(0.76 + (i % 2) * 0.14, 0.85), x, y, z, rx, ry, rz);
      });
      [
        [-0.68, -0.06, 0.06, 0.2, 0.1, 0.65],
        [0.68, -0.04, 0.04, 0.2, -0.1, -0.65],
        [0.0, 0.36, -0.26, -0.2, 0, 0.05],
        [-0.36, 0.44, -0.22, -0.15, 0, 0.32],
        [0.36, 0.44, -0.22, -0.15, 0, -0.32],
      ].forEach(([x, y, z, rx, ry, rz], i) => {
        place(this.buildFoliageSprig('fern', 780 + i * 17, 0.92), x, y, z, rx, ry, rz);
      });
    } else if (id === 'goodnight') {
      // Three lush cloud-like blue hydrangea domes
      [
        [0.0, 0.24, 0.26, 1.18, ['#7fa1eb', '#9ab5f4', '#6c8de0', '#b2c8f7']],
        [-0.42, -0.02, 0.24, 1.12, ['#7194e4', '#8eaaf0', '#5f7ed2', '#a8bff5']],
        [0.44, -0.02, 0.22, 1.10, ['#86a5ee', '#9eb8f6', '#6d8be0', '#bacdf9']],
        [-0.22, 0.42, -0.12, 0.90, ['#7393e2', '#95b0f2']],
        [0.24, 0.42, -0.14, 0.90, ['#7c9ce8', '#9eb7f5']],
      ].forEach(([x, y, z, s, cols], i) => {
        place(this.buildHydrangea(801 + i * 31, s as number, cols as string[]), x as number, y as number, z as number);
      });
      // Tall royal-blue delphinium spikes soaring gracefully behind
      [
        [0.04, 0.08, -0.14, 0.0, 0.1, -0.04, 1.0],
        [-0.36, 0.04, -0.18, 0.05, 0.25, 0.24, 0.88],
        [0.38, 0.02, -0.16, 0.05, -0.25, -0.22, 0.90],
      ].forEach(([x, y, z, rx, ry, rz, s], i) => {
        place(this.buildDelphiniumSpike(860 + i * 19, s), x, y, z, rx, ry, rz);
      });
      // Silvery eucalyptus branches
      [
        [-0.68, 0.08, 0.06, 0.15, 0.1, 0.62],
        [0.64, 0.12, 0.04, 0.15, -0.1, -0.58],
        [0.06, -0.08, 0.48, 0.45, 0.0, -0.12],
        [-0.38, 0.48, -0.08, 0.0, 0.2, 0.35],
      ].forEach(([x, y, z, rx, ry, rz], i) => {
        place(this.buildFoliageSprig('eucalyptus', 910 + i * 13, 0.96), x, y, z, rx, ry, rz);
      });
    } else if (id === 'congratulations') {
      const anemones: [number, number, number, number][] = [
        [0.04, 0.24, 0.34, 1.08],
        [-0.42, 0.10, 0.24, 0.98],
        [0.44, 0.06, 0.26, 0.96],
        [-0.18, 0.56, 0.10, 0.98],
        [0.24, 0.52, 0.12, 0.92],
        [-0.56, 0.38, -0.02, 0.90],
        [0.56, 0.34, 0.02, 0.90],
        [-0.22, -0.18, 0.36, 0.96],
        [0.18, -0.22, 0.34, 0.94],
        [0.0, 0.72, -0.16, 0.88],
        [-0.38, 0.66, -0.18, 0.82],
        [0.40, 0.62, -0.16, 0.84],
      ];
      anemones.slice(0, Math.round(anemones.length * stemCountMultiplier)).forEach(([x, y, z, s], i) => {
        aimOutward(this.buildAnemone(1001 + i * 29, s, ['#f8f6f0', '#ece8de']), x, y, z, 0.78);
      });
      // Soft ivory lisianthus fillers
      [
        [-0.24, 0.32, 0.28],
        [0.26, 0.30, 0.28],
        [0.02, -0.04, 0.38],
        [0.46, -0.16, 0.24],
        [-0.46, -0.12, 0.26],
      ].forEach(([x, y, z], i) => {
        aimOutward(this.buildLisianthus(1070 + i * 11, 0.78, ['#eeede6', '#f7f5f0', '#e3e4da']), x, y, z, 0.82);
      });
      // Clean architectural olive branches
      [
        [-0.68, 0.12, 0.0, 0.1, 0.15, 0.56],
        [0.68, 0.14, 0.0, 0.1, -0.15, -0.56],
        [-0.36, 0.42, -0.22, -0.2, 0, 0.32],
        [0.36, 0.42, -0.22, -0.2, 0, -0.32],
        [0.02, 0.46, -0.28, -0.22, 0, 0.06],
      ].forEach(([x, y, z, rx, ry, rz], i) => {
        place(this.buildFoliageSprig('olive', 1120 + i * 17, 1.02), x, y, z, rx, ry, rz);
      });
    } else if (id === 'birthday') {
      const sweetPeas: [number, number, number, number, string[]][] = [
        [0.0, 0.58, 0.14, 1.05, ['#c8285c', '#df5a86', '#b81f50']],
        [-0.32, 0.44, 0.22, 0.98, ['#f2e8f0', '#e3b8d6', '#cfa0e8']],
        [0.34, 0.46, 0.20, 1.02, ['#9f7fd6', '#bfa5eb', '#e8dff7']],
        [-0.48, 0.14, 0.24, 1.02, ['#c4a6ec', '#a884d8', '#e6d8f6']],
        [0.02, 0.20, 0.36, 1.04, ['#d4396b', '#ef7ca2', '#f7dce6']],
        [0.44, 0.08, 0.26, 0.98, ['#f4e9ef', '#dfa6c5', '#c8507c']],
        [-0.22, -0.14, 0.36, 0.96, ['#ec8ca4', '#f6c8d4', '#cf4872']],
        [0.24, -0.18, 0.36, 0.98, ['#b692df', '#d7c2f0', '#f0e8f8']],
        [-0.56, 0.42, -0.02, 0.92, ['#e57fa4', '#f2b8cf']],
        [0.54, 0.34, 0.0, 0.90, ['#b92858', '#e4628d']],
        [-0.14, 0.72, -0.12, 0.92, ['#df6e96', '#f2c4d6']],
        [0.24, 0.72, -0.14, 0.88, ['#c4a0e8', '#ebe0f8']],
      ];
      sweetPeas.slice(0, Math.round(sweetPeas.length * stemCountMultiplier)).forEach(([x, y, z, s, cols], i) => {
        aimOutward(this.buildSweetPea(1201 + i * 19, s, cols), x, y, z, 0.78);
      });
      // Pincushion scabiosa stars
      [
        [-0.36, 0.20, 0.34, 0.95],
        [0.34, 0.22, 0.32, 0.92],
        [0.06, -0.06, 0.40, 0.88],
        [0.46, -0.12, 0.26, 0.82],
      ].forEach(([x, y, z, s], i) => {
        aimOutward(this.buildScabiosa(1301 + i * 17, s), x, y, z, 0.82);
      });
      [
        [-0.68, 0.08, 0.06, 0.15, 0.1, 0.65],
        [0.68, 0.06, 0.04, 0.15, -0.1, -0.62],
        [-0.28, 0.44, -0.22, -0.15, 0, 0.28],
        [0.32, 0.44, -0.22, -0.15, 0, -0.28],
      ].forEach(([x, y, z, rx, ry, rz], i) => {
        place(this.buildFoliageSprig('jasmine', 1360 + i * 13, 0.92), x, y, z, rx, ry, rz);
      });
    }

    return dome;
  }

  dispose(): void {
    Object.values(this.geos).forEach((g) => g.dispose());
    this.matCache.forEach((m) => m.dispose());
  }
}
