import * as THREE from 'three';
import { BOUQUETS, BouquetSpec } from '../data/bouquets';
import { createBotanicalTextures, BotanicalTextureSet } from './botanicalTextures';
import { BotanicalFactory } from './flowerFactory';

export interface SceneCallbacks {
  onLoadProgress?: (pct: number) => void;
  onIntroBurstStart?: () => void;
  onIntroComplete?: () => void;
}

interface AmbientPetal {
  pos: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  baseScale: number;
  phase: number;
  radius: number;
  orbitSpeed: number;
  colorSlot: number;
  depthBase: number;
}

interface StormPetal {
  origin: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  scale: number;
  delay: number;
  swirlFreq: number;
  swirlAmp: number;
  phase: number;
  isIncoming: boolean;
  colorSlot: number;
  active: boolean;
}

interface BouquetPlaneRig {
  spec: BouquetSpec;
  group: THREE.Group;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  opacity: number;
}

const BASE = import.meta.env.BASE_URL;

const BOUQUET_FILES: Record<string, string> = {
  confession: `${BASE}bouquets/01_confession.png`,
  apology: `${BASE}bouquets/02_apology.png`,
  thankyou: `${BASE}bouquets/03_thankyou.png`,
  goodnight: `${BASE}bouquets/04_goodnight.png`,
  congratulations: `${BASE}bouquets/05_congratulations.png`,
  birthday: `${BASE}bouquets/06_birthday.png`,
};

const TOTAL_SLIDES = 8; // 0..5 = bouquets 01..06, 6 = SIX LETTERS, 7 = WHAT WILL YOU SAY?

/**
 * Gently curved 3D 1×1 petal card so instanced petals using our painted RGBA
 * botanical texture catch true 3D twist, cup, and tumbling motion — ZERO circles,
 * ZERO double-clipped specks!
 */
function createUnitCurvedPetalGeo(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, 6, 6);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // -0.5 .. 0.5
    const y = pos.getY(i); // -0.5 .. 0.5
    // Gentle organic rose-petal cup & S-curl along tip
    const z = (x * x) * -0.28 + Math.sin((y + 0.5) * Math.PI) * 0.14 - (y * y) * 0.12;
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Gently curved 3D card mesh so photoreal bouquets catch subtle 3D tilt,
 * depth perspective, and graceful breeze bending when dragged or hovered.
 */
