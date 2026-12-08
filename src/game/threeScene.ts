import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BIRD_RADIUS,
  FloppyPhysicsWorld,
  GROUND_HEIGHT,
  PIPE_WIDTH,
  WRAITH_RADIUS,
} from './physicsWorld';
import {
  createHazardRig,
  createPillarPairRig,
  createRavenRig,
  disposeObject3D,
  type BirdCrashMode,
  type HazardRig,
  type PillarPairRig,
  type RavenRig,
} from './threeModels';
import { createHorrorMaterialLibrary, type HorrorMaterialLibrary } from './threeTextures';
import type { CameraMode, ObstacleStyle, Particle, SkyTheme } from './types';

const WORLD_SCALE = 0.03; // 100px = 3.0 Three.js units

interface ThemeVisuals {
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  mistHex: number;
  moonHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  keyHex: number;
  rimHex: number;
}

const THEME_VISUALS: Record<SkyTheme, ThemeVisuals> = {
  crypt: {
    skyHex: 0x090d16,
    fogHex: 0x0b101b,
    fogDensity: 0.032,
    mistHex: 0xcbd5e1,
    moonHex: 0xe2e8f0,
    hemiSkyHex: 0x475569,
    hemiGroundHex: 0x18181b,
    keyHex: 0xcbd5e1,
    rimHex: 0xdc2626,
  },
  bloodmoon: {
    skyHex: 0x1d060b,
    fogHex: 0x2a0810,
    fogDensity: 0.034,
    mistHex: 0xfca5a5,
    moonHex: 0xef4444,
    hemiSkyHex: 0x991b1b,
    hemiGroundHex: 0x140608,
    keyHex: 0xfca5a5,
    rimHex: 0xef4444,
  },
  spectral: {
    skyHex: 0x061915,
    fogHex: 0x08231d,
    fogDensity: 0.033,
    mistHex: 0x6ee7b7,
    moonHex: 0xa7f3d0,
    hemiSkyHex: 0x065f46,
    hemiGroundHex: 0x0a1411,
    keyHex: 0xa7f3d0,
    rimHex: 0x10b981,
  },
};

export interface ThreeRenderState {
  theme: SkyTheme;
  cameraMode: CameraMode;
  showHitboxes: boolean;
  godMode: boolean;
  scrollOffset: number;
  interpAlpha: number;
  elapsedMs: number;
  dtSec: number;
  flapIntensity: number;
  lightningAlpha: number;
  flashAlpha: number;
  shakeOffset: { x: number; y: number };
  particles: Particle[];
  crashMode: BirdCrashMode;
  crashElapsedSec: number;
  splatElapsedSec: number;
}

interface ShatterChunk {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  vrx: number;
  vry: number;
  sx: number;
  sy: number;
  sz: number;
  life: number;
  maxLife: number;
  colorHex: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

// Reusable math objects (zero GC inside render loop)
const _dummy = new THREE.Object3D();
const _targetColor = new THREE.Color();
const _camPos3P = new THREE.Vector3();
const _camPos1P = new THREE.Vector3();
const _look3P = new THREE.Vector3();
const _look1P = new THREE.Vector3();
const _moon3P = new THREE.Vector3();
const _moon1P = new THREE.Vector3();

export class FloppyThreeScene {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly isSoftwareGl: boolean;

  private container: HTMLElement;
  private mats: HorrorMaterialLibrary;
  private envRT: THREE.WebGLRenderTarget;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private lightningLight: THREE.DirectionalLight;
  private ravenAuraLight: THREE.PointLight;
  private fog: THREE.FogExp2;

  private moonGroup: THREE.Group;
  private moonMesh: THREE.Mesh;
  private moonFaceGroup: THREE.Group;
  private moonEyes: THREE.Mesh[] = [];
  private moonMouth: THREE.Mesh;
  private groundCobbleMesh: THREE.Mesh;
  private contactShadowMesh: THREE.Mesh;

  private raven: RavenRig;
  private pillarRigs = new Map<number, PillarPairRig>();
  private hazardRigs = new Map<number, HazardRig>();

  // Instanced cemetery props, funny horror flourishes & volumetric-style fog banks
  private tombstoneInstanced: THREE.InstancedMesh;
  private tombstoneRightInstanced: THREE.InstancedMesh;
  private treeInstanced: THREE.InstancedMesh;
  private pumpkinInstanced: THREE.InstancedMesh;
  private pumpkinRightInstanced: THREE.InstancedMesh;
  private pumpkinStemInstanced: THREE.InstancedMesh;
  private pumpkinStemRightInstanced: THREE.InstancedMesh;
  private postInstanced: THREE.InstancedMesh;
  private postRightInstanced: THREE.InstancedMesh;
  private lanternGlowInstanced: THREE.InstancedMesh;
  private lanternGlowRightInstanced: THREE.InstancedMesh;
  private handArmInstanced: THREE.InstancedMesh;
  private handPalmInstanced: THREE.InstancedMesh;
  private ghostActors: Array<{
    root: THREE.Group;
    leftArm: THREE.Mesh;
    rightArm: THREE.Mesh;
    baseX: number;
    baseZ: number;
    phase: number;
  }> = [];
  private mistMaterial: THREE.MeshBasicMaterial;
  private mistPlanes: THREE.Mesh[] = [];
  private mistSeeds: Array<{
    x: number;
    y: number;
    z: number;
    speed: number;
    scaleX: number;
    scaleY: number;
    phase: number;
  }> = [];
  private particleInstanced: THREE.InstancedMesh;
  private debrisInstanced: THREE.InstancedMesh;
  private debrisPool: ShatterChunk[] = [];
  private lastGroundTopY = 500;
  private lastBirdAnchorPx = 120;

  // Ground splash/splat decals
  private splatGroup: THREE.Group;
  private splatPuddleMesh: THREE.Mesh;
  private splatRingMesh: THREE.Mesh;

  // Debug hitboxes container
  private debugGroup: THREE.Group;
  private debugBoxGeo: THREE.BoxGeometry;
  private debugSphereGeo: THREE.SphereGeometry;
  private debugMatPipe: THREE.MeshBasicMaterial;
  private debugMatMoving: THREE.MeshBasicMaterial;
  private debugMatSensor: THREE.MeshBasicMaterial;
  private debugMatDanger: THREE.MeshBasicMaterial;

