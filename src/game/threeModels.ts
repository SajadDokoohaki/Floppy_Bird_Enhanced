import * as THREE from 'three';
import type { ObstacleMotion, ObstacleStyle } from './types';
import type { HorrorMaterialLibrary } from './threeTextures';

export type BirdCrashMode = 'none' | 'spin' | 'splat';

export interface RavenRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  leftInnerWing: THREE.Group;
  leftOuterWing: THREE.Group;
  rightInnerWing: THREE.Group;
  rightOuterWing: THREE.Group;
  updateAnimation: (
    elapsedSec: number,
    flapIntensity: number,
    velocityY: number,
    isIdle: boolean,
    crashMode: BirdCrashMode,
    crashElapsedSec: number,
    godMode: boolean,
    dt: number,
  ) => void;
}

export interface PillarPairRig {
  root: THREE.Group;
  topAnchor: THREE.Group;
  bottomAnchor: THREE.Group;
  runeMeshes: THREE.Mesh[];
}

export interface HazardRig {
  root: THREE.Group;
  updateAnimation: (elapsedSec: number, phase: number) => void;
}

function createWingFeatherShape(length: number, chord: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(length * 0.45, chord * 0.6, length, chord * 0.15);
  shape.lineTo(length * 0.88, -chord * 0.25);
  shape.lineTo(length * 0.65, -chord * 0.14);
  shape.lineTo(length * 0.42, -chord * 0.34);
  shape.lineTo(length * 0.2, -chord * 0.18);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

export function createRavenRig(mats: HorrorMaterialLibrary): RavenRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 1. Sculpted torso (streamlined teardrop ellipsoid)
  const torsoGeo = new THREE.SphereGeometry(0.46, 20, 16);
  torsoGeo.scale(1.22, 0.92, 0.88);
  const torso = new THREE.Mesh(torsoGeo, mats.ravenBody);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Breast / collar feather ruff
  const ruffGeo = new THREE.ConeGeometry(0.36, 0.44, 12);
  ruffGeo.rotateZ(-Math.PI / 2);
  const ruff = new THREE.Mesh(ruffGeo, mats.ravenWing);
  ruff.position.set(0.24, -0.02, 0);
  ruff.castShadow = true;
  bodyGroup.add(ruff);

  // 2. Articulated Head & Crest
  const headGroup = new THREE.Group();
  headGroup.position.set(0.44, 0.18, 0);
  bodyGroup.add(headGroup);

  const skullGeo = new THREE.SphereGeometry(0.29, 16, 14);
  skullGeo.scale(1.12, 0.98, 0.92);
  const skull = new THREE.Mesh(skullGeo, mats.ravenBody);
  skull.castShadow = true;
  headGroup.add(skull);

  // Ruffled crown feathers
  for (let i = 0; i < 3; i++) {
    const crestGeo = new THREE.ConeGeometry(0.055, 0.28 - i * 0.04, 6);
    const crest = new THREE.Mesh(crestGeo, mats.ravenWing);
    crest.position.set(-0.08 - i * 0.07, 0.26 - i * 0.03, 0);
    crest.rotation.z = 0.65 + i * 0.22;
    headGroup.add(crest);
  }

  // Curved hooked upper & lower beak
  const upperBeakGeo = new THREE.ConeGeometry(0.11, 0.44, 8);
  upperBeakGeo.rotateZ(-Math.PI / 2 - 0.12);
  const upperBeak = new THREE.Mesh(upperBeakGeo, mats.ravenBeak);
  upperBeak.position.set(0.38, -0.02, 0);
  upperBeak.castShadow = true;
  headGroup.add(upperBeak);

  const lowerBeakGeo = new THREE.ConeGeometry(0.075, 0.3, 8);
  lowerBeakGeo.rotateZ(-Math.PI / 2 + 0.08);
  const lowerBeak = new THREE.Mesh(lowerBeakGeo, mats.ravenBeak);
  lowerBeak.position.set(0.32, -0.09, 0);
  headGroup.add(lowerBeak);

  // Glowing crimson eyes (both sides)
  const eyeGeo = new THREE.SphereGeometry(0.068, 10, 10);
  const eyeSocketGeo = new THREE.SphereGeometry(0.088, 10, 10);
  for (const side of [-1, 1]) {
    const socket = new THREE.Mesh(eyeSocketGeo, mats.stoneTrim);
    socket.position.set(0.16, 0.06, side * 0.21);
    headGroup.add(socket);

    const eye = new THREE.Mesh(eyeGeo, mats.ravenEye);
    eye.position.set(0.18, 0.06, side * 0.23);
    headGroup.add(eye);
  }

  // 3. Fanning Tail Feathers
  const tailGroup = new THREE.Group();
  tailGroup.position.set(-0.48, 0.02, 0);
  bodyGroup.add(tailGroup);

  const tailFeatherGeo = new THREE.BoxGeometry(0.55, 0.03, 0.14);
  for (let i = -2; i <= 2; i++) {
    const feather = new THREE.Mesh(tailFeatherGeo, mats.ravenWing);
    feather.position.set(-0.24, 0, i * 0.085);
    feather.rotation.y = i * 0.16;
    feather.rotation.z = -0.08;
    feather.castShadow = true;
    tailGroup.add(feather);
  }

  // 4. Tucked Talons
  const talonGeo = new THREE.CylinderGeometry(0.025, 0.02, 0.22, 6);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(talonGeo, mats.ravenBeak);
    leg.position.set(-0.08, -0.4, side * 0.16);
    leg.rotation.z = 0.55;
    bodyGroup.add(leg);
  }

  // 5. Two-Joint Articulated Wings (Left = -Z, Right = +Z)
  const innerWingGeo = createWingFeatherShape(0.62, 0.48);
  const outerWingGeo = createWingFeatherShape(0.68, 0.36);

  const buildWing = (side: -1 | 1) => {
    const innerGroup = new THREE.Group();
    innerGroup.position.set(0.04, 0.12, side * 0.34);

    const innerMesh = new THREE.Mesh(innerWingGeo, mats.ravenBody);
    // Point wing span outward along Z
    innerMesh.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
    if (side === -1) innerMesh.scale.z = -1;
    innerMesh.castShadow = true;
    innerGroup.add(innerMesh);

    const outerGroup = new THREE.Group();
    outerGroup.position.set(0, 0, side * 0.54);
    innerGroup.add(outerGroup);

    const outerMesh = new THREE.Mesh(outerWingGeo, mats.ravenWing);
    outerMesh.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
    if (side === -1) outerMesh.scale.z = -1;
    outerMesh.castShadow = true;
    outerGroup.add(outerMesh);

    // Muscular bicep bulge & golden battle gauntlet cuff (visible in God Mode)
    const bicepGeo = new THREE.SphereGeometry(0.16, 12, 10);
    bicepGeo.scale(1.15, 0.92, 1.35);
    const bicep = new THREE.Mesh(bicepGeo, mats.superMuscle);
    bicep.position.set(0.06, 0.06, side * 0.28);
    bicep.castShadow = true;
    innerGroup.add(bicep);

    const cuffGeo = new THREE.TorusGeometry(0.13, 0.036, 8, 14);
    const cuff = new THREE.Mesh(cuffGeo, mats.superGold);
    cuff.position.set(0.03, 0.03, side * 0.48);
    innerGroup.add(cuff);

    bodyGroup.add(innerGroup);
    return { innerGroup, outerGroup, bicep, cuff };
  };

  const left = buildWing(-1);
  const right = buildWing(1);

  // 6. Super-Bird Muscular Anatomy, Hero Crest & Flowing Cape (toggled by God Mode)
  const superGroup = new THREE.Group();
  superGroup.visible = false;
  bodyGroup.add(superGroup);

  // Broad heroic chest / pectoral muscle plates + abs
  const pecGeo = new THREE.SphereGeometry(0.28, 14, 12);
  pecGeo.scale(1.1, 0.95, 0.95);
  for (const side of [-1, 1]) {
    const pec = new THREE.Mesh(pecGeo, mats.superMuscle);
    pec.position.set(0.26, -0.02, side * 0.22);
    pec.castShadow = true;
    superGroup.add(pec);
  }

  // Sculpted golden chest crest emblem
  const emblemGeo = new THREE.OctahedronGeometry(0.14, 0);
  emblemGeo.scale(0.65, 1.15, 1.0);
  const emblem = new THREE.Mesh(emblemGeo, mats.superGold);
  emblem.position.set(0.5, 0.0, 0);
  superGroup.add(emblem);

  // Massive deltoid shoulder armor pads
  const shoulderGeo = new THREE.SphereGeometry(0.24, 14, 12);
  shoulderGeo.scale(1.15, 1.05, 1.1);
  const shoulderRingGeo = new THREE.TorusGeometry(0.22, 0.035, 8, 14);
  shoulderRingGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const deltoid = new THREE.Mesh(shoulderGeo, mats.superMuscle);
    deltoid.position.set(0.08, 0.2, side * 0.4);
    deltoid.castShadow = true;
    superGroup.add(deltoid);

    const pauldron = new THREE.Mesh(shoulderRingGeo, mats.superGold);
    pauldron.position.set(0.08, 0.2, side * 0.42);
    superGroup.add(pauldron);
  }

  // Swept-back golden energy crest & fierce brow on the skull
  const headAuraGroup = new THREE.Group();
  headAuraGroup.visible = false;
  headGroup.add(headAuraGroup);

  for (let i = 0; i < 3; i++) {
    const hornGeo = new THREE.ConeGeometry(0.075, 0.42 - i * 0.05, 7);
    const horn = new THREE.Mesh(hornGeo, mats.superGold);
    horn.position.set(-0.08 - i * 0.08, 0.3 - i * 0.03, 0);
    horn.rotation.z = 0.72 + i * 0.22;
    headAuraGroup.add(horn);
  }

  // Flowing crimson hero cape trailing behind shoulders
  const capePivot = new THREE.Group();
  capePivot.position.set(-0.22, 0.26, 0);
  superGroup.add(capePivot);

  const capeShape = new THREE.Shape();
  capeShape.moveTo(0, -0.26);
  capeShape.lineTo(0, 0.26);
  capeShape.quadraticCurveTo(-0.55, 0.42, -1.15, 0.48);
  capeShape.lineTo(-1.02, 0.0);
  capeShape.lineTo(-1.15, -0.48);
  capeShape.quadraticCurveTo(-0.55, -0.42, 0, -0.26);
  const capeGeo = new THREE.ExtrudeGeometry(capeShape, {
    depth: 0.035,
    bevelEnabled: false,
  });
  capeGeo.rotateX(Math.PI / 2);
  const capeMesh = new THREE.Mesh(capeGeo, mats.superCape);
  capeMesh.castShadow = true;
  capePivot.add(capeMesh);

  let smoothPitch = 0;
  let smoothBank = 0;
  let smoothFreq = 7.2;
  let smoothAmp = 0.5;
  let wingPhase = 0;
  let superBlend = 0;
  let spinZ = 0;
  let spinX = 0;
  let spinY = 0;

  const updateAnimation = (
    elapsedSec: number,
    flapIntensity: number,
    velocityY: number,
    isIdle: boolean,
    crashMode: BirdCrashMode,
    crashElapsedSec: number,
    godMode: boolean,
    dt: number,
  ) => {
    const targetSuper = godMode ? 1 : 0;
    superBlend = THREE.MathUtils.damp(superBlend, targetSuper, 8.5, dt);
    if (Math.abs(superBlend - targetSuper) < 0.002) {
      superBlend = targetSuper;
    }

    // Scale overall silhouette up to 1.58x in Super-Bird God Mode
    root.scale.setScalar(1 + superBlend * 0.58);

    const muscleVis = superBlend > 0.02;
    superGroup.visible = muscleVis;
    headAuraGroup.visible = muscleVis;
    left.bicep.visible = muscleVis;
    left.cuff.visible = muscleVis;
    right.bicep.visible = muscleVis;
    right.cuff.visible = muscleVis;
    if (muscleVis) {
      const ms = Math.max(0.05, superBlend);
      superGroup.scale.setScalar(ms);
      headAuraGroup.scale.setScalar(ms);
      left.bicep.scale.setScalar(ms);
      left.cuff.scale.setScalar(ms);
      right.bicep.scale.setScalar(ms);
      right.cuff.scale.setScalar(ms);
    }
    if (crashMode === 'spin') {
      // Comical twisted ragdoll corkscrew spin in mid-air
      spinZ += dt * 16.5;
      spinX += dt * 11.2;
      spinY += dt * 9.4;

      bodyGroup.rotation.set(spinX, spinY, spinZ);

      // Rubbery squash-and-stretch wobble on bonk
      const wobble = 1 + Math.sin(crashElapsedSec * 28) * 0.16;
      bodyGroup.scale.set(wobble, 1 / wobble, 1);

      // Frantic asynchronous flailing wings & crooked head wobble
      right.innerGroup.rotation.x = Math.sin(elapsedSec * 38) * 1.15;
      right.outerGroup.rotation.x = Math.cos(elapsedSec * 44) * 0.9;
      left.innerGroup.rotation.x = Math.cos(elapsedSec * 36) * 1.15;
      left.outerGroup.rotation.x = Math.sin(elapsedSec * 42) * 0.9;

      headGroup.rotation.set(
        Math.cos(elapsedSec * 22) * 0.55,
        Math.sin(elapsedSec * 19) * 0.45,
        Math.sin(elapsedSec * 28) * 0.65,
      );
      tailGroup.rotation.z = Math.sin(elapsedSec * 32) * 0.55;
      tailGroup.scale.set(1, 1, 1.45);
      return;
    }

    if (crashMode === 'splat') {
      // Hilarious rubbery pancake splat flat on the cobblestones
      const bounce = Math.exp(-crashElapsedSec * 8.5) * Math.sin(crashElapsedSec * 36) * 0.28;
      const sx = 1.72 + bounce;
      const sy = Math.max(0.16, 0.21 - bounce * 0.25);
      const sz = 1.65 + bounce;

      bodyGroup.scale.set(
        THREE.MathUtils.damp(bodyGroup.scale.x, sx, 26, dt),
        THREE.MathUtils.damp(bodyGroup.scale.y, sy, 26, dt),
        THREE.MathUtils.damp(bodyGroup.scale.z, sz, 26, dt),
      );
      bodyGroup.rotation.set(
        THREE.MathUtils.damp(bodyGroup.rotation.x, 0.08, 22, dt),
        THREE.MathUtils.damp(bodyGroup.rotation.y, 0.25, 22, dt),
        THREE.MathUtils.damp(bodyGroup.rotation.z, 0.12, 22, dt),
      );
      bodyGroup.position.y = THREE.MathUtils.damp(bodyGroup.position.y, -0.22, 26, dt);

      // Wings splayed flat outward
      right.innerGroup.rotation.set(0.05, -0.35, 0);
      right.outerGroup.rotation.set(0.05, 0.2, 0);
      left.innerGroup.rotation.set(-0.05, 0.35, 0);
      left.outerGroup.rotation.set(-0.05, -0.2, 0);

      // Dizzy crooked head twist
      headGroup.rotation.set(0.2, 0.35, -0.55 + Math.sin(elapsedSec * 14) * 0.08);
      tailGroup.rotation.z = 0;
      tailGroup.scale.set(1.2, 1, 1.5);
      return;
    }

    // Reset crash transforms smoothly back to normal / muscular super flight
    spinZ = 0;
    spinX = 0;
    spinY = 0;
    const targetBodyScaleY = 1 + superBlend * 0.08;
    const targetBodyScaleZ = 1 + superBlend * 0.18;
    bodyGroup.scale.set(
      THREE.MathUtils.damp(bodyGroup.scale.x, 1 + superBlend * 0.06, 18, dt),
      THREE.MathUtils.damp(bodyGroup.scale.y, targetBodyScaleY, 18, dt),
      THREE.MathUtils.damp(bodyGroup.scale.z, targetBodyScaleZ, 18, dt),
    );
    bodyGroup.position.y = THREE.MathUtils.damp(bodyGroup.position.y, 0, 18, dt);
    bodyGroup.rotation.y = THREE.MathUtils.damp(bodyGroup.rotation.y, 0, 18, dt);

    // Continuous monotonic wing phase (eliminates phase teleportation on flap)
    const targetFreq = isIdle ? 7.2 : 7.6 + flapIntensity * 11.2 + superBlend * 1.4;
    const targetAmp = isIdle ? 0.5 : 0.34 + flapIntensity * 0.62;
    smoothFreq = THREE.MathUtils.damp(smoothFreq, targetFreq, 12, dt);
    smoothAmp = THREE.MathUtils.damp(smoothAmp, targetAmp, 12, dt);
    wingPhase = (wingPhase + dt * smoothFreq) % (Math.PI * 200);

    const shoulderAngle = Math.sin(wingPhase) * smoothAmp;
    // Outer wing lags behind inner wing for organic feather whip
    const wristAngle = Math.sin(wingPhase - 0.85) * (smoothAmp * 0.74);

    right.innerGroup.rotation.x = -shoulderAngle;
    right.outerGroup.rotation.x = -wristAngle;
    left.innerGroup.rotation.x = shoulderAngle;
    left.outerGroup.rotation.x = wristAngle;

    // Slight sweep back on downstroke
    right.innerGroup.rotation.y = Math.cos(wingPhase) * 0.14;
    left.innerGroup.rotation.y = -Math.cos(wingPhase) * 0.14;

    // Billowing hero cape in Super-Bird God Mode
    if (muscleVis) {
      capePivot.rotation.z =
        0.18 + Math.sin(elapsedSec * 14) * 0.16 + flapIntensity * 0.24 - smoothPitch * 0.35;
    }

    // Tail fans open on flap
    tailGroup.rotation.z = -0.18 + Math.sin(wingPhase) * 0.12 - flapIntensity * 0.25;
    const tailSpread = 1 + flapIntensity * 0.28;
    tailGroup.scale.set(1, 1, tailSpread);

    // Body pitch & subtle bank roll
    const targetPitch = isIdle
      ? Math.sin(elapsedSec * 3.2) * 0.08
      : THREE.MathUtils.clamp(-velocityY * 0.09, -0.95, 0.58);

    smoothPitch = THREE.MathUtils.damp(smoothPitch, targetPitch, 11, dt);
    bodyGroup.rotation.z = smoothPitch;

    const targetBank = isIdle ? 0 : THREE.MathUtils.clamp(-velocityY * 0.03, -0.25, 0.25);
    smoothBank = THREE.MathUtils.damp(smoothBank, targetBank, 8, dt);
    bodyGroup.rotation.x = smoothBank;

    // Head stabilizes smoothly against body pitch
    headGroup.rotation.set(
      THREE.MathUtils.damp(headGroup.rotation.x, 0, 14, dt),
      THREE.MathUtils.damp(headGroup.rotation.y, 0, 14, dt),
      THREE.MathUtils.damp(headGroup.rotation.z, -smoothPitch * 0.35 + flapIntensity * 0.12, 14, dt),
    );
  };

  return {
    root,
    bodyGroup,
    headGroup,
    tailGroup,
    leftInnerWing: left.innerGroup,
    leftOuterWing: left.outerGroup,
    rightInnerWing: right.innerGroup,
    rightOuterWing: right.outerGroup,
    updateAnimation,
  };
}