function createCurvedPortraitGeo(width: number, height: number, segX = 16, segY = 20): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5);
    const ny = y / (height * 0.5);
    const z = (1 - nx * nx * 0.65) * (1 - ny * ny * 0.35) * 0.24 - 0.08;
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export class EnvoiScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: BotanicalTextureSet;
  private factory: BotanicalFactory;
  private callbacks: SceneCallbacks;

  private rafId = 0;
  private clock = new THREE.Clock();
  private disposed = false;

  // Lights (for 3D petals & sweeping satin ribbons)
  private ambientLight: THREE.AmbientLight;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private targetKeyColor = new THREE.Color('#ffe8dc');
  private targetFillColor = new THREE.Color('#7898a8');
  private targetRimColor = new THREE.Color('#ff8a7a');
  private targetAmbient = 0.85;

  // Intro flower
  private introGroup = new THREE.Group();
  private introFlowerMesh!: THREE.Mesh;
  private introFlowerMat!: THREE.MeshBasicMaterial;

  // Bouquet planes
  private bouquetRigs: BouquetPlaneRig[] = [];

  // 3D ribbons wrapping behind and in front of the bouquets
  private heroRibbonMesh!: THREE.Mesh;
  private heroRibbonMat!: THREE.MeshPhysicalMaterial;
  private finaleRibbonMesh!: THREE.Mesh;
  private finaleRibbonMat!: THREE.MeshPhysicalMaterial;

  // Ambient floating 3D petals (rear + front depth layers)
  private petalRear!: THREE.InstancedMesh;
  private petalFront!: THREE.InstancedMesh;
  private rearParticles: AmbientPetal[] = [];
  private frontParticles: AmbientPetal[] = [];

  // Cinematic Transition Storm Pools (870+ petals!)
  // - stormOutgoing: ~420 crisp petals bursting from the old bouquet and sweeping LEFT across the viewport
  // - stormIncoming: ~360 crisp petals + ~90 HUGE blurred DoF foreground bokeh petals rushing in from the RIGHT
  private stormOutgoing!: THREE.InstancedMesh;
  private stormIncoming!: THREE.InstancedMesh;
  private stormBokeh!: THREE.InstancedMesh;
  private outgoingList: StormPetal[] = [];
  private incomingList: StormPetal[] = [];
  private bokehList: StormPetal[] = [];
  private stormProgress = 1.0; // 0.0 -> 1.0 over stormDuration
  private stormDuration = 1.38;
  private stormDir = 1; // +1 forward (sweeps LEFT!), -1 backward (sweeps RIGHT!)
  private stormOutPalette: string[] = BOUQUETS[0].petalPalette;
  private stormInPalette: string[] = BOUQUETS[0].petalPalette;
  private introSwirlMesh!: THREE.InstancedMesh;
  private introSwirlData: { angle: number; radius: number; z: number; rot: THREE.Euler; rotVel: THREE.Vector3; scale: number; delay: number }[] = [];

  // Floating atelier dust
  private dustPoints!: THREE.Points;

  // State
  private slideIndex = 0;
  private prevSlideIndex = 0;
  private smoothSlide = 0;
  private activeRibbonOverride: string | null = null;
  private introMode: 'assembling' | 'holding' | 'bursting' | 'done' = 'assembling';
  private introTime = 0;
  private burstEnergy = 0;
  private transitionDir = 1;
  private reducedMotion = false;

  // Pointer parallax & drag tilt
  private pointer = new THREE.Vector2(0, 0);
  private smoothPointer = new THREE.Vector2(0, 0);
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragYaw = 0;
  private dragPitch = 0;
  private smoothYaw = 0;
  private smoothPitch = 0;

  // Reusable math temporaries
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private tmpColorB = new THREE.Color();

  constructor(container: HTMLElement, callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    this.scene = new THREE.Scene();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    this.camera.position.set(0, 0.0, 8.2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // Three-point studio lighting for 3D silk ribbons & swirling petals
    this.ambientLight = new THREE.AmbientLight('#fffaf5', 0.9);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight('#fff2e8', 1.85);
    this.keyLight.position.set(3.5, 4.8, 5.2);
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight('#9ab2c8', 0.85);
    this.fillLight.position.set(-4.5, 1.5, 3.8);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight('#ffd0c0', 1.35);
    this.rimLight.position.set(-0.5, 3.2, -4.5);
    this.scene.add(this.rimLight);

    this.textures = createBotanicalTextures();
    this.factory = new BotanicalFactory(this.textures);

    this.buildSweepingRibbons();
    this.buildPetalLayers();
    this.buildStormPools();
    this.buildDustMotes();
    this.buildIntroBloom();
    this.loadPhotorealBouquets();

    this.scene.add(this.introGroup);
    this.bindEvents();
    this.start();
  }

  private createSoftShadowTex(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 124);
    g.addColorStop(0.0, 'rgba(0,0,0,0.34)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.14)');
    g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  private buildIntroBloom(): void {
    const texLoader = new THREE.TextureLoader();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.introFlowerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      toneMapped: false,
    });

    const geo = new THREE.PlaneGeometry(2.35, 2.35);
    this.introFlowerMesh = new THREE.Mesh(geo, this.introFlowerMat);
    this.introFlowerMesh.position.set(0, 0.3, 0.2);
    this.introFlowerMesh.renderOrder = 5;
    this.introGroup.add(this.introFlowerMesh);

    texLoader.load(`${BASE}bouquets/00_intro_ranunculus.png`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      this.introFlowerMat.map = tex;
      this.introFlowerMat.needsUpdate = true;
    });
  }

  private loadPhotorealBouquets(): void {
    const texLoader = new THREE.TextureLoader();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const portraitGeo = createCurvedPortraitGeo(3.26, 4.35, 16, 20);
    const shadowTex = this.createSoftShadowTex();
    const shadowGeo = new THREE.PlaneGeometry(3.5, 4.2);

    BOUQUETS.forEach((spec, idx) => {
      const group = new THREE.Group();

      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.position.set(0.18, -0.22, -0.35);
      shadowMesh.renderOrder = 1;
      group.add(shadowMesh);

      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(portraitGeo, mat);
      mesh.renderOrder = 3;
      group.add(mesh);

      group.visible = false;
      this.scene.add(group);

      this.bouquetRigs.push({
        spec,
        group,
        mesh,
        mat,
        shadowMesh,
        shadowMat,
        opacity: 0,
      });

      const url = BOUQUET_FILES[spec.id];
      texLoader.load(url, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        mat.map = tex;
        mat.needsUpdate = true;
        if (idx === 0) {
          this.callbacks.onLoadProgress?.(Math.max(25, 0));
        }
      });
    });
  }

  private createRibbonGeometry(points: THREE.Vector3[], width = 0.13, segs = 110): THREE.BufferGeometry {
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      const side = new THREE.Vector3().crossVectors(tan, up).normalize();
      if (side.lengthSq() < 0.01) side.set(1, 0, 0);
      const binorm = new THREE.Vector3().crossVectors(side, tan).normalize();

      const twist = Math.sin(t * Math.PI * 2.1) * 0.48;
      const wDir = side.clone().multiplyScalar(Math.cos(twist)).addScaledVector(binorm, Math.sin(twist));
      const nDir = binorm.clone().multiplyScalar(Math.cos(twist)).addScaledVector(side, -Math.sin(twist));

      const taper = Math.sin(t * Math.PI);
      const halfW = width * 0.5 * (0.28 + 0.82 * Math.pow(taper, 0.5));

      positions.push(p.x - wDir.x * halfW, p.y - wDir.y * halfW, p.z - wDir.z * halfW);
      positions.push(p.x + wDir.x * halfW, p.y + wDir.y * halfW, p.z + wDir.z * halfW);
      normals.push(nDir.x, nDir.y, nDir.z, nDir.x, nDir.y, nDir.z);
      uvs.push(t, 0, t, 1);

      if (i < segs) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  private buildSweepingRibbons(): void {
    // Signature sweeping ribbon curving around the active bouquet (behind left, across waist front, tailing right!)
    const heroPts = [
      new THREE.Vector3(-2.65, 0.56, -1.15),
      new THREE.Vector3(-1.32, 0.68, -0.35),
      new THREE.Vector3(-0.08, 0.08, 0.82),
      new THREE.Vector3(1.52, -0.24, 0.68),
      new THREE.Vector3(2.92, 0.12, -0.38),
    ];
    this.heroRibbonMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#b63834'),
      roughness: 0.24,
      metalness: 0.12,
      sheen: 0.95,
      sheenRoughness: 0.25,
      sheenColor: new THREE.Color('#ffe4e0'),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.heroRibbonMesh = new THREE.Mesh(this.createRibbonGeometry(heroPts, 0.105, 110), this.heroRibbonMat);
    this.heroRibbonMesh.renderOrder = 4;
    this.scene.add(this.heroRibbonMesh);

    // Unified luminous ivory-gold ribbon sweeping across all 6 bouquets in the finale
    const finalePts = [
      new THREE.Vector3(-6.2, -0.58, 0.45),
      new THREE.Vector3(-3.8, -0.95, 1.38),
      new THREE.Vector3(-1.4, -1.04, 1.62),
      new THREE.Vector3(1.3, -0.96, 1.60),
      new THREE.Vector3(3.9, -0.82, 1.25),
      new THREE.Vector3(6.2, -0.52, 0.40),
    ];
    this.finaleRibbonMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#efe6d3'),
      roughness: 0.26,
      metalness: 0.14,
      sheen: 1.0,
      sheenRoughness: 0.24,
      sheenColor: new THREE.Color('#ffffff'),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.finaleRibbonMesh = new THREE.Mesh(this.createRibbonGeometry(finalePts, 0.105, 130), this.finaleRibbonMat);
    this.finaleRibbonMesh.renderOrder = 8;
    this.scene.add(this.finaleRibbonMesh);
  }

  private buildPetalLayers(): void {
    const geo = createUnitCurvedPetalGeo();
    const createMat = () =>
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: this.textures.realPetalMap,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        toneMapped: false,
      });

    const rearCount = 34;
    const frontCount = 18;
    this.petalRear = new THREE.InstancedMesh(geo, createMat(), rearCount);
    this.petalFront = new THREE.InstancedMesh(geo, createMat(), frontCount);
    this.petalRear.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.petalFront.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.petalRear.renderOrder = 0;
    this.petalFront.renderOrder = 6;

    const initPalette = BOUQUETS[0].petalPalette;
    const makeParticle = (i: number, isFront: boolean): AmbientPetal => {
      const angle = Math.random() * Math.PI * 2;
      const radius = isFront ? 2.1 + Math.random() * 3.8 : 1.7 + Math.random() * 4.2;
      const depth = isFront ? 0.9 + Math.random() * 1.4 : -0.9 - Math.random() * 2.2;
      return {
        pos: new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.68, depth),
        rot: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 1.2,
          (Math.random() - 0.5) * 1.4,
          (Math.random() - 0.5) * 1.1,
        ),
        // Real recognizable 38–78px floating petals on 1×1 curved mesh!
        baseScale: isFront ? 0.22 + Math.pow(Math.random(), 1.5) * 0.20 : 0.18 + Math.pow(Math.random(), 1.4) * 0.16,
        phase: Math.random() * Math.PI * 2,
        radius,
        orbitSpeed: 0.055 + Math.random() * 0.12,
        colorSlot: i % initPalette.length,
        depthBase: depth,
      };
    };

    for (let i = 0; i < rearCount; i++) {
      this.rearParticles.push(makeParticle(i, false));
      this.petalRear.setColorAt(i, new THREE.Color(initPalette[i % initPalette.length]));
    }
    for (let i = 0; i < frontCount; i++) {
      this.frontParticles.push(makeParticle(i, true));
      this.petalFront.setColorAt(i, new THREE.Color(initPalette[i % initPalette.length]));
    }
    if (this.petalRear.instanceColor) this.petalRear.instanceColor.needsUpdate = true;
    if (this.petalFront.instanceColor) this.petalFront.instanceColor.needsUpdate = true;

    this.scene.add(this.petalRear);
    this.scene.add(this.petalFront);
  }

  private buildStormPools(): void {
    const petalGeo = createUnitCurvedPetalGeo();

    // Real painted botanical rose/ranunculus petal RGBA texture — crisp & unmistakable!
    const makeCrispMat = () =>
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: this.textures.realPetalMap,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        toneMapped: false,
      });

    // Soft-focus version of the exact same petal silhouette (NOT a round circle!)
    const softMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.textures.realPetalSoftMap,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      toneMapped: false,
    });

    const outCount = 360;
    const inCount = 240;
    const bokehCount = 52;
    const introCount = 155;

    this.stormOutgoing = new THREE.InstancedMesh(petalGeo, makeCrispMat(), outCount);
    this.stormIncoming = new THREE.InstancedMesh(petalGeo, makeCrispMat(), inCount);
    this.stormBokeh = new THREE.InstancedMesh(petalGeo, softMat, bokehCount);
    this.introSwirlMesh = new THREE.InstancedMesh(petalGeo, makeCrispMat(), introCount);

    this.stormOutgoing.renderOrder = 7;
    this.stormIncoming.renderOrder = 7;
    this.stormBokeh.renderOrder = 9;
    this.introSwirlMesh.renderOrder = 6;

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const makeStormItem = (i: number, isIncoming: boolean, isBokeh = false): StormPetal => ({
      origin: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI),
      rotVel: new THREE.Vector3(
        (Math.random() - 0.5) * 3.8,
        (Math.random() - 0.5) * 4.4,
        (Math.random() - 0.5) * 3.2,
      ),
      // On 1×1 curved mesh: 0.24..0.44 = unmistakable crisp petals; 0.42..0.72 = soft DoF foreground petals!
      scale: isBokeh ? 0.42 + Math.random() * 0.30 : 0.22 + Math.random() * 0.22,
      delay: Math.random() * 0.22,
      swirlFreq: 2.0 + Math.random() * 3.2,
      swirlAmp: 0.18 + Math.random() * 0.44,
      phase: Math.random() * Math.PI * 2,
      isIncoming,
      colorSlot: i,
      active: false,
    });

    for (let i = 0; i < outCount; i++) {
      this.outgoingList.push(makeStormItem(i, false));
      this.stormOutgoing.setMatrixAt(i, zero);
      this.stormOutgoing.setColorAt(i, new THREE.Color('#cc2d27'));
    }
    for (let i = 0; i < inCount; i++) {
      this.incomingList.push(makeStormItem(i, true));
      this.stormIncoming.setMatrixAt(i, zero);
      this.stormIncoming.setColorAt(i, new THREE.Color('#cc2d27'));
    }
    for (let i = 0; i < bokehCount; i++) {
      this.bokehList.push(makeStormItem(i, true, true));
      this.stormBokeh.setMatrixAt(i, zero);
      this.stormBokeh.setColorAt(i, new THREE.Color('#cc2d27'));
    }

    // Converging intro scarlet ring petals — clear real rose petals matching intro_seq.png!
    const introPal = ['#8d1216', '#b81e1b', '#d13429', '#700c10', '#e04f3d'];
    for (let i = 0; i < introCount; i++) {
      this.introSwirlData.push({
        angle: Math.random() * Math.PI * 2,
        radius: 1.5 + Math.pow(Math.random(), 0.72) * 3.1,
        z: (Math.random() - 0.5) * 1.1,
        rot: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 2.4,
          (Math.random() - 0.5) * 2.6,
          (Math.random() - 0.5) * 2.2,
        ),
        scale: 0.24 + Math.random() * 0.22,
        delay: Math.random() * 0.36,
      });
      this.introSwirlMesh.setMatrixAt(i, zero);
      this.introSwirlMesh.setColorAt(i, new THREE.Color(introPal[i % introPal.length]));
    }

    this.scene.add(this.stormOutgoing);
    this.scene.add(this.stormIncoming);
    this.scene.add(this.stormBokeh);
    this.scene.add(this.introSwirlMesh);
  }

  private triggerPetalStorm(outPalette: string[], inPalette: string[], dir: number, duration = 1.38): void {
    this.stormOutPalette = [...outPalette, '#5a723b', '#6d834c']; // include delicate green leaves like f_04 & f_08!
    this.stormInPalette = inPalette;
    this.stormDir = dir >= 0 ? 1 : -1;
    this.stormDuration = duration;
    this.stormProgress = 0.0;

    // 1. Outgoing bouquet dissolves into ~420 petals sweeping strongly LEFT (when advancing) or RIGHT (going back)
    for (let i = 0; i < this.outgoingList.length; i++) {
      const p = this.outgoingList[i];
      // Sample organically inside the hero bouquet ellipse
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random());
      p.origin.set(Math.cos(a) * r * 1.48, Math.sin(a) * r * 1.68 + 0.15, (Math.random() - 0.5) * 1.4);
      p.vel.set(
        -this.stormDir * (4.4 + Math.random() * 5.8), // strong leftward sweep!
        (Math.random() - 0.36) * 4.2,
        (Math.random() - 0.25) * 3.6,
      );
      p.delay = Math.random() * 0.24;
      p.scale = 0.22 + Math.random() * 0.22;
      p.active = true;
      const isLeaf = i % 19 === 0;
      const col = isLeaf
        ? this.stormOutPalette[this.stormOutPalette.length - 1]
        : outPalette[i % outPalette.length];
      this.stormOutgoing.setColorAt(i, new THREE.Color(col));
    }
    if (this.stormOutgoing.instanceColor) this.stormOutgoing.instanceColor.needsUpdate = true;

    // 2. Incoming petals sweep in from the RIGHT edge toward center bouquet
    for (let i = 0; i < this.incomingList.length; i++) {
      const p = this.incomingList[i];
      p.origin.set(
        this.stormDir * (3.8 + Math.random() * 4.4),
        (Math.random() - 0.5) * 4.4,
        (Math.random() - 0.4) * 2.2,
      );
      p.vel.set(
        -this.stormDir * (5.2 + Math.random() * 4.8),
        (Math.random() - 0.48) * 2.6,
        (Math.random() - 0.5) * 1.8,
      );
      p.delay = Math.random() * 0.28;
      p.active = true;
      this.stormIncoming.setColorAt(i, new THREE.Color(inPalette[i % inPalette.length]));
    }
    if (this.stormIncoming.instanceColor) this.stormIncoming.instanceColor.needsUpdate = true;

    // 3. Softly blurred DoF foreground petals (real petal silhouette, NOT round circles!)
    for (let i = 0; i < this.bokehList.length; i++) {
      const p = this.bokehList[i];
      const useOutColor = i % 3 === 0;
      p.origin.set(
        useOutColor ? (Math.random() - 0.3) * 2.2 : this.stormDir * (3.0 + Math.random() * 3.6),
        (Math.random() - 0.5) * 4.2,
        1.1 + Math.random() * 1.3,
      );
      p.vel.set(
        -this.stormDir * (5.6 + Math.random() * 5.8),
        (Math.random() - 0.45) * 2.4,
        0.4 + Math.random() * 0.5,
      );
      p.delay = Math.random() * 0.24;
      p.scale = 0.42 + Math.random() * 0.30;
      p.active = true;
      const pal = useOutColor ? outPalette : inPalette;
      this.stormBokeh.setColorAt(i, new THREE.Color(pal[i % pal.length]));
    }
    if (this.stormBokeh.instanceColor) this.stormBokeh.instanceColor.needsUpdate = true;
  }

  /**
   * Radial bloom-out explosion specifically for Intro Ranunculus -> N° 01 Confession
   * (NOT a horizontal left/right swipe!)
   */
  private triggerRadialBloomBurst(palette: string[], duration = 1.15): void {
    this.stormOutPalette = [...palette, '#5a723b', '#6d834c'];
    this.stormDuration = duration;
    this.stormProgress = 0.0;

    for (let i = 0; i < this.outgoingList.length; i++) {
      const p = this.outgoingList[i];
      const angle = Math.random() * Math.PI * 2;
      const r0 = Math.sqrt(Math.random()) * 0.95;
      p.origin.set(Math.cos(angle) * r0, Math.sin(angle) * r0 + 0.25, (Math.random() - 0.5) * 0.6);
      const speed = 2.6 + Math.random() * 5.2;
      p.vel.set(Math.cos(angle) * speed, Math.sin(angle) * speed, 1.2 + Math.random() * 2.4);
      p.delay = Math.random() * 0.16;
      p.scale = 0.24 + Math.random() * 0.26;
      p.active = true;
      const isLeaf = i % 24 === 0;
      const col = isLeaf ? '#5a723b' : palette[i % palette.length];
      this.stormOutgoing.setColorAt(i, new THREE.Color(col));
    }
    if (this.stormOutgoing.instanceColor) this.stormOutgoing.instanceColor.needsUpdate = true;

    // Deactivate horizontal incoming & bokeh pools for the pure radial intro burst
    for (let i = 0; i < this.incomingList.length; i++) {
      this.incomingList[i].active = false;
    }
    for (let i = 0; i < this.bokehList.length; i++) {
      this.bokehList[i].active = false;
    }
  }

  private buildDustMotes(): void {
    const count = 82;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 11;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 7;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.078,
      map: this.textures.dustGlowMap,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.dustPoints.renderOrder = 2;
    this.scene.add(this.dustPoints);
  }

  public setSlide(index: number): void {
    const clamped = Math.max(0, Math.min(TOTAL_SLIDES - 1, index));
    if (clamped === this.slideIndex) return;
    const prevIdx = this.slideIndex;
    this.prevSlideIndex = prevIdx;
    this.transitionDir = clamped > prevIdx ? 1 : -1;
    this.slideIndex = clamped;
    this.activeRibbonOverride = null;
    this.burstEnergy = 1.2;

    // Launch massive sweeping directional petal storm matching the original video!
    const outPal = prevIdx < BOUQUETS.length
      ? BOUQUETS[prevIdx].petalPalette
      : ['#cc2d27', '#e6c0b8', '#f3a938', '#7e9ee6', '#f7f5f0', '#df76a5'];
    const inPal = clamped < BOUQUETS.length
      ? BOUQUETS[clamped].petalPalette
      : ['#cc2d27', '#e6c0b8', '#f3a938', '#7e9ee6', '#f7f5f0', '#df76a5'];
    this.triggerPetalStorm(outPal, inPal, this.transitionDir, 1.42);

    if (clamped < BOUQUETS.length) {
      const spec = BOUQUETS[clamped];
      this.targetKeyColor.set(spec.lightKey);
      this.targetFillColor.set(spec.lightFill);
      this.targetRimColor.set(spec.lightRim);
      this.targetAmbient = spec.ambientIntensity;
    } else {
      this.targetKeyColor.set('#fffbf2');
      this.targetFillColor.set('#d5cec0');
      this.targetRimColor.set('#fff3db');
      this.targetAmbient = 0.98;
    }
  }

  /** Tints the active sweeping 3D silk ribbon live from the Write-a-Bouquet composer */
  public tintBouquet(index: number, _wrapColor: string, ribbonColor: string): void {
    if (index === this.slideIndex) {
      this.activeRibbonOverride = ribbonColor;
    }
  }

  public triggerCelebrationBurst(): void {
    this.burstEnergy = 1.4;
    const pal = BOUQUETS[Math.min(this.slideIndex, BOUQUETS.length - 1)].petalPalette;
    this.triggerPetalStorm(pal, pal, 1, 1.25);
  }

  public skipIntro(): void {
    if (this.introMode === 'done') return;
    this.introMode = 'done';
    this.introGroup.visible = false;
    this.introSwirlMesh.visible = false;
    this.burstEnergy = 1.0;
    this.callbacks.onLoadProgress?.(100);
    this.callbacks.onIntroBurstStart?.();
    this.callbacks.onIntroComplete?.();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = -(e.clientY / window.innerHeight) * 2 + 1;
    this.pointer.set(nx, ny);

    if (this.isDragging && this.introMode === 'done' && this.slideIndex < 6) {
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      this.dragYaw = THREE.MathUtils.clamp(dx * 0.0022, -0.34, 0.34);
      this.dragPitch = THREE.MathUtils.clamp(dy * 0.0018, -0.22, 0.22);
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.introMode !== 'done' || this.slideIndex >= 6) return;
    this.isDragging = true;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
  };

  private handlePointerUp = (): void => {
    this.isDragging = false;
  };

  private start(): void {
    const tick = () => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.getElapsedTime();
      this.update(dt, elapsed);
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  private updatePetalMesh(
    mesh: THREE.InstancedMesh,
    list: AmbientPetal[],
    palette: string[],
    dt: number,
    elapsed: number,
    isIntroSwirl: boolean,
    isFinale: boolean,
    isFront: boolean,
  ): void {
    const speedBoost = 1 + this.burstEnergy * 4.8 + (isIntroSwirl ? 2.1 : 0);

    for (let i = 0; i < list.length; i++) {
      const pt = list[i];
      pt.phase += dt * pt.orbitSpeed * speedBoost;

      const radialBurst = this.burstEnergy * (isFront ? 1.8 : 2.6);
      const targetX = Math.cos(pt.phase) * (pt.radius + radialBurst) + this.smoothPointer.x * (isFront ? 0.55 : 0.25);
      const targetY =
        Math.sin(pt.phase * 1.25 + i * 0.23) * (pt.radius * 0.62 + radialBurst * 0.5) +
        this.smoothPointer.y * (isFront ? 0.4 : 0.2);
      const targetZ = pt.depthBase + Math.sin(elapsed * 0.35 + i) * 0.35;

      if (!this.reducedMotion) {
        pt.pos.x = THREE.MathUtils.lerp(pt.pos.x, targetX, 1 - Math.exp(-2.6 * dt));
        pt.pos.y = THREE.MathUtils.lerp(pt.pos.y, targetY, 1 - Math.exp(-2.6 * dt));
        pt.pos.z = THREE.MathUtils.lerp(pt.pos.z, targetZ, 1 - Math.exp(-2.2 * dt));
        pt.rot.x += pt.rotVel.x * dt * speedBoost;
        pt.rot.y += pt.rotVel.y * dt * speedBoost;
        pt.rot.z += pt.rotVel.z * dt * speedBoost;
      }

      // Keep center bouquet face clean & legible unless bursting between slides!
      const centerDist = Math.hypot(pt.pos.x, pt.pos.y);
      const centerClear =
        isIntroSwirl || this.burstEnergy > 0.25
          ? 1.0
          : isFront
            ? centerDist < 1.8
              ? Math.max(0.0, (centerDist - 0.9) / 0.9)
              : 1.0
            : 0.9;

      const finalScale = pt.baseScale * centerClear * (1 + this.burstEnergy * 0.55) * (isFinale ? 0.85 : 1.0);
      this.dummy.position.copy(pt.pos);
      this.dummy.rotation.copy(pt.rot);
      this.dummy.scale.setScalar(Math.max(0.001, finalScale));
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);

      mesh.getColorAt(i, this.tmpColor);
      this.tmpColorB.set(palette[pt.colorSlot % palette.length]);
      this.tmpColor.lerp(this.tmpColorB, 1 - Math.exp(-3.4 * dt));
      mesh.setColorAt(i, this.tmpColor);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  private update(dt: number, elapsed: number): void {
    this.smoothPointer.lerp(this.pointer, 1 - Math.exp(-5 * dt));
    if (!this.isDragging) {
      this.dragYaw = THREE.MathUtils.lerp(this.dragYaw, 0, 1 - Math.exp(-3.2 * dt));
      this.dragPitch = THREE.MathUtils.lerp(this.dragPitch, 0, 1 - Math.exp(-3.2 * dt));
    }
    this.smoothYaw = THREE.MathUtils.lerp(this.smoothYaw, this.dragYaw, 1 - Math.exp(-8 * dt));
    this.smoothPitch = THREE.MathUtils.lerp(this.smoothPitch, this.dragPitch, 1 - Math.exp(-8 * dt));

    const lightLerp = 1 - Math.exp(-4.0 * dt);
    this.keyLight.color.lerp(this.targetKeyColor, lightLerp);
    this.fillLight.color.lerp(this.targetFillColor, lightLerp);
    this.rimLight.color.lerp(this.targetRimColor, lightLerp);
    this.ambientLight.intensity = THREE.MathUtils.lerp(this.ambientLight.intensity, this.targetAmbient, lightLerp);

    this.burstEnergy = Math.max(0, this.burstEnergy - dt * 1.18);

    // Preloader macro Scarlet Ranunculus + converging swirling ring + cinematic burst into N° 01
    if (this.introMode !== 'done') {
      this.introTime += dt;
      if (this.introMode === 'assembling') {
        const dur = this.reducedMotion ? 0.5 : 2.1;
        const p = Math.min(1, this.introTime / dur);
        const eased = 1 - Math.pow(1 - p, 2.8);
        this.callbacks.onLoadProgress?.(Math.round(eased * 100));

        // Macro Ranunculus gently opens & settles at center
        this.introFlowerMat.opacity = THREE.MathUtils.clamp((p - 0.14) / 0.65, 0, 1);
        this.introFlowerMesh.scale.setScalar(0.36 + eased * 0.68);
        this.introFlowerMesh.rotation.z = (1 - eased) * -0.75 + elapsed * 0.12;

        // 190 scarlet petals spiral gracefully INWARD from a wide airy ring right into the flower!
        this.introSwirlMesh.visible = true;
        for (let i = 0; i < this.introSwirlData.length; i++) {
          const d = this.introSwirlData[i];
          const lp = THREE.MathUtils.clamp((p - d.delay) / (1 - d.delay * 0.72), 0, 1);
          const le = 1 - Math.pow(1 - lp, 2.6);
          const r = d.radius * (1 - le);
          const ang = d.angle + le * 1.9 + elapsed * 0.35;
          const sc = d.scale * (lp >= 0.96 ? (1 - lp) * 25 : 0.7 + le * 0.35);
          this.dummy.position.set(Math.cos(ang) * r, Math.sin(ang) * r + 0.3, d.z * (1 - le * 0.8));
          this.dummy.rotation.set(
            d.rot.x + elapsed * d.rotVel.x * 0.45,
            d.rot.y + elapsed * d.rotVel.y * 0.45,
            d.rot.z + elapsed * d.rotVel.z * 0.45,
          );
          this.dummy.scale.setScalar(Math.max(0.001, sc));
          this.dummy.updateMatrix();
          this.introSwirlMesh.setMatrixAt(i, this.dummy.matrix);
        }
        this.introSwirlMesh.instanceMatrix.needsUpdate = true;

        if (p >= 1) {
          this.introMode = 'holding';
          this.introTime = 0;
          this.introSwirlMesh.visible = false;
        }
      } else if (this.introMode === 'holding') {
        this.introFlowerMesh.rotation.z += dt * 0.16;
        this.introFlowerMesh.scale.setScalar(1.04 + Math.sin(this.introTime * 3.0) * 0.015);
        if (this.introTime > (this.reducedMotion ? 0.12 : 0.42)) {
          this.introMode = 'bursting';
          this.introTime = 0;
          this.burstEnergy = 1.45;
          // Smooth dark emerald background fade + delicate radial bloom burst (NOT horizontal swipe!)
          this.callbacks.onIntroBurstStart?.();
          this.triggerRadialBloomBurst(BOUQUETS[0].petalPalette, 1.15);
        }
      } else if (this.introMode === 'bursting') {
        const bp = Math.min(1, this.introTime / 0.68);
        const be = 1 - Math.pow(1 - bp, 2);
        this.introFlowerMat.opacity = Math.max(0, 1 - bp * 1.35);
        this.introFlowerMesh.scale.setScalar(1.04 + be * 0.9);
        this.introFlowerMesh.rotation.z += dt * 0.42;
        if (bp >= 1) {
          this.introMode = 'done';
          this.introGroup.visible = false;
          this.callbacks.onIntroComplete?.();
        }
      }
    }

    // Update the cinematic 870-petal directional transition storm!
    if (this.stormProgress < 1.0) {
      this.stormProgress = Math.min(1.0, this.stormProgress + dt / this.stormDuration);
      const sp = this.stormProgress;

      const updatePool = (mesh: THREE.InstancedMesh, list: StormPetal[], isBokeh: boolean) => {
        mesh.visible = true;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          const lp = p.active ? THREE.MathUtils.clamp((sp - p.delay) / Math.max(0.001, 1 - p.delay), 0, 1) : 0;
          if (!p.active || lp <= 0 || lp >= 1) {
            this.dummy.scale.setScalar(0.0001);
            this.dummy.updateMatrix();
            mesh.setMatrixAt(i, this.dummy.matrix);
            continue;
          }

          // Graceful ease-out for incoming petals, fast energetic whip for outgoing petals!
          const t = p.isIncoming ? 1 - Math.pow(1 - lp, 1.85) : Math.pow(lp, 0.92);
          const waveY = Math.sin(lp * Math.PI * p.swirlFreq + p.phase) * p.swirlAmp;
          const waveZ = Math.cos(lp * Math.PI * (p.swirlFreq * 0.8) + p.phase) * p.swirlAmp * 0.6;

          const x = p.origin.x + p.vel.x * t * 1.25;
          const y = p.origin.y + p.vel.y * t * 0.82 + waveY;
          const z = p.origin.z + p.vel.z * t * 0.85 + waveZ;

          // Smooth fade-scale envelope so petals never pop harshly into/out of existence
          const env = Math.sin(lp * Math.PI);
          const sc = p.scale * (isBokeh ? 0.55 + env * 0.55 : 0.42 + env * 0.72);

          this.dummy.position.set(x, y, z);
          if (isBokeh) {
            this.dummy.rotation.set(0, 0, p.rot.z + lp * p.rotVel.z * 0.65);
          } else {
            this.dummy.rotation.set(
              p.rot.x + lp * p.rotVel.x,
              p.rot.y + lp * p.rotVel.y,
              p.rot.z + lp * p.rotVel.z,
            );
          }
          this.dummy.scale.setScalar(Math.max(0.001, sc));
          this.dummy.updateMatrix();
          mesh.setMatrixAt(i, this.dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      };

      updatePool(this.stormOutgoing, this.outgoingList, false);
      updatePool(this.stormIncoming, this.incomingList, false);
      updatePool(this.stormBokeh, this.bokehList, true);
    } else {
      this.stormOutgoing.visible = false;
      this.stormIncoming.visible = false;
      this.stormBokeh.visible = false;
    }

    // Smooth slide choreography
    this.smoothSlide = THREE.MathUtils.lerp(this.smoothSlide, this.slideIndex, 1 - Math.exp(-5.0 * dt));
    const isFinale = this.slideIndex >= 6;
    const finaleBlend = THREE.MathUtils.clamp((this.smoothSlide - 5.25) / 0.8, 0, 1);
    const introVisibility = this.introMode === 'done' ? 1 : this.introMode === 'bursting' ? 0.9 : 0;

    // Finale horizontal fanned order matching the recording:
    // Poppies (03), Dahlias (02), Hydrangea (04), Ranunculus (01), Anemones (05), Sweet peas (06)
    const finaleOrder = [3, 1, 0, 2, 4, 5];
    const finaleXs = [-4.15, -2.52, -0.84, 0.80, 2.52, 4.18];
    const finaleYs = [-1.62, -1.52, -1.28, -1.42, -1.54, -1.60];
    const finaleZs = [0.05, 0.25, -0.35, 0.65, 0.35, 0.15];

    const responsiveScale = THREE.MathUtils.clamp(this.camera.aspect / 1.5, 0.72, 1.06);

    this.bouquetRigs.forEach((rig, idx) => {
      if (introVisibility <= 0.01) {
        rig.group.visible = false;
        rig.opacity = 0;
        return;
      }

      if (!isFinale) {
        // STRICTLY ONE bouquet owns the screen on slides 01..06!
        // Outgoing bouquet sweeps strongly LEFT along with its petal storm, while
        // incoming bouquet drifts smoothly in from slightly right into center!
        const isCurrent = idx === this.slideIndex;
        const isPrev = idx === this.prevSlideIndex && this.stormProgress < 0.72;
        const targetOpacity = isCurrent ? introVisibility : 0;
        rig.opacity = THREE.MathUtils.lerp(
          rig.opacity,
          targetOpacity,
          1 - Math.exp(-(isCurrent ? 4.4 : 6.2) * dt),
        );
        rig.group.visible = rig.opacity > 0.018 && (isCurrent || isPrev);
        if (!rig.group.visible) return;

        const outDriftX = isPrev && !isCurrent ? -this.transitionDir * (1 - rig.opacity) * 2.8 : 0;
        const inDriftX = isCurrent ? this.transitionDir * (1 - rig.opacity) * 1.35 : 0;
        const scaleIn = isCurrent
          ? 0.84 + rig.opacity * 0.16 - this.burstEnergy * 0.04
          : 0.96 - (1 - rig.opacity) * 0.14;
        const floatY = Math.sin(elapsed * 1.15 + idx) * 0.055;
        const driftZ = isCurrent ? 0.15 - this.burstEnergy * 0.45 : -0.65;

        rig.group.position.set(
          this.smoothPointer.x * 0.14 + outDriftX + inDriftX,
          floatY - this.smoothPointer.y * 0.08,
          driftZ,
        );
        rig.group.scale.setScalar(scaleIn * responsiveScale);
        rig.group.rotation.set(
          -this.smoothPointer.y * 0.06 + this.smoothPitch,
          this.smoothPointer.x * 0.14 + this.smoothYaw + (outDriftX + inDriftX) * 0.14,
          Math.sin(elapsed * 0.72 + idx) * 0.016 - (outDriftX + inDriftX) * 0.035,
        );
        rig.mat.opacity = rig.opacity;
        rig.shadowMat.opacity = rig.opacity * 0.9;
        return;
      }

      // Finale fanned lineup (slides 6 & 7)
      rig.group.visible = true;
      rig.opacity = THREE.MathUtils.lerp(rig.opacity, introVisibility, 1 - Math.exp(-5.5 * dt));

      const slot = finaleOrder[idx];
      const fX = finaleXs[slot] * responsiveScale;
      const fY = finaleYs[slot] + (this.slideIndex === 7 ? -0.22 : 0.02) + Math.sin(elapsed * 1.05 + slot * 0.7) * 0.035;
      const fZ = finaleZs[slot];
      const fScale = (slot === 3 ? 0.62 : slot === 2 ? 0.56 : 0.58) * responsiveScale;

      rig.group.position.set(
        THREE.MathUtils.lerp(0, fX, finaleBlend),
        THREE.MathUtils.lerp(-0.35, fY, finaleBlend),
        THREE.MathUtils.lerp(-0.8, fZ, finaleBlend),
      );
      rig.group.scale.setScalar(THREE.MathUtils.lerp(0.42, fScale, finaleBlend));
      rig.group.rotation.set(
        0.02 - this.smoothPointer.y * 0.025,
        (slot - 2.5) * -0.06 + this.smoothPointer.x * 0.04,
        (slot - 2.5) * -0.028,
      );
      rig.mat.opacity = rig.opacity;
      rig.shadowMat.opacity = rig.opacity * 0.6;
      rig.mesh.renderOrder = 2 + slot;
    });

    // Sweeping 3D ribbons
    const activeSpec = BOUQUETS[Math.min(this.slideIndex, BOUQUETS.length - 1)];
    const ribbonHex = this.activeRibbonOverride ?? activeSpec.ribbonColor;
    this.heroRibbonMat.color.lerp(new THREE.Color(ribbonHex), lightLerp);
    this.heroRibbonMat.sheenColor.copy(this.heroRibbonMat.color).offsetHSL(0, -0.06, 0.28);
    this.heroRibbonMat.opacity =
      introVisibility * (1 - finaleBlend) * THREE.MathUtils.clamp(0.84 - this.burstEnergy * 0.22, 0.35, 0.86);
    this.heroRibbonMesh.position.y = Math.sin(elapsed * 1.1) * 0.075 - 0.14;
    this.heroRibbonMesh.rotation.z = Math.sin(elapsed * 0.62) * 0.055;
    this.heroRibbonMesh.rotation.y = this.smoothPointer.x * 0.14 + Math.sin(elapsed * 0.45) * 0.06;
    this.heroRibbonMesh.scale.setScalar(responsiveScale * (1.02 + this.burstEnergy * 0.1));

    this.finaleRibbonMat.opacity = introVisibility * finaleBlend * 0.92;
    this.finaleRibbonMesh.position.y = (this.slideIndex === 7 ? -0.18 : 0.06) + Math.sin(elapsed * 0.9) * 0.035;
    this.finaleRibbonMesh.scale.setScalar(responsiveScale);

    // Swirling rear + front 3D petal layers
    const palette =
      this.introMode === 'assembling' || this.introMode === 'holding'
        ? BOUQUETS[0].petalPalette
        : !isFinale
          ? BOUQUETS[this.slideIndex].petalPalette
          : ['#cc2d27', '#e6c0b8', '#f3a938', '#7e9ee6', '#f7f5f0', '#df76a5'];

    const isIntroSwirl = this.introMode === 'assembling' || this.introMode === 'holding';
    this.updatePetalMesh(this.petalRear, this.rearParticles, palette, dt, elapsed, isIntroSwirl, isFinale, false);
    this.updatePetalMesh(this.petalFront, this.frontParticles, palette, dt, elapsed, isIntroSwirl, isFinale, true);

    // Atelier dust motes
    this.dustPoints.rotation.y = elapsed * 0.025 + this.smoothPointer.x * 0.08;
    this.dustPoints.rotation.x = Math.sin(elapsed * 0.08) * 0.04;
    const dustMat = this.dustPoints.material as THREE.PointsMaterial;
    dustMat.opacity = this.slideIndex === 0 || this.slideIndex === 3 ? 0.52 : 0.22;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.factory.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