  private currentTheme: SkyTheme = 'crypt';
  private hasInitCam = false;
  private smoothCamY = 8;
  private smoothCamPitch = 0;
  private smoothFpY = 8;
  private smoothFpPitch = 0;
  private camBlend = 0; // 0 = third-person, 1 = first-person
  private fpRoll = 0;
  private activePipeIds = new Set<number>();
  private activeHazardIds = new Set<number>();

  private tombstoneSeeds: Array<{ x: number; z: number; scale: number; rotY: number }> = [];
  private treeSeeds: Array<{ x: number; z: number; scale: number; rotY: number }> = [];

  private contextLost = false;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const rect = container.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(420, Math.floor(rect.height));
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.scene = new THREE.Scene();
    const initTheme = THEME_VISUALS.crypt;
    this.scene.background = new THREE.Color(initTheme.skyHex);
    this.fog = new THREE.FogExp2(initTheme.fogHex, initTheme.fogDensity);
    this.scene.fog = this.fog;

    // Studio Environment Reflections via RoomEnvironment + PMREMGenerator
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.2, 160);

    // Materials library
    this.mats = createHorrorMaterialLibrary(this.renderer);

    // 3-Point + Horror Rim & Aura Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(
      initTheme.hemiSkyHex,
      initTheme.hemiGroundHex,
      0.95,
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(initTheme.keyHex, 1.85);
    this.keyLight.position.set(8, 22, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 55;
    this.keyLight.shadow.camera.left = -18;
    this.keyLight.shadow.camera.right = 18;
    this.keyLight.shadow.camera.top = 18;
    this.keyLight.shadow.camera.bottom = -18;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(initTheme.rimHex, 1.35);
    this.rimLight.position.set(-10, 8, -12);
    this.scene.add(this.rimLight);

    this.lightningLight = new THREE.DirectionalLight(0xe2e8f0, 0);
    this.lightningLight.position.set(2, 24, 6);
    this.scene.add(this.lightningLight);

    this.ravenAuraLight = new THREE.PointLight(0xef4444, 2.2, 7.5, 1.8);
    this.scene.add(this.ravenAuraLight);

    // Endless Ground Terrain & Cobblestone Track
    const earthPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 110),
      this.mats.groundEarth,
    );
    earthPlane.rotation.x = -Math.PI / 2;
    earthPlane.position.set(0, -0.04, -22);
    earthPlane.receiveShadow = true;
    this.scene.add(earthPlane);

    this.groundCobbleMesh = new THREE.Mesh(
      new THREE.BoxGeometry(110, 1.6, 5.2),
      this.mats.groundCobble,
    );
    this.groundCobbleMesh.position.set(0, -0.8, 0);
    this.groundCobbleMesh.receiveShadow = true;
    this.scene.add(this.groundCobbleMesh);

    // Expressive Haunted Moon in sky (sly grin normally, startled wide-eyed face when God Mode activates)
    this.moonGroup = new THREE.Group();
    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 24, 20),
      new THREE.MeshBasicMaterial({ color: initTheme.moonHex, fog: false }),
    );
    this.moonGroup.add(this.moonMesh);

    this.moonFaceGroup = new THREE.Group();
    this.moonGroup.add(this.moonFaceGroup);
    const moonFeatureMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, fog: false });
    const moonEyeGeo = new THREE.SphereGeometry(0.32, 10, 10);
    for (const ex of [-0.72, 0.72]) {
      const eye = new THREE.Mesh(moonEyeGeo, moonFeatureMat);
      eye.position.set(ex, 0.42, 2.42);
      eye.scale.set(1, 0.72, 0.45);
      this.moonFaceGroup.add(eye);
      this.moonEyes.push(eye);
    }
    const moonMouthGeo = new THREE.TorusGeometry(0.45, 0.11, 8, 16, Math.PI);
    moonMouthGeo.rotateZ(Math.PI);
    this.moonMouth = new THREE.Mesh(moonMouthGeo, moonFeatureMat);
    this.moonMouth.position.set(0, -0.38, 2.45);
    this.moonFaceGroup.add(this.moonMouth);

    this.moonGroup.position.set(14, 15, -34);
    this.scene.add(this.moonGroup);

    // Contact Shadow beneath Raven
    this.contactShadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 1.2),
      new THREE.MeshBasicMaterial({
        map: this.mats.contactShadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.45,
      }),
    );
    this.contactShadowMesh.rotation.x = -Math.PI / 2;
    this.contactShadowMesh.position.set(0, 0.03, 0);
    this.scene.add(this.contactShadowMesh);

    // Instanced Tombstones & Crooked Dead Trees
    const tombGeo = new THREE.BoxGeometry(0.95, 1.85, 0.38);
    tombGeo.translate(0, 0.92, 0);
    this.tombstoneInstanced = new THREE.InstancedMesh(tombGeo, this.mats.silhouetteProp, 34);
    this.tombstoneInstanced.frustumCulled = false;
    this.tombstoneInstanced.receiveShadow = true;

    this.tombstoneRightInstanced = new THREE.InstancedMesh(tombGeo, this.mats.silhouetteProp, 34);
    this.tombstoneRightInstanced.frustumCulled = false;
    this.tombstoneRightInstanced.visible = false;

    for (let i = 0; i < 34; i++) {
      this.tombstoneSeeds.push({
        x: -36 + i * 2.3 + (i % 3) * 0.4,
        z: -4.2 - ((i * 7) % 14),
        scale: 0.75 + ((i * 11) % 6) * 0.12,
        rotY: ((i % 5) - 2) * 0.18,
      });
    }
    this.scene.add(this.tombstoneInstanced, this.tombstoneRightInstanced);

    const treeGeo = new THREE.ConeGeometry(1.1, 6.2, 6);
    treeGeo.translate(0, 3.1, 0);
    this.treeInstanced = new THREE.InstancedMesh(treeGeo, this.mats.silhouetteProp, 22);
    this.treeInstanced.frustumCulled = false;
    for (let i = 0; i < 22; i++) {
      this.treeSeeds.push({
        x: -38 + i * 3.7,
        z: -8.5 - ((i * 5) % 14),
        scale: 0.8 + ((i * 13) % 5) * 0.22,
        rotY: i * 0.7,
      });
    }
    this.scene.add(this.treeInstanced);

    // Funny Horror Flourish 1: Bouncing Jack-o'-Lantern Pumpkins along the cemetery curb
    const pumpkinGeo = new THREE.SphereGeometry(0.42, 12, 10);
    pumpkinGeo.scale(1.15, 0.84, 1.15);
    pumpkinGeo.translate(0, 0.35, 0);
    this.pumpkinInstanced = new THREE.InstancedMesh(pumpkinGeo, this.mats.pumpkinOrange, 16);
    this.pumpkinInstanced.frustumCulled = false;
    this.pumpkinRightInstanced = new THREE.InstancedMesh(pumpkinGeo, this.mats.pumpkinOrange, 16);
    this.pumpkinRightInstanced.frustumCulled = false;
    this.pumpkinRightInstanced.visible = false;

    const stemGeo = new THREE.CylinderGeometry(0.05, 0.08, 0.24, 5);
    stemGeo.translate(0, 0.78, 0);
    this.pumpkinStemInstanced = new THREE.InstancedMesh(stemGeo, this.mats.stoneTrim, 16);
    this.pumpkinStemInstanced.frustumCulled = false;
    this.pumpkinStemRightInstanced = new THREE.InstancedMesh(stemGeo, this.mats.stoneTrim, 16);
    this.pumpkinStemRightInstanced.frustumCulled = false;
    this.pumpkinStemRightInstanced.visible = false;
    this.scene.add(
      this.pumpkinInstanced,
      this.pumpkinRightInstanced,
      this.pumpkinStemInstanced,
      this.pumpkinStemRightInstanced,
    );

    // Funny Horror Flourish 2: Flickering Roadside Iron Lantern Posts
    const postGeo = new THREE.CylinderGeometry(0.06, 0.09, 2.3, 6);
    postGeo.translate(0, 1.15, 0);
    this.postInstanced = new THREE.InstancedMesh(postGeo, this.mats.ironDark, 14);
    this.postInstanced.frustumCulled = false;
    this.postRightInstanced = new THREE.InstancedMesh(postGeo, this.mats.ironDark, 14);
    this.postRightInstanced.frustumCulled = false;
    this.postRightInstanced.visible = false;

    const glowGeo = new THREE.OctahedronGeometry(0.22, 0);
    glowGeo.translate(0, 2.42, 0);
    this.lanternGlowInstanced = new THREE.InstancedMesh(glowGeo, this.mats.lanternFlame, 14);
    this.lanternGlowInstanced.frustumCulled = false;
    this.lanternGlowRightInstanced = new THREE.InstancedMesh(glowGeo, this.mats.lanternFlame, 14);
    this.lanternGlowRightInstanced.frustumCulled = false;
    this.lanternGlowRightInstanced.visible = false;
    this.scene.add(
      this.postInstanced,
      this.postRightInstanced,
      this.lanternGlowInstanced,
      this.lanternGlowRightInstanced,
    );

    // Funny Horror Flourish 3: Waving Skeletal Arms reaching out from graves
    const armGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.85, 6);
    armGeo.translate(0, 0.42, 0);
    this.handArmInstanced = new THREE.InstancedMesh(armGeo, this.mats.bone, 16);
    this.handArmInstanced.frustumCulled = false;

    const palmGeo = new THREE.BoxGeometry(0.24, 0.22, 0.08);
    palmGeo.translate(0, 0.92, 0);
    this.handPalmInstanced = new THREE.InstancedMesh(palmGeo, this.mats.bone, 16);
    this.handPalmInstanced.frustumCulled = false;
    this.scene.add(this.handArmInstanced, this.handPalmInstanced);

    // Funny Horror Flourish 4: Bobbing Goofy-Eyed Cemetery Sheet Ghosts
    const ghostBodyGeo = new THREE.ConeGeometry(0.44, 1.15, 10);
    const ghostHeadGeo = new THREE.SphereGeometry(0.29, 10, 10);
    const ghostArmGeo = new THREE.CapsuleGeometry(0.075, 0.26, 4, 6);
    const ghostEyeGeo = new THREE.SphereGeometry(0.07, 8, 8);
    for (let i = 0; i < 6; i++) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(ghostBodyGeo, this.mats.ghostSheet);
      body.position.y = 0.58;
      root.add(body);

      const head = new THREE.Mesh(ghostHeadGeo, this.mats.ghostSheet);
      head.position.y = 1.18;
      root.add(head);

      const leftArm = new THREE.Mesh(ghostArmGeo, this.mats.ghostSheet);
      leftArm.position.set(0, 0.86, -0.36);
      leftArm.rotation.x = -0.5;
      root.add(leftArm);

      const rightArm = new THREE.Mesh(ghostArmGeo, this.mats.ghostSheet);
      rightArm.position.set(0, 0.86, 0.36);
      rightArm.rotation.x = 0.5;
      root.add(rightArm);

      for (const ez of [-0.11, 0.11]) {
        const eye = new THREE.Mesh(ghostEyeGeo, this.mats.ravenEye);
        eye.position.set(-0.22, 1.22, ez);
        root.add(eye);
        const frontEye = new THREE.Mesh(ghostEyeGeo, this.mats.ravenEye);
        frontEye.position.set(ez, 1.22, 0.23);
        root.add(frontEye);
      }

      const actor = {
        root,
        leftArm,
        rightArm,
        baseX: -28 + i * 11.5,
        baseZ: -4.4 - (i % 3) * 2.2,
        phase: i * 1.35,
      };
      this.scene.add(root);
      this.ghostActors.push(actor);
    }

    // Multi-layered Rolling 3D Environmental Fog Banks
    const mistGeo = new THREE.PlaneGeometry(11, 3.6);
    this.mistMaterial = new THREE.MeshBasicMaterial({
      map: this.mats.mistTexture,
      color: initTheme.mistHex,
      transparent: true,
      depthWrite: false,
      opacity: 0.36,
      side: THREE.DoubleSide,
    });

    for (let i = 0; i < 24; i++) {
      const isForeground = i % 6 === 0;
      const isUpperHaze = i % 4 === 2;
      const m = new THREE.Mesh(mistGeo, this.mistMaterial);
      const seed = {
        x: -28 + i * 2.6,
        y: isUpperHaze ? 5.5 + (i % 3) * 2.4 : 0.75 + (i % 3) * 0.55,
        z: isForeground ? 1.8 : -1.5 - (i % 5) * 3.1,
        speed: isForeground ? 0.62 : 0.28 + (i % 4) * 0.08,
        scaleX: isUpperHaze ? 1.45 : 0.95 + (i % 3) * 0.25,
        scaleY: isUpperHaze ? 1.35 : 0.85 + (i % 2) * 0.25,
        phase: i * 0.9,
      };
      m.position.set(seed.x, seed.y, seed.z);
      m.scale.set(seed.scaleX, seed.scaleY, 1);
      this.scene.add(m);
      this.mistPlanes.push(m);
      this.mistSeeds.push(seed);
    }

    // 3D Splash Ring & Splat Puddle on Ground Impact
    this.splatGroup = new THREE.Group();
    this.splatGroup.visible = false;

    this.splatPuddleMesh = new THREE.Mesh(
      new THREE.CircleGeometry(1.15, 20),
      new THREE.MeshBasicMaterial({
        color: 0x991b1b,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    this.splatPuddleMesh.rotation.x = -Math.PI / 2;
    this.splatPuddleMesh.position.y = 0.04;

    this.splatRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 0.88, 24),
      new THREE.MeshBasicMaterial({
        color: 0xe4e4e7,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.splatRingMesh.rotation.x = -Math.PI / 2;
    this.splatRingMesh.position.y = 0.06;

    this.splatGroup.add(this.splatPuddleMesh, this.splatRingMesh);
    this.scene.add(this.splatGroup);

    // 3D Particle Pool (InstancedMesh)
    const partGeo = new THREE.DodecahedronGeometry(0.11, 0);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleInstanced = new THREE.InstancedMesh(partGeo, partMat, 64);
    this.particleInstanced.frustumCulled = false;
    this.particleInstanced.count = 0;
    this.scene.add(this.particleInstanced);

    // 3D Obstacle Shatter Debris Pool (chunky tumbling blocks for Super-Bird smashes)
    const debrisGeo = new THREE.BoxGeometry(0.36, 0.32, 0.38);
    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.55,
      metalness: 0.35,
    });
    this.debrisInstanced = new THREE.InstancedMesh(debrisGeo, debrisMat, 64);
    this.debrisInstanced.frustumCulled = false;
    this.debrisInstanced.count = 0;
    this.debrisInstanced.castShadow = !this.isSoftwareGl;
    this.scene.add(this.debrisInstanced);

    for (let i = 0; i < 64; i++) {
      this.debrisPool.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        vrx: 0,
        vry: 0,
        sx: 1,
        sy: 1,
        sz: 1,
        life: 0,
        maxLife: 1,
        colorHex: 0x525866,
      });
    }

    // Articulated 3D Raven
    this.raven = createRavenRig(this.mats);
    this.scene.add(this.raven.root);

    // Debug wireframe helpers
    this.debugGroup = new THREE.Group();
    this.debugGroup.visible = false;
    this.scene.add(this.debugGroup);
    this.debugBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.debugSphereGeo = new THREE.SphereGeometry(1, 12, 10);
    this.debugMatPipe = new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true });
    this.debugMatMoving = new THREE.MeshBasicMaterial({ color: 0xec4899, wireframe: true });
    this.debugMatSensor = new THREE.MeshBasicMaterial({ color: 0x10b981, wireframe: true });
    this.debugMatDanger = new THREE.MeshBasicMaterial({ color: 0xef4444, wireframe: true });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public resize(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private applyTheme(theme: SkyTheme): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    const tv = THEME_VISUALS[theme];

    _targetColor.setHex(tv.skyHex);
    (this.scene.background as THREE.Color).copy(_targetColor);
    this.fog.color.setHex(tv.fogHex);
    this.fog.density = tv.fogDensity;

    this.hemiLight.color.setHex(tv.hemiSkyHex);
    this.hemiLight.groundColor.setHex(tv.hemiGroundHex);
    this.keyLight.color.setHex(tv.keyHex);
    this.rimLight.color.setHex(tv.rimHex);
    this.mistMaterial.color.setHex(tv.mistHex);
    (this.moonMesh.material as THREE.MeshBasicMaterial).color.setHex(tv.moonHex);
  }

  public spawnShatterBurst(
    px: number,
    py: number,
    style?: ObstacleStyle,
    hazardKind?: 'wraith' | 'bat',
  ): void {
    const wx = (px - this.lastBirdAnchorPx) * WORLD_SCALE;
    const wy = Math.max(0.5, (this.lastGroundTopY - py) * WORLD_SCALE);

    const palette =
      hazardKind === 'wraith'
        ? [0xef4444, 0x991b1b, 0x27272a, 0xfbbf24]
        : hazardKind === 'bat'
          ? [0x27272a, 0xef4444, 0x3f3f46, 0xfbbf24]
          : style === 'bone_totem'
            ? [0xe6decb, 0xa89b84, 0xdc2626, 0xfbbf24]
            : style === 'thorn_monolith'
              ? [0x262d28, 0x10b981, 0x181c19, 0xfbbf24]
              : [0x3b404d, 0x525866, 0xcbd5e1, 0xfbbf24];

    let spawned = 0;
    for (let i = 0; i < this.debrisPool.length && spawned < 14; i++) {
      const c = this.debrisPool[i];
      if (c.active) continue;

      const spreadAng = (spawned / 14) * Math.PI * 2 + Math.random() * 0.4;
      c.active = true;
      c.x = wx + (Math.random() - 0.5) * 0.7;
      c.y = wy + (Math.random() - 0.5) * 0.9;
      c.z = (Math.random() - 0.5) * 0.8;
      c.vx = 4.5 + Math.random() * 6.5;
      c.vy = Math.sin(spreadAng) * 5.2 + 2.5 + Math.random() * 2.5;
      c.vz = Math.cos(spreadAng) * 4.5 + (Math.random() - 0.5) * 3.0;
      c.rx = Math.random() * Math.PI;
      c.ry = Math.random() * Math.PI;
      c.vrx = (Math.random() - 0.5) * 14;
      c.vry = (Math.random() - 0.5) * 14;
      c.sx = 0.65 + Math.random() * 1.1;
      c.sy = 0.65 + Math.random() * 1.1;
      c.sz = 0.65 + Math.random() * 1.1;
      c.life = 0;
      c.maxLife = 0.85 + Math.random() * 0.35;
      c.colorHex = palette[spawned % palette.length];
      spawned += 1;
    }
  }

  public render(world: FloppyPhysicsWorld, state: ThreeRenderState): void {
    if (this.contextLost) return;

    this.applyTheme(state.theme);

    const groundTopY = world.height - GROUND_HEIGHT;
    const playableH = Math.max(120, groundTopY);
    const playableWorldH = playableH * WORLD_SCALE;
    const birdAnchorPx = Math.max(88, Math.min(world.width * 0.28, 160));
    this.lastGroundTopY = groundTopY;
    this.lastBirdAnchorPx = birdAnchorPx;
    const toWorldX = (px: number) => (px - birdAnchorPx) * WORLD_SCALE;
    const toWorldY = (py: number) => (groundTopY - py) * WORLD_SCALE;

    const alpha = state.interpAlpha;
    const birdPxX = THREE.MathUtils.lerp(world.prevBirdPos.x, world.bird.position.x, alpha);
    const birdPxY = THREE.MathUtils.lerp(world.prevBirdPos.y, world.bird.position.y, alpha);

    const birdWX = toWorldX(birdPxX);
    const birdWY = Math.max(state.crashMode === 'splat' ? 0.28 : 0.45, toWorldY(birdPxY));
    const elapsedSec = state.elapsedMs * 0.001;

    if (!this.hasInitCam) {
      this.smoothCamY = playableWorldH * 0.48 + (birdWY - playableWorldH * 0.48) * 0.14;
      this.smoothFpY = birdWY;
      this.hasInitCam = true;
    }

    // Smoothly blend camera mode (0 = 3P side view, 1 = 1P raven eye)
    const targetBlend = state.cameraMode === 'first-person' ? 1 : 0;
    this.camBlend = THREE.MathUtils.damp(this.camBlend, targetBlend, 8.5, state.dtSec);
    if (Math.abs(this.camBlend - targetBlend) < 0.002) {
      this.camBlend = targetBlend;
    }

    // Hide raven body in 1P so beak/head never clips the near plane
    this.raven.root.visible = this.camBlend < 0.65;
    const showRightCorridor = this.camBlend > 0.25;
    this.tombstoneRightInstanced.visible = showRightCorridor;
    this.pumpkinRightInstanced.visible = showRightCorridor;
    this.pumpkinStemRightInstanced.visible = showRightCorridor;
    this.postRightInstanced.visible = showRightCorridor;
    this.lanternGlowRightInstanced.visible = showRightCorridor;

    // 1. Update Raven 3D Transform & Wing / Super-Bird / Crash Kinematics
    this.raven.root.position.set(birdWX, birdWY, 0);
    this.raven.updateAnimation(
      elapsedSec,
      state.flapIntensity,
      world.bird.velocity.y,
      world.isIdle,
      state.crashMode,
      state.crashElapsedSec,
      state.godMode,
      state.dtSec,
    );

    // Ground Splash Ring & Splat Puddle
    if (state.crashMode === 'splat') {
      this.splatGroup.visible = true;
      this.splatGroup.position.set(birdWX, 0, 0);

      const tSplat = state.splatElapsedSec;
      const puddleScale = THREE.MathUtils.clamp(0.45 + tSplat * 4.5, 0.45, 1.35);
      this.splatPuddleMesh.scale.set(puddleScale, puddleScale * 0.78, 1);

      const ringScale = 0.6 + tSplat * 6.8;
      this.splatRingMesh.scale.setScalar(ringScale);
      (this.splatRingMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0,
        0.78 - tSplat * 1.4,
      );
    } else {
      this.splatGroup.visible = false;
    }

    // Aura light follows raven (shifts to blazing golden-crimson in God Mode)
    this.ravenAuraLight.position.set(birdWX + 0.4, birdWY + 0.3, 1.6);
    _targetColor.setHex(state.godMode ? 0xfbbf24 : 0xef4444);
    this.ravenAuraLight.color.lerp(_targetColor, 0.2);
    this.ravenAuraLight.intensity = THREE.MathUtils.damp(
      this.ravenAuraLight.intensity,
      state.godMode ? 4.2 : 2.2,
      8,
      state.dtSec,
    );
    this.ravenAuraLight.distance = THREE.MathUtils.damp(
      this.ravenAuraLight.distance,
      state.godMode ? 12 : 7.5,
      8,
      state.dtSec,
    );

    // Contact shadow on cobblestone ground
    const heightRatio = THREE.MathUtils.clamp(birdWY / playableWorldH, 0, 1);
    this.contactShadowMesh.position.set(birdWX, 0.03, 0);
    const shadowScale = 1.25 - heightRatio * 0.7;
    this.contactShadowMesh.scale.set(shadowScale, shadowScale, 1);
    (this.contactShadowMesh.material as THREE.MeshBasicMaterial).opacity =
      0.52 * (1 - heightRatio * 0.85);

    // 2. Scroll Ground Cobble UV & Background Cemetery Props
    const scrollWorld = state.scrollOffset * WORLD_SCALE;
    this.mats.groundMap.offset.x = scrollWorld * 0.14;

    const tombWrap = 78;
    for (let i = 0; i < this.tombstoneSeeds.length; i++) {
      const s = this.tombstoneSeeds[i];
      const wrappedX = ((((s.x - scrollWorld * 0.55 + 39) % tombWrap) + tombWrap) % tombWrap) - 39;
      _dummy.position.set(wrappedX, 0, s.z);
      _dummy.rotation.set(0, s.rotY, i % 4 === 0 ? 0.08 : -0.04);
      _dummy.scale.setScalar(s.scale);
      _dummy.updateMatrix();
      this.tombstoneInstanced.setMatrixAt(i, _dummy.matrix);

      if (showRightCorridor) {
        _dummy.position.set(wrappedX + 1.2, 0, -s.z);
        _dummy.rotation.set(0, -s.rotY, i % 3 === 0 ? -0.07 : 0.04);
        _dummy.updateMatrix();
        this.tombstoneRightInstanced.setMatrixAt(i, _dummy.matrix);
      }
    }
    this.tombstoneInstanced.instanceMatrix.needsUpdate = true;
    if (showRightCorridor) {
      this.tombstoneRightInstanced.instanceMatrix.needsUpdate = true;
    }

    const treeWrap = 82;
    for (let i = 0; i < this.treeSeeds.length; i++) {
      const s = this.treeSeeds[i];
      const wrappedX = ((((s.x - scrollWorld * 0.32 + 41) % treeWrap) + treeWrap) % treeWrap) - 41;
      _dummy.position.set(wrappedX, 0, s.z);
      _dummy.rotation.set(0, s.rotY, ((i % 3) - 1) * 0.06);
      _dummy.scale.setScalar(s.scale);
      _dummy.updateMatrix();
      this.treeInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.treeInstanced.instanceMatrix.needsUpdate = true;

    // Bouncing roadside Jack-o'-Lantern pumpkins
    const pumpkinWrap = 64;
    for (let i = 0; i < 16; i++) {
      const baseX = -32 + i * 4.1;
      const wrappedX = ((((baseX - scrollWorld + 32) % pumpkinWrap) + pumpkinWrap) % pumpkinWrap) - 32;
      const hop = Math.abs(Math.sin(elapsedSec * 3.4 + i * 0.85)) * 0.16;
      const tilt = Math.sin(elapsedSec * 3.4 + i * 0.85) * 0.14;
      const pScale = 0.85 + (i % 3) * 0.14;

      _dummy.position.set(wrappedX, hop, -2.95);
      _dummy.rotation.set(0, i * 0.6, tilt);
      _dummy.scale.setScalar(pScale);
      _dummy.updateMatrix();
      this.pumpkinInstanced.setMatrixAt(i, _dummy.matrix);
      this.pumpkinStemInstanced.setMatrixAt(i, _dummy.matrix);

      if (showRightCorridor) {
        _dummy.position.set(wrappedX + 1.8, hop, 2.95);
        _dummy.rotation.set(0, -i * 0.6, -tilt);
        _dummy.updateMatrix();
        this.pumpkinRightInstanced.setMatrixAt(i, _dummy.matrix);
        this.pumpkinStemRightInstanced.setMatrixAt(i, _dummy.matrix);
      }
    }
    this.pumpkinInstanced.instanceMatrix.needsUpdate = true;
    this.pumpkinStemInstanced.instanceMatrix.needsUpdate = true;
    if (showRightCorridor) {
      this.pumpkinRightInstanced.instanceMatrix.needsUpdate = true;
      this.pumpkinStemRightInstanced.instanceMatrix.needsUpdate = true;
    }

    // Flickering roadside wrought-iron lantern posts
    const postWrap = 70;
    for (let i = 0; i < 14; i++) {
      const baseX = -35 + i * 5.0;
      const wrappedX = ((((baseX - scrollWorld + 35) % postWrap) + postWrap) % postWrap) - 35;
      const flicker = 0.86 + Math.sin(elapsedSec * 11 + i * 1.9) * 0.18;

      _dummy.position.set(wrappedX, 0, -2.65);
      _dummy.rotation.set(0, 0, (i % 2 === 0 ? 1 : -1) * 0.03);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      this.postInstanced.setMatrixAt(i, _dummy.matrix);

      _dummy.scale.setScalar(flicker);
      _dummy.updateMatrix();
      this.lanternGlowInstanced.setMatrixAt(i, _dummy.matrix);

      if (showRightCorridor) {
        _dummy.position.set(wrappedX + 2.5, 0, 2.65);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        this.postRightInstanced.setMatrixAt(i, _dummy.matrix);

        _dummy.scale.setScalar(flicker);
        _dummy.updateMatrix();
        this.lanternGlowRightInstanced.setMatrixAt(i, _dummy.matrix);
      }
    }
    this.postInstanced.instanceMatrix.needsUpdate = true;
    this.lanternGlowInstanced.instanceMatrix.needsUpdate = true;
    if (showRightCorridor) {
      this.postRightInstanced.instanceMatrix.needsUpdate = true;
      this.lanternGlowRightInstanced.instanceMatrix.needsUpdate = true;
    }

    // Waving skeletal arms popping out beside graves
    const handWrap = 72;
    for (let i = 0; i < 16; i++) {
      const baseX = -34 + i * 4.5;
      const wrappedX = ((((baseX - scrollWorld * 0.55 + 36) % handWrap) + handWrap) % handWrap) - 36;
      const wave = Math.sin(elapsedSec * (state.godMode ? 8.5 : 4.2) + i * 1.2) * 0.36;
      const zPos = -3.8 - (i % 4) * 1.9;

      _dummy.position.set(wrappedX, 0, zPos);
      _dummy.rotation.set(0, (i % 3) * 0.4, wave);
      _dummy.scale.setScalar(0.95 + (i % 3) * 0.12);
      _dummy.updateMatrix();
      this.handArmInstanced.setMatrixAt(i, _dummy.matrix);
      this.handPalmInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.handArmInstanced.instanceMatrix.needsUpdate = true;
    this.handPalmInstanced.instanceMatrix.needsUpdate = true;

    // Cute-creepy bobbing cemetery sheet ghosts
    const ghostWrap = 69;
    for (let i = 0; i < this.ghostActors.length; i++) {
      const g = this.ghostActors[i];
      const wrappedX =
        ((((g.baseX - scrollWorld * 0.58 + 34.5) % ghostWrap) + ghostWrap) % ghostWrap) - 34.5;
      const bobY = (state.godMode ? 0.35 : 0.85) + Math.sin(elapsedSec * 2.6 + g.phase) * 0.38;
      const sideZ = showRightCorridor && i % 2 === 1 ? -g.baseZ : g.baseZ;
      g.root.position.set(wrappedX, bobY, sideZ);
      g.root.rotation.y = state.godMode
        ? elapsedSec * 5.5 + g.phase
        : Math.sin(elapsedSec * 1.2 + g.phase) * 0.35;
      g.leftArm.rotation.z = Math.sin(elapsedSec * 7.2 + g.phase) * 0.55;
      g.rightArm.rotation.z = -Math.sin(elapsedSec * 7.2 + g.phase) * 0.55;
    }

    // Multi-layered rolling 3D fog banks (rotate slightly toward camera in 1P)
    const mistWrap = 76;
    for (let i = 0; i < this.mistPlanes.length; i++) {
      const m = this.mistPlanes[i];
      const seed = this.mistSeeds[i];
      const driftX = seed.x - scrollWorld * seed.speed - elapsedSec * 0.45;
      const wrappedX = ((((driftX + 38) % mistWrap) + mistWrap) % mistWrap) - 38;
      m.position.x = wrappedX;
      m.position.y = seed.y + Math.sin(elapsedSec * 0.9 + seed.phase) * 0.32;
      m.rotation.y = this.camBlend * (Math.PI * 0.44);
    }

    // 3. Sync 3D Horror Pillar Rigs with Matter.js Obstacles (sub-frame interpolated)
    this.activePipeIds.clear();
    const pillarWidthW = PIPE_WIDTH * WORLD_SCALE;
    const pillarHeightW = playableWorldH + 5;

    for (const obs of world.pipes) {
      this.activePipeIds.add(obs.id);
      let rig = this.pillarRigs.get(obs.id);
      if (!rig) {
        rig = createPillarPairRig(
          this.mats,
          obs.style,
          obs.motion,
          pillarWidthW,
          pillarHeightW,
          playableWorldH,
        );
        this.scene.add(rig.root);
        this.pillarRigs.set(obs.id, rig);
      }

      const pipePxX = THREE.MathUtils.lerp(obs.prevX, obs.topPipe.position.x, alpha);
      const topLipPx = THREE.MathUtils.lerp(
        obs.prevTopLipY,
        obs.gapCenterY - obs.gapHeight * 0.5,
        alpha,
      );
      const bottomLipPx = THREE.MathUtils.lerp(
        obs.prevBottomLipY,
        obs.gapCenterY + obs.gapHeight * 0.5,
        alpha,
      );

      rig.root.position.set(toWorldX(pipePxX), 0, 0);
      rig.topAnchor.position.y = toWorldY(topLipPx);
      rig.bottomAnchor.position.y = toWorldY(bottomLipPx);
      rig.topAnchor.visible = !obs.topBroken;
      rig.bottomAnchor.visible = !obs.bottomBroken;
    }

    for (const [id, rig] of this.pillarRigs.entries()) {
      if (!this.activePipeIds.has(id)) {
        this.scene.remove(rig.root);
        disposeObject3D(rig.root);
        this.pillarRigs.delete(id);
      }
    }

    // 4. Sync 3D Roaming Hazards (Wraiths & Bats, sub-frame interpolated)
    this.activeHazardIds.clear();
    for (const h of world.hazards) {
      this.activeHazardIds.add(h.id);
      let rig = this.hazardRigs.get(h.id);
      if (!rig) {
        rig = createHazardRig(this.mats, h.kind);
        this.scene.add(rig.root);
        this.hazardRigs.set(h.id, rig);
      }
      const hx = THREE.MathUtils.lerp(h.prevX, h.body.position.x, alpha);
      const hy = THREE.MathUtils.lerp(h.prevY, h.body.position.y, alpha);
      rig.root.position.set(toWorldX(hx), toWorldY(hy), 0);
      rig.updateAnimation(elapsedSec, h.phase);
    }

    for (const [id, rig] of this.hazardRigs.entries()) {
      if (!this.activeHazardIds.has(id)) {
        this.scene.remove(rig.root);
        disposeObject3D(rig.root);
        this.hazardRigs.delete(id);
      }
    }

    // 5. Update 3D Particle Pool & Obstacle Shatter Debris Pool
    const pCount = Math.min(64, state.particles.length);
    this.particleInstanced.count = pCount;
    for (let i = 0; i < pCount; i++) {
      const p = state.particles[i];
      _dummy.position.set(toWorldX(p.x), toWorldY(p.y), ((i % 5) - 2) * 0.14);
      const s = (p.size / 3) * p.alpha;
      _dummy.scale.setScalar(Math.max(0.05, s));
      _dummy.rotation.set(p.life * 0.2, p.life * 0.3, 0);
      _dummy.updateMatrix();
      this.particleInstanced.setMatrixAt(i, _dummy.matrix);
      _targetColor.set(p.color);
      this.particleInstanced.setColorAt(i, _targetColor);
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) {
      this.particleInstanced.instanceColor.needsUpdate = true;
    }

    let dCount = 0;
    for (let i = 0; i < this.debrisPool.length; i++) {
      const c = this.debrisPool[i];
      if (!c.active) continue;
      c.life += state.dtSec;
      if (c.life >= c.maxLife) {
        c.active = false;
        continue;
      }
      c.x += c.vx * state.dtSec;
      c.y += c.vy * state.dtSec;
      c.z += c.vz * state.dtSec;
      c.vy -= 18 * state.dtSec;
      c.rx += c.vrx * state.dtSec;
      c.ry += c.vry * state.dtSec;

      const fade = 1 - c.life / c.maxLife;
      _dummy.position.set(c.x, Math.max(0.1, c.y), c.z);
      _dummy.rotation.set(c.rx, c.ry, c.rx * 0.5);
      _dummy.scale.set(c.sx * fade, c.sy * fade, c.sz * fade);
      _dummy.updateMatrix();
      this.debrisInstanced.setMatrixAt(dCount, _dummy.matrix);
      _targetColor.setHex(c.colorHex);
      this.debrisInstanced.setColorAt(dCount, _targetColor);
      dCount += 1;
    }
    this.debrisInstanced.count = dCount;
    if (dCount > 0) {
      this.debrisInstanced.instanceMatrix.needsUpdate = true;
      if (this.debrisInstanced.instanceColor) {
        this.debrisInstanced.instanceColor.needsUpdate = true;
      }
    }

    // 6. Lightning & Crash Lighting Response
    this.lightningLight.intensity = state.lightningAlpha * 5.5;
    if (state.flashAlpha > 0.05) {
      this.rimLight.intensity = 1.35 + state.flashAlpha * 4.5;
    } else {
      this.rimLight.intensity = 1.35;
    }

    // 7. Dynamic 3D Camera (Smoothly blended between Side View and First-Person Raven View)
    const godFovBoost = state.godMode ? 2.5 : 0;
    const targetFov = THREE.MathUtils.lerp(44 + godFovBoost, 74 + godFovBoost, this.camBlend);
    if (Math.abs(targetFov - this.camera.fov) > 0.05) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    const fovRad3P = THREE.MathUtils.degToRad(44 * 0.5);
    const neededDist = (playableWorldH * 0.53) / Math.tan(fovRad3P);
    const camZ3P = THREE.MathUtils.clamp(neededDist, 14.5, 30);

    const lookCenterX = THREE.MathUtils.clamp(
      (world.width * 0.5 - birdAnchorPx) * WORLD_SCALE * 0.72,
      1.2,
      5.5,
    );

    const targetCamY3P = playableWorldH * 0.48 + (birdWY - playableWorldH * 0.48) * 0.14;
    this.smoothCamY = THREE.MathUtils.damp(this.smoothCamY, targetCamY3P, 6, state.dtSec);

    const shakeX = state.shakeOffset.x * WORLD_SCALE * 1.4;
    const shakeY = state.shakeOffset.y * WORLD_SCALE * 1.4;

    _camPos3P.set(lookCenterX + 1.1 + shakeX, this.smoothCamY + 0.5 + shakeY, camZ3P);

    const targetPitch3P = world.isIdle
      ? 0
      : THREE.MathUtils.clamp(-world.bird.velocity.y * 0.008, -0.06, 0.06);
    this.smoothCamPitch = THREE.MathUtils.damp(this.smoothCamPitch, targetPitch3P, 5, state.dtSec);
    _look3P.set(lookCenterX, playableWorldH * 0.47 + this.smoothCamPitch * 6, 0);

    // First-person cockpit camera inside the raven looking straight down +X (silky damped pitch & height)
    const targetFpPitchOffset = world.isIdle
      ? Math.sin(elapsedSec * 3.2) * 0.3
      : state.crashMode === 'splat'
        ? -0.35
        : THREE.MathUtils.clamp(-world.bird.velocity.y * 0.42, -3.5, 2.5);
    this.smoothFpPitch = THREE.MathUtils.damp(
      this.smoothFpPitch,
      targetFpPitchOffset,
      9.5,
      state.dtSec,
    );

    const targetFpY = state.crashMode === 'splat' ? 0.36 : birdWY + 0.14;
    this.smoothFpY = THREE.MathUtils.damp(this.smoothFpY, targetFpY, 34, state.dtSec);
    _camPos1P.set(birdWX + 0.32 + shakeX * 0.6, this.smoothFpY + shakeY * 0.6, 0);
    _look1P.set(birdWX + 14, this.smoothFpY + this.smoothFpPitch, 0);

    this.camera.position.lerpVectors(_camPos3P, _camPos1P, this.camBlend);
    const lookTarget = _look3P.lerp(_look1P, this.camBlend);
    this.camera.lookAt(lookTarget);

    // Subtle flight bank & hilarious crash spin roll in First-Person
    if (this.camBlend > 0.02) {
      if (state.crashMode === 'spin') {
        this.fpRoll += state.dtSec * 10.5;
      } else if (state.crashMode === 'splat') {
        this.fpRoll = THREE.MathUtils.damp(this.fpRoll, 0.42, 10, state.dtSec);
      } else {
        const targetRoll = world.isIdle
          ? Math.sin(elapsedSec * 2.2) * 0.025
          : THREE.MathUtils.clamp(-world.bird.velocity.y * 0.008, -0.045, 0.045);
        this.fpRoll = THREE.MathUtils.damp(this.fpRoll, targetRoll, 7.5, state.dtSec);
      }
      this.camera.rotateZ(this.fpRoll * this.camBlend);
    } else {
      this.fpRoll = 0;
    }

    // Keep moon in clear view and rotate its expressive spooky face toward the active camera
    _moon3P.set(lookCenterX + 11, playableWorldH * 0.82, -36);
    _moon1P.set(birdWX + 46, playableWorldH * 0.72, -5.5);
    this.moonGroup.position.lerpVectors(_moon3P, _moon1P, this.camBlend);
    this.moonFaceGroup.rotation.y = -this.camBlend * (Math.PI * 0.5);
    const eyeScale = state.godMode ? 1.38 : 1.0;
    const eyeSquint = state.godMode ? 1.38 : 0.72;
    for (let i = 0; i < this.moonEyes.length; i++) {
      this.moonEyes[i].scale.set(
        THREE.MathUtils.damp(this.moonEyes[i].scale.x, eyeScale, 10, state.dtSec),
        THREE.MathUtils.damp(this.moonEyes[i].scale.y, eyeSquint, 10, state.dtSec),
        0.45,
      );
    }
    this.moonMouth.scale.set(
      THREE.MathUtils.damp(this.moonMouth.scale.x, state.godMode ? 0.75 : 1.15, 10, state.dtSec),
      THREE.MathUtils.damp(this.moonMouth.scale.y, state.godMode ? 1.65 : 0.85, 10, state.dtSec),
      1,
    );

    this.keyLight.position.set(lookCenterX + 6, playableWorldH + 10, 14);
    this.keyLight.target.position.set(lookCenterX, playableWorldH * 0.4, 0);

    // 8. Optional Matter.js 3D Hitbox Wireframes
    this.debugGroup.visible = state.showHitboxes;
    if (state.showHitboxes) {
      this.syncDebugHitboxes(world, toWorldX, toWorldY);
    }

    this.renderer.render(this.scene, this.camera);
  }

  private syncDebugHitboxes(
    world: FloppyPhysicsWorld,
    toWorldX: (px: number) => number,
    toWorldY: (py: number) => number,
  ): void {
    while (this.debugGroup.children.length > 0) {
      this.debugGroup.remove(this.debugGroup.children[0]);
    }

    // Bird collider
    const birdMesh = new THREE.Mesh(this.debugSphereGeo, this.debugMatDanger);
    birdMesh.position.set(toWorldX(world.bird.position.x), toWorldY(world.bird.position.y), 0);
    birdMesh.scale.setScalar(BIRD_RADIUS * WORLD_SCALE);
    this.debugGroup.add(birdMesh);

    // Pillars & sensors
    for (const obs of world.pipes) {
      const mat = obs.motion === 'static' ? this.debugMatPipe : this.debugMatMoving;
      for (const body of [obs.topPipe, obs.bottomPipe]) {
        const w = (body.bounds.max.x - body.bounds.min.x) * WORLD_SCALE;
        const h = (body.bounds.max.y - body.bounds.min.y) * WORLD_SCALE;
        const m = new THREE.Mesh(this.debugBoxGeo, mat);
        m.position.set(toWorldX(body.position.x), toWorldY(body.position.y), 0);
        m.scale.set(w, h, PIPE_WIDTH * WORLD_SCALE);
        this.debugGroup.add(m);
      }

      const sW = (obs.scoreSensor.bounds.max.x - obs.scoreSensor.bounds.min.x) * WORLD_SCALE;
      const sH = (obs.scoreSensor.bounds.max.y - obs.scoreSensor.bounds.min.y) * WORLD_SCALE;
      const sMesh = new THREE.Mesh(this.debugBoxGeo, this.debugMatSensor);
      sMesh.position.set(
        toWorldX(obs.scoreSensor.position.x),
        toWorldY(obs.scoreSensor.position.y),
        0,
      );
      sMesh.scale.set(sW, sH, 1.2);
      this.debugGroup.add(sMesh);
    }

    // Hazards
    for (const h of world.hazards) {
      const m = new THREE.Mesh(this.debugSphereGeo, this.debugMatDanger);
      m.position.set(toWorldX(h.body.position.x), toWorldY(h.body.position.y), 0);
      m.scale.setScalar(WRAITH_RADIUS * WORLD_SCALE);
      this.debugGroup.add(m);
    }
  }

  public dispose(): void {
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.onContextRestoredBound,
    );

    for (const rig of this.pillarRigs.values()) {
      disposeObject3D(rig.root);
    }
    this.pillarRigs.clear();

    for (const rig of this.hazardRigs.values()) {
      disposeObject3D(rig.root);
    }
    this.hazardRigs.clear();

    disposeObject3D(this.scene);
    this.debugBoxGeo.dispose();
    this.debugSphereGeo.dispose();
    this.debugMatPipe.dispose();
    this.debugMatMoving.dispose();
    this.debugMatSensor.dispose();
    this.debugMatDanger.dispose();
    this.mats.dispose();
    this.envRT.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