function buildSingleHorrorPillar(
  mats: HorrorMaterialLibrary,
  style: ObstacleStyle,
  motion: ObstacleMotion,
  isTop: boolean,
  widthW: number,
  heightW: number,
  runeMeshes: THREE.Mesh[],
): THREE.Group {
  const anchor = new THREE.Group();
  const dir = isTop ? 1 : -1; // Top pillar extends +Y from its lip; bottom extends -Y
  const radius = widthW * 0.48;
  const collarH = 0.72;

  if (style === 'iron_gate') {
    // 1. Octagonal wrought-iron column
    const shaftGeo = new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, heightW, 8);
    const shaft = new THREE.Mesh(shaftGeo, mats.ironDark);
    shaft.position.y = dir * (collarH + heightW * 0.5);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    anchor.add(shaft);

    // Fluted vertical iron ribs
    const ribGeo = new THREE.BoxGeometry(0.14, heightW, widthW * 0.94);
    const rib1 = new THREE.Mesh(ribGeo, mats.ironTrim);
    rib1.position.y = dir * (collarH + heightW * 0.5);
    anchor.add(rib1);

    // 2. Riveted Iron Collar at the mouth
    const collarGeo = new THREE.CylinderGeometry(radius * 1.12, radius * 1.06, collarH, 8);
    const collar = new THREE.Mesh(collarGeo, mats.ironTrim);
    collar.position.y = dir * (collarH * 0.5);
    collar.castShadow = true;
    collar.receiveShadow = true;
    anchor.add(collar);

    // 3. Razor metallic spikes protruding into the gap
    const spikeMat = motion === 'jaw_clamp' ? mats.spikeCrimson : mats.spikeSteel;
    const spikeGeo = new THREE.ConeGeometry(0.13, 0.42, 6);
    const spikeRingCount = 6;
    for (let i = 0; i < spikeRingCount; i++) {
      const ang = (i / spikeRingCount) * Math.PI * 2 + 0.3;
      const spike = new THREE.Mesh(spikeGeo, spikeMat);
      spike.position.set(
        Math.cos(ang) * radius * 0.76,
        dir * -0.18,
        Math.sin(ang) * radius * 0.76,
      );
      spike.rotation.z = isTop ? Math.PI : 0;
      spike.castShadow = true;
      anchor.add(spike);
    }
  } else if (style === 'bone_totem') {
    // 1. Stacked weathered bone column
    const shaftGeo = new THREE.CylinderGeometry(radius * 0.74, radius * 0.84, heightW, 10);
    const shaft = new THREE.Mesh(shaftGeo, mats.bone);
    shaft.position.y = dir * (collarH + heightW * 0.5);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    anchor.add(shaft);

    // Joint rings spaced along shaft
    const jointGeo = new THREE.TorusGeometry(radius * 0.8, 0.11, 8, 12);
    jointGeo.rotateX(Math.PI / 2);
    for (let s = 1; s <= 5; s++) {
      const joint = new THREE.Mesh(jointGeo, mats.boneJoint);
      joint.position.y = dir * (collarH + s * 1.6);
      anchor.add(joint);
    }

    // 2. Sculpted 3D Horned Skull Cap at the mouth
    const skullGroup = new THREE.Group();
    skullGroup.position.y = dir * 0.42;
    anchor.add(skullGroup);

    const craniumGeo = new THREE.SphereGeometry(radius * 1.04, 14, 12);
    craniumGeo.scale(1.0, 0.92, 1.08);
    const cranium = new THREE.Mesh(craniumGeo, mats.bone);
    cranium.castShadow = true;
    skullGroup.add(cranium);

    // Jaw / cheekbone block
    const jawGeo = new THREE.BoxGeometry(radius * 1.3, 0.45, radius * 1.15);
    const jaw = new THREE.Mesh(jawGeo, mats.boneJoint);
    jaw.position.y = dir * -0.25;
    skullGroup.add(jaw);

    // Curved horns
    const hornGeo = new THREE.ConeGeometry(0.14, 0.72, 7);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, mats.stoneTrim);
      horn.position.set(0, dir * 0.15, side * radius * 0.95);
      horn.rotation.x = side * (isTop ? -2.3 : -0.8);
      horn.castShadow = true;
      skullGroup.add(horn);
    }

    // Glowing eye sockets facing camera (+Z)
    const eyeGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const eyeMat = motion !== 'static' ? mats.runeCrimson : mats.runeSpectral;
    runeMeshes.push();
    for (const ex of [-0.28, 0.28]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.02, radius * 0.92);
      skullGroup.add(eye);
      runeMeshes.push(eye);
    }
  } else {
    // Thorn Monolith: Fluted obsidian obelisk + glowing rune ring + 3D thorns
    const shaftGeo = new THREE.CylinderGeometry(radius * 0.95, radius * 0.8, heightW, 6);
    const shaft = new THREE.Mesh(shaftGeo, mats.stoneObsidian);
    shaft.position.y = dir * (collarH + heightW * 0.5);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    anchor.add(shaft);

    // Beveled monolith cap
    const capGeo = new THREE.CylinderGeometry(radius * 1.1, radius * 1.02, collarH, 6);
    const cap = new THREE.Mesh(capGeo, mats.stoneTrim);
    cap.position.y = dir * (collarH * 0.5);
    cap.castShadow = true;
    anchor.add(cap);

    // Glowing rune torus ring
    const runeGeo = new THREE.TorusGeometry(radius * 1.07, 0.075, 8, 16);
    runeGeo.rotateX(Math.PI / 2);
    const runeMat = motion === 'jaw_clamp' ? mats.runeCrimson : mats.runeSpectral;
    const rune = new THREE.Mesh(runeGeo, runeMat);
    rune.position.y = dir * (collarH * 0.5);
    anchor.add(rune);
    runeMeshes.push(rune);

    // Protruding helical 3D thorns
    const thornGeo = new THREE.ConeGeometry(0.11, 0.48, 5);
    for (let t = 0; t < 10; t++) {
      const angle = t * 1.35;
      const thorn = new THREE.Mesh(thornGeo, mats.stoneTrim);
      thorn.position.set(
        Math.cos(angle) * radius * 0.9,
        dir * (collarH + 0.6 + t * 0.82),
        Math.sin(angle) * radius * 0.9,
      );
      thorn.rotation.z = -Math.cos(angle) * 1.15;
      thorn.rotation.x = Math.sin(angle) * 1.15;
      anchor.add(thorn);
    }
  }

  return anchor;
}

