import * as THREE from 'three';

export interface HorrorMaterialLibrary {
  ironDark: THREE.MeshStandardMaterial;
  ironTrim: THREE.MeshStandardMaterial;
  spikeSteel: THREE.MeshStandardMaterial;
  spikeCrimson: THREE.MeshStandardMaterial;
  bone: THREE.MeshStandardMaterial;
  boneJoint: THREE.MeshStandardMaterial;
  stoneObsidian: THREE.MeshStandardMaterial;
  stoneTrim: THREE.MeshStandardMaterial;
  runeCrimson: THREE.MeshStandardMaterial;
  runeSpectral: THREE.MeshStandardMaterial;
  chainMetal: THREE.MeshStandardMaterial;
  groundEarth: THREE.MeshStandardMaterial;
  groundCobble: THREE.MeshStandardMaterial;
  ravenBody: THREE.MeshStandardMaterial;
  ravenWing: THREE.MeshStandardMaterial;
  ravenBeak: THREE.MeshStandardMaterial;
  ravenEye: THREE.MeshStandardMaterial;
  superGold: THREE.MeshStandardMaterial;
  superMuscle: THREE.MeshStandardMaterial;
  superCape: THREE.MeshStandardMaterial;
  wraithShroud: THREE.MeshStandardMaterial;
  batWing: THREE.MeshStandardMaterial;
  silhouetteProp: THREE.MeshStandardMaterial;
  pumpkinOrange: THREE.MeshStandardMaterial;
  pumpkinGlow: THREE.MeshStandardMaterial;
  lanternFlame: THREE.MeshStandardMaterial;
  ghostSheet: THREE.MeshStandardMaterial;
  manorWall: THREE.MeshStandardMaterial;
  roofSlate: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  cauldronBrew: THREE.MeshStandardMaterial;
  horizonRidge: THREE.MeshStandardMaterial;
  woodWeathered: THREE.MeshStandardMaterial;
  scarecrowCloak: THREE.MeshStandardMaterial;
  wispCore: THREE.MeshBasicMaterial;
  cloudSilhouette: THREE.MeshBasicMaterial;
  mistTexture: THREE.CanvasTexture;
  contactShadowTexture: THREE.CanvasTexture;
  groundMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function createCobbleTexture(maxAnisotropy: number): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [cCanvas, cCtx] = makeCanvas(512, 512);
  const [bCanvas, bCtx] = makeCanvas(512, 512);

  cCtx.fillStyle = '#18181b';
  cCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 8;
  const cellW = 512 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + offset + 3;
      const y = r * cellH + 3;
      const w = cellW - 6;
      const h = cellH - 6;

      const shade = 34 + ((r * 13 + c * 29) & 15);
      const moss = ((r * 7 + c * 11) % 5 === 0) ? 8 : 0;
      cCtx.fillStyle = `rgb(${shade}, ${shade + moss}, ${shade + 4})`;
      cCtx.beginPath();
      cCtx.roundRect(x, y, w, h, 8);
      cCtx.fill();

      // Subtle highlight
      cCtx.strokeStyle = 'rgba(255,255,255,0.06)';
      cCtx.lineWidth = 2;
      cCtx.stroke();

      // Bump stone height
      const bVal = 175 + ((r * 19 + c * 31) & 45);
      bCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      bCtx.beginPath();
      bCtx.roundRect(x, y, w, h, 8);
      bCtx.fill();
    }
  }

  // Grit speckle
  for (let i = 0; i < 1800; i++) {
    const px = (i * 73) % 512;
    const py = (i * 137) % 512;
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.04)';
    cCtx.fillRect(px, py, 2, 2);
  }

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(26, 4);
  colorMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(26, 4);
  bumpMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap };
}

function createIronTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#242730';
  ctx.fillRect(0, 0, 256, 256);

  // Vertical brushed grain + rust speckles
  for (let i = 0; i < 650; i++) {
    const x = (i * 41) % 256;
    const y = (i * 97) % 256;
    ctx.fillStyle =
      i % 7 === 0
        ? 'rgba(120, 42, 22, 0.28)'
        : i % 2 === 0
          ? 'rgba(255, 255, 255, 0.05)'
          : 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(x, y, 2, 16);
  }

  // Rivets along seams
  ctx.fillStyle = '#525866';
  for (let y = 16; y < 256; y += 32) {
    ctx.beginPath();
    ctx.arc(16, y, 4, 0, Math.PI * 2);
    ctx.arc(240, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBoneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#d6ccb8';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = (i * 53) % 256;
    const y = (i * 89) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(87, 78, 66, 0.16)' : 'rgba(255, 250, 240, 0.14)';
    ctx.fillRect(x, y, 3, 12);
  }

  // Cracks
  ctx.strokeStyle = 'rgba(41, 37, 36, 0.45)';
  ctx.lineWidth = 1.5;
  for (let c = 0; c < 6; c++) {
    let cx = 30 + c * 40;
    let cy = 20 + (c % 2) * 80;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += ((s + c) % 2 === 0 ? 1 : -1) * 9;
      cy += 22;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createStoneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#1b201d';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 900; i++) {
    const x = (i * 61) % 256;
    const y = (i * 113) % 256;
    ctx.fillStyle =
      i % 9 === 0
        ? 'rgba(34, 84, 61, 0.25)'
        : i % 2 === 0
          ? 'rgba(255,255,255,0.04)'
          : 'rgba(0,0,0,0.28)';
    ctx.fillRect(x, y, 5, 5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSoftRadialTexture(innerColor: string, outerColor: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHorrorMaterialLibrary(
  renderer: THREE.WebGLRenderer,
): HorrorMaterialLibrary {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const { colorMap: groundMap, bumpMap: groundBump } = createCobbleTexture(maxAniso);
  const ironMap = createIronTexture(maxAniso);
  const boneMap = createBoneTexture(maxAniso);
  const stoneMap = createStoneTexture(maxAniso);

  const mistTexture = createSoftRadialTexture(
    'rgba(226, 232, 240, 0.28)',
    'rgba(226, 232, 240, 0)',
  );
  const contactShadowTexture = createSoftRadialTexture(
    'rgba(0, 0, 0, 0.55)',
    'rgba(0, 0, 0, 0)',
  );

  const ironDark = new THREE.MeshStandardMaterial({
    map: ironMap,
    color: 0x3b404d,
    metalness: 0.82,
    roughness: 0.42,
  });

  const ironTrim = new THREE.MeshStandardMaterial({
    color: 0x525866,
    metalness: 0.88,
    roughness: 0.28,
  });

  const spikeSteel = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.92,
    roughness: 0.2,
  });

  const spikeCrimson = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0x450a0a,
    emissiveIntensity: 0.8,
    metalness: 0.72,
    roughness: 0.28,
  });

  const bone = new THREE.MeshStandardMaterial({
    map: boneMap,
    color: 0xe6decb,
    metalness: 0.04,
    roughness: 0.76,
  });

  const boneJoint = new THREE.MeshStandardMaterial({
    color: 0xa89b84,
    metalness: 0.06,
    roughness: 0.88,
  });

  const stoneObsidian = new THREE.MeshStandardMaterial({
    map: stoneMap,
    color: 0x262d28,
    metalness: 0.14,
    roughness: 0.84,
  });

  const stoneTrim = new THREE.MeshStandardMaterial({
    color: 0x181c19,
    metalness: 0.2,
    roughness: 0.58,
  });

  const runeCrimson = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 2.2,
    roughness: 0.25,
    metalness: 0.2,
  });

  const runeSpectral = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.9,
    roughness: 0.25,
    metalness: 0.2,
  });

  const chainMetal = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.85,
    roughness: 0.35,
  });

  const groundEarth = new THREE.MeshStandardMaterial({
    color: 0x171412,
    roughness: 0.94,
    metalness: 0.04,
  });

  const groundCobble = new THREE.MeshStandardMaterial({
    map: groundMap,
    bumpMap: groundBump,
    bumpScale: 0.18,
    roughness: 0.82,
    metalness: 0.08,
  });

  const ravenBody = new THREE.MeshStandardMaterial({
    color: 0x1c1d24,
    metalness: 0.28,
    roughness: 0.42,
  });

  const ravenWing = new THREE.MeshStandardMaterial({
    color: 0x2a2d38,
    metalness: 0.22,
    roughness: 0.58,
  });

  const ravenBeak = new THREE.MeshStandardMaterial({
    color: 0x646b78,
    metalness: 0.65,
    roughness: 0.26,
  });

  const ravenEye = new THREE.MeshStandardMaterial({
    color: 0xff3b3b,
    emissive: 0xef4444,
    emissiveIntensity: 2.6,
    roughness: 0.15,
  });

  const superGold = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 1.45,
    metalness: 0.88,
    roughness: 0.2,
  });

  const superMuscle = new THREE.MeshStandardMaterial({
    color: 0x262636,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.35,
    metalness: 0.38,
    roughness: 0.32,
  });

  const superCape = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.65,
    metalness: 0.12,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });

  const wraithShroud = new THREE.MeshStandardMaterial({
    color: 0x1e1b24,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.5,
    roughness: 0.45,
    metalness: 0.2,
    transparent: true,
    opacity: 0.88,
  });

  const batWing = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.68,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });

  const silhouetteProp = new THREE.MeshStandardMaterial({
    color: 0x181c24,
    roughness: 0.9,
    metalness: 0.06,
  });

  const pumpkinOrange = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.42,
    roughness: 0.65,
    metalness: 0.05,
  });

  const pumpkinGlow = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf97316,
    emissiveIntensity: 2.3,
    roughness: 0.25,
    metalness: 0.0,
  });

  const lanternFlame = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.8,
    roughness: 0.2,
    metalness: 0.0,
  });

  const ghostSheet = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0x64748b,
    emissiveIntensity: 0.45,
    roughness: 0.78,
    metalness: 0.0,
    transparent: true,
    opacity: 0.86,
  });

  const manorWall = new THREE.MeshStandardMaterial({
    map: stoneMap,
    color: 0x262936,
    metalness: 0.14,
    roughness: 0.84,
  });

  const roofSlate = new THREE.MeshStandardMaterial({
    color: 0x161922,
    metalness: 0.24,
    roughness: 0.62,
  });

  const windowGlow = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.95,
    roughness: 0.22,
    metalness: 0.05,
  });

  const cauldronBrew = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x16a34a,
    emissiveIntensity: 2.1,
    roughness: 0.22,
    metalness: 0.08,
  });

  const horizonRidge = new THREE.MeshStandardMaterial({
    color: 0x0f141e,
    roughness: 0.94,
    metalness: 0.04,
  });

  const woodWeathered = new THREE.MeshStandardMaterial({
    color: 0x3b281c,
    roughness: 0.88,
    metalness: 0.05,
  });

  const scarecrowCloak = new THREE.MeshStandardMaterial({
    color: 0x3f2e4d,
    roughness: 0.92,
    metalness: 0.04,
  });

  const wispCore = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  });

  const cloudSilhouette = new THREE.MeshBasicMaterial({
    color: 0x1e293b,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  const allMaterials = [
    ironDark,
    ironTrim,
    spikeSteel,
    spikeCrimson,
    bone,
    boneJoint,
    stoneObsidian,
    stoneTrim,
    runeCrimson,
    runeSpectral,
    chainMetal,
    groundEarth,
    groundCobble,
    ravenBody,
    ravenWing,
    ravenBeak,
    ravenEye,
    superGold,
    superMuscle,
    superCape,
    wraithShroud,
    batWing,
    silhouetteProp,
    pumpkinOrange,
    pumpkinGlow,
    lanternFlame,
    ghostSheet,
    manorWall,
    roofSlate,
    windowGlow,
    cauldronBrew,
    horizonRidge,
    woodWeathered,
    scarecrowCloak,
    wispCore,
    cloudSilhouette,
  ];

  const allTextures = [
    groundMap,
    groundBump,
    ironMap,
    boneMap,
    stoneMap,
    mistTexture,
    contactShadowTexture,
  ];

  return {
    ironDark,
    ironTrim,
    spikeSteel,
    spikeCrimson,
    bone,
    boneJoint,
    stoneObsidian,
    stoneTrim,
    runeCrimson,
    runeSpectral,
    chainMetal,
    groundEarth,
    groundCobble,
    ravenBody,
    ravenWing,
    ravenBeak,
    ravenEye,
    superGold,
    superMuscle,
    superCape,
    wraithShroud,
    batWing,
    silhouetteProp,
    pumpkinOrange,
    pumpkinGlow,
    lanternFlame,
    ghostSheet,
    manorWall,
    roofSlate,
    windowGlow,
    cauldronBrew,
    horizonRidge,
    woodWeathered,
    scarecrowCloak,
    wispCore,
    cloudSilhouette,
    mistTexture,
    contactShadowTexture,
    groundMap,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      allTextures.forEach((t) => t.dispose());
    },
  };
}