export function createPillarPairRig(
  mats: HorrorMaterialLibrary,
  style: ObstacleStyle,
  motion: ObstacleMotion,
  widthW: number,
  heightW: number,
  playableHeightW: number,
): PillarPairRig {
  const root = new THREE.Group();
  const runeMeshes: THREE.Mesh[] = [];

  if (motion === 'vertical_bob') {
    // Twin vertical iron chain guide rails behind the moving gate
    const railGeo = new THREE.CylinderGeometry(0.05, 0.05, playableHeightW + 2, 6);
    for (const zOff of [-0.55, 0.55]) {
      const rail = new THREE.Mesh(railGeo, mats.chainMetal);
      rail.position.set(0, playableHeightW * 0.5, zOff);
      root.add(rail);
    }
  }

  const topAnchor = buildSingleHorrorPillar(
    mats,
    style,
    motion,
    true,
    widthW,
    heightW,
    runeMeshes,
  );
  const bottomAnchor = buildSingleHorrorPillar(
    mats,
    style,
    motion,
    false,
    widthW,
    heightW,
    runeMeshes,
  );

  root.add(topAnchor);
  root.add(bottomAnchor);

  return {
    root,
    topAnchor,
    bottomAnchor,
    runeMeshes,
  };
}

export function createHazardRig(
  mats: HorrorMaterialLibrary,
  kind: 'wraith' | 'bat',
): HazardRig {
  const root = new THREE.Group();

  if (kind === 'wraith') {
    const coreGeo = new THREE.SphereGeometry(0.36, 14, 12);
    const core = new THREE.Mesh(coreGeo, mats.wraithShroud);
    core.castShadow = true;
    root.add(core);

    const shroudGeo = new THREE.ConeGeometry(0.42, 0.95, 10);
    shroudGeo.rotateZ(Math.PI / 2);
    const shroud = new THREE.Mesh(shroudGeo, mats.wraithShroud);
    shroud.position.set(0.38, 0, 0);
    root.add(shroud);

    const ringGeo = new THREE.TorusGeometry(0.52, 0.045, 8, 18);
    const ring1 = new THREE.Mesh(ringGeo, mats.runeCrimson);
    const ring2 = new THREE.Mesh(ringGeo, mats.runeCrimson);
    ring2.rotation.y = Math.PI / 2;
    root.add(ring1, ring2);

    const eyeGeo = new THREE.SphereGeometry(0.075, 8, 8);
    for (const zSide of [-0.14, 0.14]) {
      const eye = new THREE.Mesh(eyeGeo, mats.ravenEye);
      eye.position.set(-0.28, 0.06, zSide);
      root.add(eye);
    }

    return {
      root,
      updateAnimation: (elapsedSec, phase) => {
        ring1.rotation.x = elapsedSec * 2.4 + phase;
        ring1.rotation.y = elapsedSec * 1.6;
        ring2.rotation.z = -elapsedSec * 2.1 + phase;
        shroud.rotation.z = Math.sin(elapsedSec * 6 + phase) * 0.12;
      },
    };
  }

  // Articulated 3D Demon Bat
  const bodyGeo = new THREE.SphereGeometry(0.26, 12, 10);
  bodyGeo.scale(1.1, 0.9, 0.9);
  const body = new THREE.Mesh(bodyGeo, mats.ravenBody);
  body.castShadow = true;
  root.add(body);

  const earGeo = new THREE.ConeGeometry(0.08, 0.24, 5);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, mats.ravenBody);
    ear.position.set(-0.08, 0.24, side * 0.14);
    ear.rotation.x = side * 0.25;
    root.add(ear);
  }

  const eyeGeo = new THREE.SphereGeometry(0.055, 8, 8);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, mats.ravenEye);
    eye.position.set(-0.2, 0.05, side * 0.11);
    root.add(eye);
  }

  const batWingGeo = createWingFeatherShape(0.66, 0.44);
  const leftWing = new THREE.Group();
  leftWing.position.set(0, 0.06, -0.18);
  const lwMesh = new THREE.Mesh(batWingGeo, mats.batWing);
  lwMesh.rotation.y = Math.PI / 2;
  lwMesh.scale.z = -1;
  leftWing.add(lwMesh);

  const rightWing = new THREE.Group();
  rightWing.position.set(0, 0.06, 0.18);
  const rwMesh = new THREE.Mesh(batWingGeo, mats.batWing);
  rwMesh.rotation.y = -Math.PI / 2;
  rightWing.add(rwMesh);

  root.add(leftWing, rightWing);

  return {
    root,
    updateAnimation: (elapsedSec, phase) => {
      const flap = Math.sin(elapsedSec * 14 + phase) * 0.72;
      rightWing.rotation.x = -flap;
      leftWing.rotation.x = flap;
      root.rotation.z = Math.cos(elapsedSec * 4 + phase) * 0.14;
    },
  };
}

export interface HauntedManorRig {
  root: THREE.Group;
  windows: THREE.Mesh[];
  vane: THREE.Group;
}

export interface CauldronRig {
  root: THREE.Group;
  bubbles: THREE.Mesh[];
}

export function createCryptMausoleumGroup(
  mats: HorrorMaterialLibrary,
  variant: number,
): THREE.Group {
  const root = new THREE.Group();
  const hScale = 1 + (variant % 3) * 0.22;

  // 1. Stepped stone plinth (bottom at y = 0)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.36, 3.0), mats.stoneTrim);
  plinth.position.y = 0.18;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  root.add(plinth);

  // 2. Main stone chamber
  const wallH = 2.6 * hScale;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(2.8, wallH, 2.35), mats.manorWall);
  walls.position.y = 0.36 + wallH * 0.5;
  walls.castShadow = true;
  walls.receiveShadow = true;
  root.add(walls);

  // 3. Corner stone buttresses
  const buttressGeo = new THREE.BoxGeometry(0.36, wallH * 0.94, 0.36);
  for (const bx of [-1.32, 1.32]) {
    for (const bz of [-1.08, 1.08]) {
      const b = new THREE.Mesh(buttressGeo, mats.stoneTrim);
      b.position.set(bx, 0.36 + wallH * 0.47, bz);
      root.add(b);
    }
  }

  // 4. Steep gothic pitched roof (4-sided pyramid stretched)
  const roofH = 1.65 * hScale;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.25, roofH, 4), mats.roofSlate);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.06, 1, 0.92);
  roof.position.y = 0.36 + wallH + roofH * 0.5;
  roof.castShadow = true;
  root.add(roof);

  // 5. Spire / cross finial at roof peak
  const peakY = 0.36 + wallH + roofH;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.95, 6), mats.ironTrim);
  post.position.y = peakY + 0.42;
  root.add(post);

  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.08), mats.ironTrim);
  crossBar.position.y = peakY + 0.66;
  crossBar.rotation.z = variant % 2 === 0 ? 0.08 : -0.1;
  root.add(crossBar);

  // 6. Arched doorway & eerie warm interior slit facing track (+Z and -X)
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.45, 0.24), mats.stoneTrim);
  doorFrame.position.set(0, 0.36 + 0.72, 1.15);
  root.add(doorFrame);

  const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.12, 0.28), mats.windowGlow);
  doorGlow.position.set(0, 0.36 + 0.64, 1.16);
  root.add(doorGlow);

  // Side rose window on -X face (visible when looking down road)
  const sideWin = new THREE.Mesh(new THREE.CircleGeometry(0.32, 8), mats.windowGlow);
  sideWin.rotation.y = -Math.PI / 2;
  sideWin.position.set(-1.42, 0.36 + wallH * 0.62, 0);
  root.add(sideWin);

  return root;
}

export function createHauntedManorGroup(
  mats: HorrorMaterialLibrary,
  variant: number,
): HauntedManorRig {
  const root = new THREE.Group();
  const windows: THREE.Mesh[] = [];
  const tallScale = 1 + (variant % 3) * 0.18;

  // 1. Stone foundation plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.5, 4.2), mats.stoneTrim);
  base.position.y = 0.25;
  root.add(base);

  // 2. Main two-story manor hall
  const hallH = 4.6 * tallScale;
  const hall = new THREE.Mesh(new THREE.BoxGeometry(4.4, hallH, 3.4), mats.manorWall);
  hall.position.set(-0.35, 0.5 + hallH * 0.5, 0);
  hall.rotation.z = (variant % 2 === 0 ? 1 : -1) * 0.025; // Playful crooked lean
  root.add(hall);

  // 3. Pitched gable roof on main hall
  const hallRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.5, 4), mats.roofSlate);
  hallRoof.rotation.y = Math.PI / 4;
  hallRoof.scale.set(1.08, 1, 0.85);
  hallRoof.position.set(-0.35, 0.5 + hallH + 1.2, 0);
  root.add(hallRoof);

  // 4. Tall crooked bell/clock tower on right flank
  const towerH = 6.8 * tallScale;
  const tower = new THREE.Mesh(new THREE.BoxGeometry(1.9, towerH, 1.9), mats.manorWall);
  tower.position.set(2.15, 0.5 + towerH * 0.5, 0.2);
  tower.rotation.z = -0.035;
  root.add(tower);

  const spireH = 3.2;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.55, spireH, 4), mats.roofSlate);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(2.22, 0.5 + towerH + spireH * 0.5, 0.2);
  root.add(spire);

  // 5. Crooked smoking chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.1, 0.55), mats.stoneTrim);
  chimney.position.set(-1.55, 0.5 + hallH + 1.4, -0.5);
  chimney.rotation.z = 0.14;
  root.add(chimney);

  // 6. Glowing spooky windows on front (+Z) & side (-X) faces
  const winGeo = new THREE.BoxGeometry(0.52, 0.82, 0.12);
  const frontCoords: Array<[number, number]> = [
    [-1.4, 2.1],
    [-0.35, 2.1],
    [-1.4, 3.8],
    [-0.35, 3.8],
    [2.15, 3.2],
    [2.15, 5.4],
  ];
  for (const [wx, wy] of frontCoords) {
    const w = new THREE.Mesh(winGeo, mats.windowGlow);
    w.position.set(wx, wy, wx > 1.5 ? 1.16 : 1.72);
    w.rotation.z = ((wx * 13) % 3) * 0.04;
    root.add(w);
    windows.push(w);
  }

  // Round attic clockface / eye window
  const clockWin = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12), mats.windowGlow);
  clockWin.position.set(2.15, 0.5 + towerH - 0.65, 1.18);
  root.add(clockWin);
  windows.push(clockWin);

  // 7. Spinning iron weathervane on top of spire
  const vane = new THREE.Group();
  vane.position.set(2.22, 0.5 + towerH + spireH + 0.4, 0.2);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.9, 6), mats.ironTrim);
  vane.add(mast);
  const arrow = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.05), mats.ironTrim);
  arrow.position.y = 0.35;
  vane.add(arrow);
  root.add(vane);

  return { root, windows, vane };
}

export function createBubblingCauldronGroup(mats: HorrorMaterialLibrary): CauldronRig {
  const root = new THREE.Group();

  // 1. Iron tripod legs
  const legGeo = new THREE.CylinderGeometry(0.05, 0.04, 0.42, 6);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(legGeo, mats.ironDark);
    leg.position.set(Math.cos(a) * 0.32, 0.2, Math.sin(a) * 0.32);
    leg.rotation.z = -Math.cos(a) * 0.28;
    leg.rotation.x = Math.sin(a) * 0.28;
    root.add(leg);
  }

  // 2. Pot belly & flared rim
  const potGeo = new THREE.SphereGeometry(0.52, 12, 10);
  potGeo.scale(1.05, 0.85, 1.05);
  const pot = new THREE.Mesh(potGeo, mats.ironDark);
  pot.position.y = 0.55;
  root.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.065, 8, 16), mats.ironTrim);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.92;
  root.add(rim);

  // 3. Glowing bubbling brew disk
  const brew = new THREE.Mesh(new THREE.CircleGeometry(0.4, 14), mats.cauldronBrew);
  brew.rotation.x = -Math.PI / 2;
  brew.position.y = 0.9;
  root.add(brew);

  // 4. Floating/popping toxic brew bubbles
  const bubbles: THREE.Mesh[] = [];
  const bubbleGeo = new THREE.SphereGeometry(0.11, 8, 8);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(bubbleGeo, mats.cauldronBrew);
    b.position.set((i - 1) * 0.16, 1.0 + i * 0.18, ((i % 2) - 0.5) * 0.14);
    root.add(b);
    bubbles.push(b);
  }

  return { root, bubbles };
}

export interface WindmillRig {
  root: THREE.Group;
  sails: THREE.Group;
}

export interface ScarecrowRig {
  root: THREE.Group;
  arms: THREE.Group;
  head: THREE.Group;
}

export function createHauntedWindmillGroup(mats: HorrorMaterialLibrary): WindmillRig {
  const root = new THREE.Group();

  // 1. Stone foundation plinth
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.5, 8), mats.stoneTrim);
  base.position.y = 0.25;
  root.add(base);

  // 2. Tapered octagonal dark stone tower
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.95, 6.2, 8), mats.manorWall);
  tower.position.y = 3.6;
  tower.castShadow = true;
  root.add(tower);

  // 3. Conical crooked slate roof + finial spike
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 2.4, 8), mats.roofSlate);
  roof.position.y = 7.85;
  roof.rotation.z = 0.04;
  root.add(roof);

  // 4. Glowing doorway & tower lookout window
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.35, 0.25), mats.windowGlow);
  door.position.set(0, 1.15, 1.85);
  root.add(door);

  const windowPane = new THREE.Mesh(new THREE.CircleGeometry(0.38, 8), mats.windowGlow);
  windowPane.position.set(0, 4.4, 1.56);
  root.add(windowPane);

  // 5. Rotating wooden & tattered-sail windmill rotor
  const sails = new THREE.Group();
  sails.position.set(0, 5.75, 1.62);
  root.add(sails);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.55, 8), mats.ironTrim);
  hub.rotation.x = Math.PI / 2;
  sails.add(hub);

  const sparGeo = new THREE.BoxGeometry(0.14, 3.4, 0.12);
  const latticeGeo = new THREE.BoxGeometry(0.74, 2.35, 0.05);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Group();
    blade.rotation.z = (i * Math.PI) / 2;

    const spar = new THREE.Mesh(sparGeo, mats.woodWeathered);
    spar.position.y = 1.7;
    blade.add(spar);

    const lattice = new THREE.Mesh(latticeGeo, mats.scarecrowCloak);
    lattice.position.set(0.32, 2.0, -0.02);
    blade.add(lattice);

    sails.add(blade);
  }

  return { root, sails };
}

export function createScarecrowGroup(mats: HorrorMaterialLibrary): ScarecrowRig {
  const root = new THREE.Group();

  // 1. Weathered wooden upright post
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.35, 6), mats.woodWeathered);
  post.position.y = 1.17;
  root.add(post);

  // 2. Tattered purple/brown rag coat cone
  const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.45, 7), mats.scarecrowCloak);
  cloak.position.y = 1.25;
  root.add(cloak);

  // 3. Articulated crossbar arms that sway humorously
  const arms = new THREE.Group();
  arms.position.y = 1.75;
  root.add(arms);

  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.75, 6), mats.woodWeathered);
  crossbar.rotation.z = Math.PI / 2;
  arms.add(crossbar);

  for (const side of [-1, 1]) {
    const cuff = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 6), mats.scarecrowCloak);
    cuff.rotation.z = side * (Math.PI / 2);
    cuff.position.x = side * 0.72;
    arms.add(cuff);
  }

  // 4. Carved Jack-o'-Lantern head & crooked witch hat
  const head = new THREE.Group();
  head.position.y = 2.24;
  root.add(head);

  const pumpkin = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mats.pumpkinOrange);
  pumpkin.scale.set(1.08, 0.9, 1.05);
  head.add(pumpkin);

  const glowFace = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.12), mats.pumpkinGlow);
  glowFace.position.set(0, -0.02, 0.27);
  head.add(glowFace);

  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.06, 10), mats.roofSlate);
  hatBrim.position.y = 0.26;
  hatBrim.rotation.z = 0.08;
  head.add(hatBrim);

  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 8), mats.roofSlate);
  hatCone.position.set(-0.04, 0.58, 0);
  hatCone.rotation.z = 0.18;
  head.add(hatCone);

  return { root, arms, head };
}

export function createCemeteryGateArchGroup(
  mats: HorrorMaterialLibrary,
  spanZ: number,
  archHeight: number,
): THREE.Group {
  const root = new THREE.Group();
  const halfZ = spanZ * 0.5;

  // Flanking stone gate pillars with iron finials & glowing side torches
  const pillarGeo = new THREE.BoxGeometry(0.85, archHeight, 0.85);
  const capGeo = new THREE.ConeGeometry(0.68, 0.95, 4);
  const torchGeo = new THREE.OctahedronGeometry(0.2, 0);

  for (const side of [-1, 1]) {
    const pz = side * halfZ;
    const pillar = new THREE.Mesh(pillarGeo, mats.stoneTrim);
    pillar.position.set(0, archHeight * 0.5, pz);
    pillar.castShadow = true;
    root.add(pillar);

    const cap = new THREE.Mesh(capGeo, mats.roofSlate);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(0, archHeight + 0.45, pz);
    root.add(cap);

    const torch = new THREE.Mesh(torchGeo, mats.lanternFlame);
    torch.position.set(-0.48, Math.min(3.1, archHeight * 0.65), pz);
    root.add(torch);
  }

  // Wrought-iron gothic overhead archway connecting both pillars
  const archSpan = new THREE.Mesh(
    new THREE.TorusGeometry(halfZ, 0.11, 8, 18, Math.PI),
    mats.ironDark,
  );
  archSpan.rotation.y = Math.PI / 2;
  archSpan.position.set(0, archHeight - 0.1, 0);
  root.add(archSpan);

  // Center iron crest emblem at top of arch
  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mats.ironTrim);
  crest.position.set(0, archHeight + halfZ, 0);
  root.add(crest);

  return root;
}

export function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.geometry.dispose();
    }
  });
}
