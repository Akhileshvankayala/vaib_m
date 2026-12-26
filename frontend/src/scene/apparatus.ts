import * as THREE from 'three';
import { WORLD_SCALE, decomposeWeights } from '../physics/meldePhysics';
import {
  createBrushedMetalMap,
  createCastIronBumpMap,
  createCopperCoilTextures,
  createLabFloorTexture,
  createLabelSprite,
  createMeterScaleTexture,
  createOakWoodTextures,
  createPowerSupplyFaceplate,
  createRadialGlowTexture,
  drawLabelSpriteCanvas,
} from './textures';

// Shared coordinate constants (Table top sits flush at Y = 0.0)
export const TABLE_TOP_Y = 0.0;
export const TABLE_THICKNESS = 0.24;
export const TABLE_LEFT_X = -5.2;
export const TABLE_RIGHT_X = 4.2;
export const TABLE_DEPTH = 4.1;
export const FLOOR_Y = -3.1;

export const PULLEY_X = 4.38;
export const PULLEY_GROOVE_R = 0.22;
export const PULLEY_CENTER_Y = 1.06;
export const THREAD_Y = PULLEY_CENTER_Y + PULLEY_GROOVE_R; // 1.28
export const VERTICAL_THREAD_X = PULLEY_X + PULLEY_GROOVE_R; // 4.60

export const SCALE_MAX_CM = 150;
export const SCALE_LENGTH_UNITS = (SCALE_MAX_CM / 100) * WORLD_SCALE; // 6.0 units
export const SCALE_Z = -0.46;

export interface SharedMaterials {
  woodTop: THREE.MeshStandardMaterial;
  woodFrame: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  copperCoil: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSharedMaterials(maxAniso: number): SharedMaterials {
  const oak = createOakWoodTextures(maxAniso);
  oak.map.repeat.set(2.2, 1.0);
  oak.bumpMap.repeat.set(2.2, 1.0);
  oak.roughnessMap.repeat.set(2.2, 1.0);

  const ironBump = createCastIronBumpMap(maxAniso);
  const brushedBump = createBrushedMetalMap(maxAniso);
  const coilTex = createCopperCoilTextures(maxAniso);
  const shadowTex = createRadialGlowTexture(
    'rgba(0,0,0,0.52)',
    'rgba(0,0,0,0.22)',
    'rgba(0,0,0,0)',
  );

  const woodTop = new THREE.MeshStandardMaterial({
    map: oak.map,
    bumpMap: oak.bumpMap,
    bumpScale: 0.012,
    roughnessMap: oak.roughnessMap,
    roughness: 0.72,
    metalness: 0.02,
    color: 0xffffff,
  });

  const woodFrame = new THREE.MeshStandardMaterial({
    color: 0x5c3c24,
    roughness: 0.78,
    metalness: 0.02,
  });

  const castIron = new THREE.MeshStandardMaterial({
    color: 0x353e4a,
    bumpMap: ironBump,
    bumpScale: 0.018,
    roughness: 0.56,
    metalness: 0.58,
  });

  const brushedSteel = new THREE.MeshPhysicalMaterial({
    color: 0xcbd4de,
    bumpMap: brushedBump,
    bumpScale: 0.008,
    roughness: 0.28,
    metalness: 0.92,
    anisotropy: 0.6,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xe6edf4,
    roughness: 0.16,
    metalness: 0.96,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xd4a64e,
    roughness: 0.26,
    metalness: 0.88,
  });

  const copper = new THREE.MeshStandardMaterial({
    color: 0xc97648,
    roughness: 0.34,
    metalness: 0.86,
  });

  const copperCoil = new THREE.MeshStandardMaterial({
    map: coilTex.map,
    bumpMap: coilTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.36,
    metalness: 0.75,
    color: 0xffffff,
  });

  const rubber = new THREE.MeshStandardMaterial({
    color: 0x191d22,
    roughness: 0.92,
    metalness: 0.04,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });

  return {
    woodTop,
    woodFrame,
    castIron,
    brushedSteel,
    chrome,
    brass,
    copper,
    copperCoil,
    rubber,
    contactShadow,
    dispose: () => {
      oak.map.dispose();
      oak.bumpMap.dispose();
      oak.roughnessMap.dispose();
      ironBump.dispose();
      brushedBump.dispose();
      coilTex.map.dispose();
      coilTex.bumpMap.dispose();
      shadowTex.dispose();
      woodTop.dispose();
      woodFrame.dispose();
      castIron.dispose();
      brushedSteel.dispose();
      chrome.dispose();
      brass.dispose();
      copper.dispose();
      copperCoil.dispose();
      rubber.dispose();
      contactShadow.dispose();
    },
  };
}

/**
 * Builds the wooden university physics lab bench + studio room floor & wall backdrop.
 */
export function createLabBenchAndRoom(
  mats: SharedMaterials,
  maxAniso: number,
  enableShadows: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const tableW = TABLE_RIGHT_X - TABLE_LEFT_X;
  const tableCenterX = (TABLE_LEFT_X + TABLE_RIGHT_X) / 2;

  // Heavy oak tabletop slab with slight top-edge bevel via ExtrudeGeometry
  const topGeo = new THREE.BoxGeometry(tableW, TABLE_THICKNESS, TABLE_DEPTH);
  const topMesh = new THREE.Mesh(topGeo, mats.woodTop);
  topMesh.position.set(tableCenterX, -TABLE_THICKNESS / 2, 0);
  topMesh.receiveShadow = enableShadows;
  topMesh.castShadow = enableShadows;
  group.add(topMesh);

  // Dark hardwood front/side edge banding trim
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b2617, roughness: 0.68, metalness: 0.04 });
  const frontTrim = new THREE.Mesh(
    new THREE.BoxGeometry(tableW + 0.04, 0.055, 0.045),
    trimMat,
  );
  frontTrim.position.set(tableCenterX, -TABLE_THICKNESS + 0.025, TABLE_DEPTH / 2 + 0.015);
  group.add(frontTrim);

  // Subtle dark green-slate anti-slip lab mat under the apparatus zone
  const matGeo = new THREE.BoxGeometry(tableW - 0.6, 0.012, 2.35);
  const matMat = new THREE.MeshStandardMaterial({
    color: 0x202a2e,
    roughness: 0.9,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const matMesh = new THREE.Mesh(matGeo, matMat);
  matMesh.position.set(tableCenterX - 0.1, 0.006, -0.05);
  matMesh.receiveShadow = enableShadows;
  group.add(matMesh);

  // Table legs + aprons + stretcher rails
  const legH = -TABLE_THICKNESS - FLOOR_Y;
  const legGeo = new THREE.BoxGeometry(0.24, legH, 0.24);
  const legXs = [TABLE_LEFT_X + 0.45, TABLE_RIGHT_X - 0.45];
  const legZs = [-TABLE_DEPTH / 2 + 0.36, TABLE_DEPTH / 2 - 0.36];
  for (const lx of legXs) {
    for (const lz of legZs) {
      const leg = new THREE.Mesh(legGeo, mats.woodFrame);
      leg.position.set(lx, -TABLE_THICKNESS - legH / 2, lz);
      leg.castShadow = enableShadows;
      leg.receiveShadow = enableShadows;
      group.add(leg);

      // Rubber leveling foot on floor
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.06, 16), mats.rubber);
      foot.position.set(lx, FLOOR_Y + 0.03, lz);
      group.add(foot);
    }
  }

  // Apron skirts under slab
  const frontApron = new THREE.Mesh(
    new THREE.BoxGeometry(tableW - 1.1, 0.28, 0.08),
    mats.woodFrame,
  );
  frontApron.position.set(tableCenterX, -TABLE_THICKNESS - 0.14, TABLE_DEPTH / 2 - 0.36);
  group.add(frontApron);

  const backApron = frontApron.clone();
  backApron.position.z = -TABLE_DEPTH / 2 + 0.36;
  group.add(backApron);

  // Lower horizontal H-stretcher rails
  const stretcherY = FLOOR_Y + 0.65;
  const sideRailGeo = new THREE.BoxGeometry(0.12, 0.14, TABLE_DEPTH - 0.9);
  for (const lx of legXs) {
    const rail = new THREE.Mesh(sideRailGeo, mats.woodFrame);
    rail.position.set(lx, stretcherY, 0);
    group.add(rail);
  }
  const centerRail = new THREE.Mesh(
    new THREE.BoxGeometry(tableW - 1.0, 0.12, 0.14),
    mats.woodFrame,
  );
  centerRail.position.set(tableCenterX, stretcherY, 0);
  group.add(centerRail);

  // Laboratory terrazzo floor
  const floorTex = createLabFloorTexture(maxAniso);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.85,
    metalness: 0.05,
    color: 0xffffff,
  });
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = FLOOR_Y;
  floorMesh.receiveShadow = enableShadows;
  group.add(floorMesh);

  // Back plaster laboratory wall & subtle wooden wainscot molding
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x222c38,
    roughness: 0.92,
    metalness: 0.0,
  });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(36, 14), wallMat);
  backWall.position.set(0, FLOOR_Y + 7, -5.8);
  backWall.receiveShadow = enableShadows;
  group.add(backWall);

  // Wainscot rail + lower acoustic panel
  const wainscot = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.14, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x35404d, roughness: 0.78 }),
  );
  wainscot.position.set(0, 0.25, -5.75);
  group.add(wainscot);

  const lowerWall = new THREE.Mesh(
    new THREE.BoxGeometry(36, 3.35, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x1a222c, roughness: 0.9 }),
  );
  lowerWall.position.set(0, FLOOR_Y + 1.675, -5.77);
  group.add(lowerWall);

  // Subtle wall blackboard behind the bench to reinforce authentic university physics lab mood
  const boardFrame = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 2.8, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x4b3523, roughness: 0.75 }),
  );
  boardFrame.position.set(-0.2, 2.25, -5.74);
  group.add(boardFrame);

  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 1024;
  boardCanvas.height = 384;
  const bCtx = boardCanvas.getContext('2d')!;
  bCtx.fillStyle = '#1b2c26';
  bCtx.fillRect(0, 0, 1024, 384);
  // Soft radial chalk dust washes (no hard ellipse edges)
  for (let i = 0; i < 4; i++) {
    const cx = 200 + i * 210;
    const cy = 190 + (i % 2 === 0 ? -24 : 28);
    const rg = bCtx.createRadialGradient(cx, cy, 10, cx, cy, 200);
    rg.addColorStop(0, 'rgba(220, 236, 226, 0.045)');
    rg.addColorStop(1, 'rgba(220, 236, 226, 0.0)');
    bCtx.fillStyle = rg;
    bCtx.fillRect(0, 0, 1024, 384);
  }
  bCtx.fillStyle = 'rgba(226, 238, 230, 0.42)';
  bCtx.font = 'italic 34px Georgia, serif';
  bCtx.fillText("Melde's Standing Wave Relations", 48, 72);
  bCtx.font = '28px "IBM Plex Mono", monospace';
  bCtx.fillStyle = 'rgba(226, 238, 230, 0.36)';
  bCtx.fillText('Transverse:   f = (p / 2L) √(T / μ)', 60, 152);
  bCtx.fillText('Longitudinal: f = (p / L)  √(T / μ)', 60, 212);
  bCtx.fillText('Tension:      T = M · g   (g = 9.81 m/s²)', 60, 272);
  bCtx.fillText('Wavelength:   λ = 2L / p', 60, 330);

  const boardTex = new THREE.CanvasTexture(boardCanvas);
  boardTex.colorSpace = THREE.SRGBColorSpace;
  boardTex.anisotropy = maxAniso;
  const boardMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(8.3, 2.52),
    new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.94, metalness: 0 }),
  );
  boardMesh.position.set(-0.2, 2.25, -5.69);
  group.add(boardMesh);

  // Soft chalk tray
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(8.4, 0.08, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x4b3523, roughness: 0.72 }),
  );
  tray.position.set(-0.2, 0.88, -5.66);
  group.add(tray);

  return group;
}

export interface BatteryEliminatorHandle {
  group: THREE.Group;
  posTerminal: THREE.Object3D;
  negTerminal: THREE.Object3D;
  setPowered: (on: boolean) => void;
  setVoltage: (volts: number) => void;
}

/**
 * Detailed DC Battery Eliminator power supply on the left of the lab bench.
 */
export function createBatteryEliminator(
  mats: SharedMaterials,
  maxAniso: number,
  enableShadows: boolean,
): BatteryEliminatorHandle {
  const group = new THREE.Group();
  const boxW = 1.24;
  const boxH = 0.78;
  const boxD = 0.94;
  const footH = 0.045;

  // Contact shadow disc
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.92, 24), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.014;
  group.add(shadow);

  // 4 rubber feet sitting flush on bench
  const footGeo = new THREE.CylinderGeometry(0.065, 0.075, footH, 14);
  for (const fx of [-boxW / 2 + 0.16, boxW / 2 - 0.16]) {
    for (const fz of [-boxD / 2 + 0.16, boxD / 2 - 0.16]) {
      const foot = new THREE.Mesh(footGeo, mats.rubber);
      foot.position.set(fx, footH / 2, fz);
      group.add(foot);
    }
  }

  // Painted steel main enclosure
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x3b4858,
    roughness: 0.48,
    metalness: 0.42,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, boxD), bodyMat);
  body.position.y = footH + boxH / 2;
  body.castShadow = enableShadows;
  body.receiveShadow = enableShadows;
  group.add(body);

  // Slightly overhanging brushed dark top hood cap
  const hood = new THREE.Mesh(
    new THREE.BoxGeometry(boxW + 0.05, 0.04, boxD + 0.04),
    mats.castIron,
  );
  hood.position.y = footH + boxH + 0.02;
  hood.castShadow = enableShadows;
  group.add(hood);

  // Top carrying handle (chromed U-bar)
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, footH + boxH + 0.04, 0),
    new THREE.Vector3(-0.32, footH + boxH + 0.18, 0),
    new THREE.Vector3(0.32, footH + boxH + 0.18, 0),
    new THREE.Vector3(0.34, footH + boxH + 0.04, 0),
  ]);
  const handle = new THREE.Mesh(
    new THREE.TubeGeometry(handleCurve, 20, 0.02, 10, false),
    mats.chrome,
  );
  group.add(handle);

  // Side cooling vent louvres
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x161c22, roughness: 0.85 });
  for (let i = 0; i < 6; i++) {
    const ventL = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.032, 0.56), ventMat);
    ventL.position.set(-boxW / 2 - 0.005, footH + 0.22 + i * 0.075, 0);
    group.add(ventL);
    const ventR = ventL.clone();
    ventR.position.x = boxW / 2 + 0.005;
    group.add(ventR);
  }

  // Front faceplate with crisp CanvasTexture
  const faceTex = createPowerSupplyFaceplate(maxAniso);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.42,
    metalness: 0.25,
    color: 0xffffff,
  });
  const faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(boxW - 0.08, boxH - 0.08), faceMat);
  const faceZ = boxD / 2 + 0.006;
  const faceCenterY = footH + boxH / 2;
  faceMesh.position.set(0, faceCenterY, faceZ);
  group.add(faceMesh);

  // Convert faceplate pixel coordinates to local 3D coordinates on the front face
  const fw = boxW - 0.08;
  const fh = boxH - 0.08;
  const pxToX = (px: number) => (px / 1024 - 0.5) * fw;
  const pxToY = (py: number) => faceCenterY + (0.5 - py / 640) * fh;

  // Power toggle switch
  const switchGroup = new THREE.Group();
  switchGroup.position.set(pxToX(210), pxToY(336), faceZ);
  const switchCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.052, 0.03, 6),
    mats.chrome,
  );
  switchCollar.rotation.x = Math.PI / 2;
  switchCollar.position.z = 0.015;
  switchGroup.add(switchCollar);

  const leverPivot = new THREE.Group();
  leverPivot.position.z = 0.02;
  const lever = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.019, 0.11, 12),
    mats.chrome,
  );
  lever.rotation.x = Math.PI / 2;
  lever.position.z = 0.05;
  leverPivot.add(lever);
  switchGroup.add(leverPivot);
  group.add(switchGroup);

  // Glowing red LED indicator dome + bezel + soft local PointLight
  const ledBezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.044, 0.022, 18),
    mats.chrome,
  );
  ledBezel.rotation.x = Math.PI / 2;
  ledBezel.position.set(pxToX(210), pxToY(492), faceZ + 0.01);
  group.add(ledBezel);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xff2b2b,
    emissive: 0xff1e1e,
    emissiveIntensity: 2.2,
    roughness: 0.16,
    metalness: 0.05,
  });
  const ledDome = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), ledMat);
  ledDome.position.set(pxToX(210), pxToY(492), faceZ + 0.022);
  group.add(ledDome);

  const ledGlow = new THREE.PointLight(0xff3030, 0.55, 0.9, 2);
  ledGlow.position.set(pxToX(210), pxToY(492), faceZ + 0.12);
  group.add(ledGlow);

  // Rotary Voltage Selector Knob (2V - 12V)
  const knobPivot = new THREE.Group();
  knobPivot.position.set(pxToX(530), pxToY(345), faceZ + 0.008);
  const knobBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.112, 0.075, 24),
    mats.rubber,
  );
  knobBase.rotation.x = Math.PI / 2;
  knobBase.position.z = 0.038;
  knobPivot.add(knobBase);

  const knobCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.072, 0.012, 20),
    mats.brass,
  );
  knobCap.rotation.x = Math.PI / 2;
  knobCap.position.z = 0.078;
  knobPivot.add(knobCap);

  const pointer = new THREE.Mesh(
    new THREE.BoxGeometry(0.016, 0.078, 0.018),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
  );
  pointer.position.set(0, 0.042, 0.082);
  knobPivot.add(pointer);
  group.add(knobPivot);

  // Binding terminals: Red (+) and Black (−)
  const createBindingPost = (colorHex: number, px: number, py: number) => {
    const post = new THREE.Group();
    post.position.set(pxToX(px), pxToY(py), faceZ);

    const flange = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.052, 0.02, 16),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.42 }),
    );
    flange.rotation.x = Math.PI / 2;
    flange.position.z = 0.01;
    post.add(flange);

    const stud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.085, 12),
      mats.brass,
    );
    stud.rotation.x = Math.PI / 2;
    stud.position.z = 0.052;
    post.add(stud);

    const nut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.038, 0.055, 12),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.38 }),
    );
    nut.rotation.x = Math.PI / 2;
    nut.position.z = 0.075;
    post.add(nut);

    const anchor = new THREE.Object3D();
    anchor.position.set(0, 0, 0.068);
    post.add(anchor);

    group.add(post);
    return anchor;
  };

  const posTerminal = createBindingPost(0xd92c2c, 838, 300);
  const negTerminal = createBindingPost(0x1e242b, 838, 480);

  // Back mains power cord curling gently behind bench
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.3, footH + 0.14, -boxD / 2),
    new THREE.Vector3(-0.35, footH + 0.06, -boxD / 2 - 0.35),
    new THREE.Vector3(-0.6, 0.03, -boxD / 2 - 0.72),
    new THREE.Vector3(-0.85, 0.025, -boxD / 2 - 1.1),
  ]);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 20, 0.024, 8, false), mats.rubber);
  group.add(cord);

  const setPowered = (on: boolean) => {
    leverPivot.rotation.x = on ? -0.45 : 0.45;
    ledMat.color.setHex(on ? 0xff2b2b : 0x451212);
    ledMat.emissive.setHex(on ? 0xff1e1e : 0x000000);
    ledMat.emissiveIntensity = on ? 2.4 : 0;
    ledGlow.intensity = on ? 0.65 : 0;
  };

  const setVoltage = (volts: number) => {
    // 2V maps to +135deg CCW from top, 12V maps to -135deg CW from top
    const t = THREE.MathUtils.clamp((volts - 2) / 10, 0, 1);
    knobPivot.rotation.z = THREE.MathUtils.lerp(Math.PI * 0.75, -Math.PI * 0.75, t);
  };

  setPowered(true);
  setVoltage(6);

  return { group, posTerminal, negTerminal, setPowered, setVoltage };
}

export interface TuningForkHandle {
  group: THREE.Group;
  turntable: THREE.Group;
  posTerminal: THREE.Object3D;
  negTerminal: THREE.Object3D;
  setModeBlend: (blend: number) => void;
  updateVibration: (
    timeSec: number,
    phase: number,
    powerOn: boolean,
    mode: 'transverse' | 'longitudinal',
    voltage: number,
  ) => void;
}

/**
 * Heavy cast-iron electrically maintained tuning fork (fixed 60 Hz).
 * - Transverse mode (blend = 0): Stands VERTICALLY upright (stem down, prongs straight UP)
 *   with the brass thread hook locked at local (0, THREAD_Y, 0) and prongs oscillating perpendicular to the thread.
 * - Longitudinal mode (blend = 1): Smoothly pivots 90° to horizontal (prongs pointing along +X)
 *   supported by a telescopic rear pedestal column while keeping the hook locked at (0, THREAD_Y, 0).
 */
export function createTuningForkAssembly(
  mats: SharedMaterials,
  enableShadows: boolean,
): TuningForkHandle {
  const group = new THREE.Group();
  const turntable = new THREE.Group();
  group.add(turntable);

  // Soft contact shadow directly under base
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.92, 24), mats.contactShadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(-0.08, 0.015, -0.14);
  turntable.add(shadow);

  // Heavy beveled cast-iron baseplate sitting flush on Y=0 via 4 brass leveling feet
  const baseShape = new THREE.Shape();
  const bx0 = -0.58;
  const bx1 = 0.44;
  const bz0 = -0.60;
  const bz1 = 0.34;
  const cr = 0.08;
  baseShape.moveTo(bx0 + cr, bz0);
  baseShape.lineTo(bx1 - cr, bz0);
  baseShape.quadraticCurveTo(bx1, bz0, bx1, bz0 + cr);
  baseShape.lineTo(bx1, bz1 - cr);
  baseShape.quadraticCurveTo(bx1, bz1, bx1 - cr, bz1);
  baseShape.lineTo(bx0 + cr, bz1);
  baseShape.quadraticCurveTo(bx0, bz1, bx0, bz1 - cr);
  baseShape.lineTo(bx0, bz0 + cr);
  baseShape.quadraticCurveTo(bx0, bz0, bx0 + cr, bz0);

  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.028,
    bevelSegments: 2,
  });
  baseGeo.rotateX(Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, mats.castIron);
  baseMesh.position.y = 0.14 + 0.028 + 0.035;
  baseMesh.castShadow = enableShadows;
  baseMesh.receiveShadow = enableShadows;
  turntable.add(baseMesh);

  // 4 brass leveling screw feet
  const screwGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.06, 12);
  for (const fx of [bx0 + 0.14, bx1 - 0.14]) {
    for (const fz of [bz0 + 0.14, bz1 - 0.14]) {
      const foot = new THREE.Mesh(screwGeo, mats.brass);
      foot.position.set(fx, 0.03, fz);
      turntable.add(foot);
      const topKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.052, 12), mats.brass);
      topKnob.position.set(fx, 0.228, fz);
      turntable.add(topKnob);
    }
  }

  // Engraved brass natural-frequency nameplate on the front edge of the cast-iron base
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 256;
  plateCanvas.height = 64;
  const pCtx = plateCanvas.getContext('2d')!;
  pCtx.fillStyle = '#c89b44';
  pCtx.fillRect(0, 0, 256, 64);
  pCtx.strokeStyle = '#3d2a0c';
  pCtx.lineWidth = 5;
  pCtx.strokeRect(4, 4, 248, 56);
  pCtx.fillStyle = '#1a1205';
  pCtx.font = 'bold 34px "IBM Plex Mono", monospace';
  pCtx.textAlign = 'center';
  pCtx.fillText('FORK 60 Hz', 128, 44);
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  const plateMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.115),
    new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.32, metalness: 0.7 }),
  );
  plateMesh.position.set(-0.04, 0.115, bz1 + 0.032);
  turntable.add(plateMesh);

  // Fixed vertical base socket directly beneath the upright fork stem at (0, 0.20, -0.17)
  const verticalSocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.145, 0.16, 18),
    mats.castIron,
  );
  verticalSocket.position.set(0, 0.24, -0.17);
  verticalSocket.castShadow = enableShadows;
  turntable.add(verticalSocket);

  // Retractable vertical support stand for Longitudinal horizontal mode (centered directly under brass stem clamp at X=-1.02)
  const horizStand = new THREE.Group();
  horizStand.position.set(-1.02, 0, -0.17);
  const horizFoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.09, 18),
    mats.castIron,
  );
  horizFoot.position.y = 0.045;
  horizFoot.castShadow = enableShadows;
  horizStand.add(horizFoot);
  const horizRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.056, THREAD_Y - 0.09, 14),
    mats.chrome,
  );
  horizRod.position.y = 0.09 + (THREAD_Y - 0.09) / 2;
  horizRod.castShadow = enableShadows;
  horizStand.add(horizRod);
  horizStand.visible = false;
  turntable.add(horizStand);

  // ---- Articulated Fork Body Pivot (local origin at stem base of U-bend; +Y points UP along prongs) ----
  const forkBodyPivot = new THREE.Group();
  const forkVerticalOriginY = THREAD_Y - 0.88; // 0.40 when upright
  forkBodyPivot.position.set(0, forkVerticalOriginY, -0.17);
  turntable.add(forkBodyPivot);

  // Cylindrical steel stem pointing downward (-Y) from U-bend
  const stemRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.26, 14),
    mats.brushedSteel,
  );
  stemRod.position.set(0, -0.11, 0);
  stemRod.castShadow = enableShadows;
  forkBodyPivot.add(stemRod);

  const stemClamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.22), mats.brass);
  stemClamp.position.set(0, -0.14, 0);
  stemClamp.castShadow = enableShadows;
  forkBodyPivot.add(stemClamp);

  // Curved steel U-shoulder connecting bottom of stem to vertical prongs at Z = ±0.17
  const uCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.18, 0.17),
    new THREE.Vector3(0, 0.06, 0.13),
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0, 0.06, -0.13),
    new THREE.Vector3(0, 0.18, -0.17),
  ]);
  const uShoulder = new THREE.Mesh(
    new THREE.TubeGeometry(uCurve, 26, 0.05, 12, false),
    mats.brushedSteel,
  );
  uShoulder.castShadow = enableShadows;
  forkBodyPivot.add(uShoulder);

  // Front upright prong (local Z = +0.17, rises from Y=0.16 to Y=0.88) -> holds brass thread hook at local (0, 0.88, +0.17)
  const prongGeo = new THREE.BoxGeometry(0.11, 0.72, 0.072);
  const frontProngPivot = new THREE.Group();
  frontProngPivot.position.set(0, 0.16, 0.17);
  const frontProng = new THREE.Mesh(prongGeo, mats.brushedSteel);
  frontProng.position.set(0, 0.36, 0);
  frontProng.castShadow = enableShadows;
  frontProngPivot.add(frontProng);

  // Brass thread-attachment hook centered EXACTLY at local (0, 0.88, +0.17)
  const hookPin = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.06, 10), mats.brass);
  hookPin.rotation.z = Math.PI / 2;
  hookPin.position.set(0, 0.72, 0);
  frontProngPivot.add(hookPin);

  const hookRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 8, 18), mats.brass);
  hookRing.position.set(0, 0.72, 0);
  frontProngPivot.add(hookRing);
  forkBodyPivot.add(frontProngPivot);

  // Back upright prong (local Z = -0.17)
  const backProngPivot = new THREE.Group();
  backProngPivot.position.set(0, 0.16, -0.17);
  const backProng = new THREE.Mesh(prongGeo, mats.brushedSteel);
  backProng.position.set(0, 0.36, 0);
  backProng.castShadow = enableShadows;
  backProngPivot.add(backProng);

  // Brass spring contact tab on side of back prong for interrupter screw
  const contactTab = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.018), mats.brass);
  contactTab.position.set(0.085, 0.34, 0);
  backProngPivot.add(contactTab);
  forkBodyPivot.add(backProngPivot);

  // Central Copper Electromagnet Coil nestled squarely BETWEEN the two vertical prongs
  const coilBracket = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.44, 0.09), mats.castIron);
  coilBracket.position.set(-0.02, 0.24, 0);
  forkBodyPivot.add(coilBracket);

  const coilGroup = new THREE.Group();
  coilGroup.position.set(0, 0.46, 0);
  coilGroup.rotation.x = Math.PI / 2; // axis along Z so poles face both prongs!

  const coilBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.115, 0.22, 24),
    mats.copperCoil,
  );
  coilBody.castShadow = enableShadows;
  coilGroup.add(coilBody);

  const flangeGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.022, 24);
  const topFlange = new THREE.Mesh(flangeGeo, mats.rubber);
  topFlange.position.y = 0.105;
  coilGroup.add(topFlange);
  const botFlange = topFlange.clone();
  botFlange.position.y = -0.105;
  coilGroup.add(botFlange);

  const ironCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.27, 16),
    mats.castIron,
  );
  coilGroup.add(ironCore);
  forkBodyPivot.add(coilGroup);

  // Interrupter Contact Screw Pillar mounted on fork clamp side
  const pillarArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.048, 0.06), mats.brass);
  pillarArm.position.set(0.18, -0.12, -0.17);
  forkBodyPivot.add(pillarArm);

  const interrupterPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.046, 0.68, 14),
    mats.brass,
  );
  interrupterPillar.position.set(0.31, 0.22, -0.17);
  forkBodyPivot.add(interrupterPillar);

  const contactScrew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.017, 0.28, 12),
    mats.brass,
  );
  contactScrew.rotation.z = Math.PI / 2;
  contactScrew.position.set(0.24, 0.50, -0.17);
  forkBodyPivot.add(contactScrew);

  const knurledHead = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.042, 16),
    mats.brass,
  );
  knurledHead.rotation.z = Math.PI / 2;
  knurledHead.position.set(0.38, 0.50, -0.17);
  forkBodyPivot.add(knurledHead);

  // Interrupter electric spark glow sprite + subtle PointLight
  const sparkTex = createRadialGlowTexture(
    'rgba(255, 250, 210, 1.0)',
    'rgba(120, 200, 255, 0.72)',
    'rgba(80, 160, 255, 0.0)',
  );
  const sparkMat = new THREE.SpriteMaterial({
    map: sparkTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkSprite = new THREE.Sprite(sparkMat);
  sparkSprite.position.set(0.135, 0.50, -0.17);
  sparkSprite.scale.set(0.14, 0.14, 1);
  forkBodyPivot.add(sparkSprite);

  const sparkLight = new THREE.PointLight(0x9bd7ff, 0.4, 0.85, 2);
  sparkLight.position.copy(sparkSprite.position);
  forkBodyPivot.add(sparkLight);

  // Binding terminal posts on left side of cast-iron baseplate
  const createForkTerminal = (colorHex: number, tx: number, tz: number) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0.205, tz);
    const washer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.048, 0.025, 14),
      mats.rubber,
    );
    tGroup.add(washer);
    const nut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.038, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.38 }),
    );
    nut.position.y = 0.04;
    tGroup.add(nut);
    const anchor = new THREE.Object3D();
    anchor.position.set(0, 0.065, 0);
    tGroup.add(anchor);
    turntable.add(tGroup);
    return anchor;
  };

  const posTerminal = createForkTerminal(0xd92c2c, -0.38, 0.10);
  const negTerminal = createForkTerminal(0x1b2026, -0.38, -0.22);

  // Smoothly interpolates fork between VERTICAL (0 = Transverse) and HORIZONTAL (1 = Longitudinal)
  // while keeping the brass thread hook EXACTLY at local (0, THREAD_Y, 0)!
  const setModeBlend = (blend: number) => {
    const b = THREE.MathUtils.clamp(blend, 0, 1);
    const angleZ = -b * (Math.PI / 2); // 0 -> -90 deg (prongs point along +X)
    forkBodyPivot.rotation.set(0, 0, angleZ);

    // Local hook coords: (0, 0.88, +0.17). Rotate around Z by angleZ:
    const hx = -0.88 * Math.sin(angleZ);
    const hy = 0.88 * Math.cos(angleZ);
    forkBodyPivot.position.set(-hx, THREAD_Y - hy, -0.17);

    // Show/retract the grounded rear longitudinal stand smoothly
    horizStand.visible = b > 0.12;
    horizStand.scale.y = Math.max(0.01, b);
    verticalSocket.visible = b < 0.75;
    verticalSocket.scale.y = Math.max(0.01, 1 - b);
  };

  setModeBlend(0);

  const updateVibration = (
    timeSec: number,
    phase: number,
    powerOn: boolean,
    mode: 'transverse' | 'longitudinal',
    voltage: number,
  ) => {
    if (!powerOn) {
      frontProngPivot.rotation.x = 0;
      backProngPivot.rotation.x = 0;
      frontProngPivot.position.y = 0.16;
      sparkSprite.visible = false;
      sparkLight.intensity = 0;
      return;
    }

    const vScale = 0.55 + (voltage / 12) * 0.7;
    const osc = Math.sin(phase);
    if (mode === 'transverse') {
      // Prongs vibrate perpendicular to the thread (opening/closing along ±Z)
      frontProngPivot.rotation.x = osc * 0.042 * vScale;
      backProngPivot.rotation.x = -osc * 0.042 * vScale;
      frontProngPivot.position.y = 0.16;
    } else {
      // Longitudinal mode: prongs visibly oscillate and tug axially along the thread
      frontProngPivot.rotation.x = osc * 0.025 * vScale;
      backProngPivot.rotation.x = -osc * 0.025 * vScale;
      frontProngPivot.position.y = 0.16 + osc * 0.022 * vScale;
    }

    const sparkPulse = Math.max(0, Math.sin(timeSec * 39) * Math.sin(timeSec * 17.3));
    const showSpark = sparkPulse > 0.25;
    sparkSprite.visible = showSpark;
    const sSize = (0.095 + sparkPulse * 0.14) * vScale;
    sparkSprite.scale.set(sSize, sSize, 1);
    sparkLight.intensity = showSpark ? (0.45 + sparkPulse * 1.15) * vScale : 0;
  };

  return { group, turntable, posTerminal, negTerminal, setModeBlend, updateVibration };
}

export interface PulleyClampHandle {
  group: THREE.Group;
  wheel: THREE.Group;
}

/**
 * Heavy cast-iron G-clamp fastened tightly to the right edge of the oak lab bench,
 * holding a vertical steel rod and smoothly rotating grooved brass/aluminum pulley.
 */
export function createPulleyClamp(
  mats: SharedMaterials,
  enableShadows: boolean,
): PulleyClampHandle {
  const group = new THREE.Group();

  // Extruded C/G-clamp profile wrapping around the right edge of the table slab (X=TABLE_RIGHT_X, Y in [-0.24, 0])
  const clampShape = new THREE.Shape();
  clampShape.moveTo(TABLE_RIGHT_X - 0.52, 0.0);
  clampShape.lineTo(TABLE_RIGHT_X - 0.52, 0.12);
  clampShape.lineTo(TABLE_RIGHT_X + 0.16, 0.12);
  clampShape.lineTo(TABLE_RIGHT_X + 0.16, -TABLE_THICKNESS - 0.36);
  clampShape.lineTo(TABLE_RIGHT_X - 0.48, -TABLE_THICKNESS - 0.36);
  clampShape.lineTo(TABLE_RIGHT_X - 0.48, -TABLE_THICKNESS - 0.22);
  clampShape.lineTo(TABLE_RIGHT_X + 0.01, -TABLE_THICKNESS - 0.22);
  clampShape.lineTo(TABLE_RIGHT_X + 0.01, 0.0);
  clampShape.closePath();

  const clampGeo = new THREE.ExtrudeGeometry(clampShape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 2,
  });
  clampGeo.translate(0, 0, -0.11);
  const clampMesh = new THREE.Mesh(clampGeo, mats.castIron);
  clampMesh.castShadow = enableShadows;
  clampMesh.receiveShadow = enableShadows;
  group.add(clampMesh);

  // Threaded clamping screw rising underneath into the underside of the oak slab
  const screwX = TABLE_RIGHT_X - 0.30;
  const screw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.42, 14),
    mats.chrome,
  );
  screw.position.set(screwX, -TABLE_THICKNESS - 0.29, 0);
  group.add(screw);

  // Brass swivel pressure pad pressing flush against bottom of slab
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.055, 0.05, 16),
    mats.brass,
  );
  pad.position.set(screwX, -TABLE_THICKNESS - 0.025, 0);
  group.add(pad);

  // Sliding T-bar handle on clamp screw bottom
  const tBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10),
    mats.chrome,
  );
  tBar.rotation.z = Math.PI / 2;
  tBar.position.set(screwX, -TABLE_THICKNESS - 0.50, 0);
  group.add(tBar);

  // Tall vertical machined steel upright rod rising to the raised pulley height
  const rodX = TABLE_RIGHT_X - 0.08;
  const rodH = PULLEY_CENTER_Y + 0.08;
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, rodH, 16),
    mats.chrome,
  );
  rod.position.set(rodX, 0.12 + rodH / 2, 0);
  rod.castShadow = enableShadows;
  group.add(rod);

  // Wall-mount bracket assembly anchoring the raised pulley rod cleanly to the lab wall below the chalkboard
  const wallZ = -5.73;
  const armY = 0.62; // sits cleanly below chalkboard chalk tray (y=0.88) and behind wave
  const wallFlange = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.36, 0.06),
    mats.castIron,
  );
  wallFlange.position.set(rodX, armY, wallZ + 0.03);
  group.add(wallFlange);

  // 4 brass wall-anchor bolts
  const boltGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10);
  boltGeo.rotateX(Math.PI / 2);
  for (const bx of [-0.12, 0.12]) {
    for (const by of [-0.12, 0.12]) {
      const bolt = new THREE.Mesh(boltGeo, mats.brass);
      bolt.position.set(rodX + bx, armY + by, wallZ + 0.065);
      group.add(bolt);
    }
  }

  // Horizontal steel wall-mount tie rod connecting flange to raised pulley stand collar
  const armLen = Math.abs(wallZ) - 0.06;
  const wallArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, armLen, 12),
    mats.chrome,
  );
  wallArm.rotation.x = Math.PI / 2;
  wallArm.position.set(rodX, armY, wallZ + 0.06 + armLen / 2);
  wallArm.castShadow = enableShadows;
  group.add(wallArm);

  // Brass clamp collar uniting the wall-mount tie arm with the vertical pulley rod
  const armCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.072, 0.095, 16),
    mats.brass,
  );
  armCollar.position.set(rodX, armY, 0);
  group.add(armCollar);

  // Upper brass adjustment collar & thumb screw holding the pulley yoke
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.12, 16),
    mats.brass,
  );
  collar.position.set(rodX, PULLEY_CENTER_Y, 0);
  group.add(collar);

  const thumbScrew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.12, 10),
    mats.brass,
  );
  thumbScrew.rotation.z = Math.PI / 2;
  thumbScrew.position.set(rodX - 0.10, PULLEY_CENTER_Y, 0);
  group.add(thumbScrew);

  // Forked pulley yoke bracket extending horizontally past table edge to PULLEY_X
  const yokeW = PULLEY_X - rodX + 0.08;
  const yokeCenter = (rodX + PULLEY_X) / 2 + 0.02;
  const cheekGeo = new THREE.BoxGeometry(yokeW, 0.075, 0.024);
  const frontCheek = new THREE.Mesh(cheekGeo, mats.castIron);
  frontCheek.position.set(yokeCenter, PULLEY_CENTER_Y, 0.085);
  group.add(frontCheek);
  const backCheek = frontCheek.clone();
  backCheek.position.z = -0.085;
  group.add(backCheek);

  // Pulley center axle pin
  const axle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.24, 14),
    mats.chrome,
  );
  axle.rotation.x = Math.PI / 2;
  axle.position.set(PULLEY_X, PULLEY_CENTER_Y, 0);
  group.add(axle);

  // Lathe-turned grooved pulley wheel!
  // Groove bottom radius = PULLEY_GROOVE_R (0.22), outer flange radius = 0.275
  const wheel = new THREE.Group();
  wheel.position.set(PULLEY_X, PULLEY_CENTER_Y, 0);

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.028, -0.055),
    new THREE.Vector2(0.08, -0.055),
    new THREE.Vector2(0.08, -0.032),
    new THREE.Vector2(0.20, -0.032),
    new THREE.Vector2(0.275, -0.052),
    new THREE.Vector2(0.275, -0.036),
    new THREE.Vector2(PULLEY_GROOVE_R, -0.008),
    new THREE.Vector2(PULLEY_GROOVE_R, 0.008),
    new THREE.Vector2(0.275, 0.036),
    new THREE.Vector2(0.275, 0.052),
    new THREE.Vector2(0.20, 0.032),
    new THREE.Vector2(0.08, 0.032),
    new THREE.Vector2(0.08, 0.055),
    new THREE.Vector2(0.028, 0.055),
  ];
  const wheelGeo = new THREE.LatheGeometry(profile, 36);
  wheelGeo.rotateX(Math.PI / 2); // align rotation axis along Z
  const wheelMesh = new THREE.Mesh(wheelGeo, mats.brass);
  wheelMesh.castShadow = enableShadows;
  wheel.add(wheelMesh);

  // Subtle decorative spokes/boss pins on wheel face so rotation is clearly visible
  const spokePinGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.072, 10);
  spokePinGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pin = new THREE.Mesh(spokePinGeo, mats.castIron);
    pin.position.set(Math.cos(a) * 0.145, Math.sin(a) * 0.145, 0);
    wheel.add(pin);
  }

  group.add(wheel);

  return { group, wheel };
}

export interface WeightHangerHandle {
  group: THREE.Group;
  setMassG: (massG: number) => void;
  setThreadColor: (colorHex: number) => void;
}

/**
 * Suspended vertical thread drop, steel weight hanger, and dynamic stackable slotted discs.
 */
export function createWeightHanger(
  mats: SharedMaterials,
  enableShadows: boolean,
): WeightHangerHandle {
  const group = new THREE.Group();
  const hangerHookY = -0.34;
  const panBaseY = -0.96;

  // Vertical thread segment from pulley groove right tangent down to hanger eye
  const dropLen = PULLEY_CENTER_Y - hangerHookY;
  const dropMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee0,
    roughness: 0.72,
    metalness: 0.02,
  });
  const dropThread = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, dropLen, 8),
    dropMat,
  );
  dropThread.position.set(VERTICAL_THREAD_X, PULLEY_CENTER_Y - dropLen / 2, 0);
  group.add(dropThread);

  // Wire eye hook at top of hanger
  const hangerGroup = new THREE.Group();
  hangerGroup.position.set(VERTICAL_THREAD_X, 0, 0);

  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.01, 8, 16), mats.chrome);
  eyeRing.position.y = hangerHookY - 0.04;
  hangerGroup.add(eyeRing);

  // Central polished steel hanger stem
  const stemLen = hangerHookY - panBaseY;
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, stemLen, 12),
    mats.chrome,
  );
  stem.position.y = panBaseY + stemLen / 2;
  stem.castShadow = enableShadows;
  hangerGroup.add(stem);

  // Base pan disc (10g tare)
  const pan = new THREE.Mesh(
    new THREE.CylinderGeometry(0.23, 0.22, 0.048, 28),
    mats.brushedSteel,
  );
  pan.position.y = panBaseY;
  pan.castShadow = enableShadows;
  hangerGroup.add(pan);

  // Dynamic stack container
  const discStack = new THREE.Group();
  discStack.position.y = panBaseY + 0.024;
  hangerGroup.add(discStack);

  group.add(hangerGroup);

  // Helper to build a real notched slotted weight disc shape
  const makeSlottedDiscGeo = (radius: number, height: number) => {
    const slotW = 0.044;
    const shape = new THREE.Shape();
    const startAngle = Math.asin(Math.min(0.9, slotW / 2 / radius));
    shape.absarc(0, 0, radius, startAngle, Math.PI * 2 - startAngle, false);
    shape.lineTo(0.01, -slotW / 2);
    shape.lineTo(0.01, slotW / 2);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 1,
    });
    geo.rotateX(-Math.PI / 2); // vertical disc stacking upward along +Y
    return geo;
  };

  let lastMassG = -1;
  const setMassG = (massG: number) => {
    const rounded = Math.round(massG / 5) * 5;
    if (rounded === lastMassG) return;
    lastMassG = rounded;

    // Dispose previous dynamic disc geometries
    while (discStack.children.length > 0) {
      const child = discStack.children[0] as THREE.Mesh;
      discStack.remove(child);
      if (child.geometry) child.geometry.dispose();
    }

    const discs = decomposeWeights(massG);
    let yCursor = 0;
    discs.forEach((d, idx) => {
      const geo = makeSlottedDiscGeo(d.radius, d.height);
      const mat =
        d.kind === 'brass' ? mats.brass : d.kind === 'copper' ? mats.copper : mats.brushedSteel;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = yCursor;
      // Rotate each disc's slot angle slightly so slots look hand-stacked
      mesh.rotation.y = (idx * 0.72) % (Math.PI * 2);
      mesh.castShadow = enableShadows;
      discStack.add(mesh);
      yCursor += d.height + 0.011;
    });
  };

  setMassG(65);

  const setThreadColor = (colorHex: number) => {
    dropMat.color.setHex(colorHex);
  };

  return { group, setMassG, setThreadColor };
}

export interface CaliperPointer {
  group: THREE.Group;
  dragBox: THREE.Mesh;
  labelCanvas: HTMLCanvasElement;
  labelTex: THREE.CanvasTexture;
  labelSprite: THREE.Sprite;
  positionCm: number;
  index: number;
}

export interface MeterScaleHandle {
  group: THREE.Group;
  spanBar: THREE.Mesh;
  loopLabelSprite: THREE.Sprite;
  loopLabelCanvas: HTMLCanvasElement;
  loopLabelTex: THREE.CanvasTexture;
  calipers: CaliperPointer[];
  dragTargets: THREE.Mesh[];
  updateScale: (forkPinX: number, lengthM: number, nodePositionsCm: number[], loopLengthCm: number, visible: boolean) => void;
  updateSingleCaliper: (idx: number, posCm: number, snappedNodeIdx?: number) => void;
}

const MAX_CALIPERS = 9;

/**
 * Toggleable floating 3D meter stick (0 cm to 150 cm) right behind the vibrating thread,
 * complete with draggably snappable node caliper pointers & loop-length readout.
 */
export function createMeterScale(
  mats: SharedMaterials,
  maxAniso: number,
  enableShadows: boolean,
): MeterScaleHandle {
  const group = new THREE.Group();
  const rulerY = THREAD_Y + 0.36; // 1.26

  // Main ruler beam spanning 0..150 cm (6.0 units)
  const scaleTex = createMeterScaleTexture(maxAniso);
  const rulerFrontMat = new THREE.MeshStandardMaterial({
    map: scaleTex,
    roughness: 0.68,
    metalness: 0.06,
    color: 0xffffff,
  });
  const rulerSideMat = mats.brushedSteel;
  const rulerGeo = new THREE.BoxGeometry(SCALE_LENGTH_UNITS, 0.24, 0.048);
  const rulerMesh = new THREE.Mesh(rulerGeo, [
    rulerSideMat,
    rulerSideMat,
    rulerSideMat,
    rulerSideMat,
    rulerFrontMat,
    rulerSideMat,
  ]);
  rulerMesh.position.set(SCALE_LENGTH_UNITS / 2, rulerY, SCALE_Z);
  rulerMesh.castShadow = enableShadows;
  group.add(rulerMesh);

  // Subtle brass vertical rail bracket posts on both ends floating lightly above bench
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.38,
    metalness: 0.72,
    transparent: true,
    opacity: 0.65,
  });
  const leftBracket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, rulerY - 0.12, 10),
    postMat,
  );
  leftBracket.position.set(0.06, (rulerY - 0.12) / 2, SCALE_Z);
  group.add(leftBracket);

  const rightBracket = leftBracket.clone();
  rightBracket.position.set(SCALE_LENGTH_UNITS - 0.06, (rulerY - 0.12) / 2, SCALE_Z);
  group.add(rightBracket);

  // Highlighted vibrating-length span bar directly beneath the ruler edge
  const spanBar = new THREE.Mesh(
    new THREE.BoxGeometry(1, 0.032, 0.056),
    new THREE.MeshStandardMaterial({
      color: 0xf5b442,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    }),
  );
  spanBar.position.set(2.0, rulerY - 0.145, SCALE_Z + 0.008);
  group.add(spanBar);

  // Loop-length callout floating cleanly above the node caliper plaques
  const loopLabel = createLabelSprite('L/p = 33.3 cm', undefined, '#f5b442', 360, 74);
  loopLabel.sprite.scale.set(0.92, 0.19, 1);
  loopLabel.sprite.position.set(0.66, rulerY + 0.72, SCALE_Z + 0.05);
  group.add(loopLabel.sprite);

  // Pool of draggable/snappable node caliper pointers
  const calipers: CaliperPointer[] = [];
  const dragTargets: THREE.Mesh[] = [];
  const caliperBodyMat = new THREE.MeshStandardMaterial({
    color: 0xf5b442,
    roughness: 0.28,
    metalness: 0.85,
  });
  const needleMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0x991b1b,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  for (let i = 0; i < MAX_CALIPERS; i++) {
    const cg = new THREE.Group();
    cg.visible = false;

    // Brass slider block riding along bottom of meter stick
    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.28, 0.072), caliperBodyMat);
    slider.position.set(0, rulerY, SCALE_Z + 0.008);
    cg.add(slider);

    // Thin vertical red caliper pointer reaching down near the node height
    const needle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.003, rulerY - THREAD_Y - 0.05, 8),
      needleMat,
    );
    needle.position.set(0, THREAD_Y + (rulerY - THREAD_Y) / 2, SCALE_Z + 0.02);
    cg.add(needle);

    // Invisible wide raycast drag hitbox
    const dragBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.46, 0.2), hitMat);
    dragBox.position.set(0, rulerY, SCALE_Z + 0.02);
    dragBox.userData = { caliperIndex: i };
    cg.add(dragBox);
    dragTargets.push(dragBox);

    // Crisp floating readout plaque above each caliper
    const lbl = createLabelSprite(`N${i}`, '0.0 cm', '#ef4444', 220, 88);
    lbl.sprite.scale.set(0.56, 0.225, 1);
    lbl.sprite.position.set(0, rulerY + (i % 2 === 0 ? 0.56 : 0.34), SCALE_Z + 0.05);
    cg.add(lbl.sprite);

    group.add(cg);
    calipers.push({
      group: cg,
      dragBox,
      labelCanvas: lbl.canvas,
      labelTex: lbl.texture,
      labelSprite: lbl.sprite,
      positionCm: 0,
      index: i,
    });
  }

  const updateSingleCaliper = (idx: number, posCm: number, snappedNodeIdx?: number) => {
    const c = calipers[idx];
    if (!c) return;
    c.positionCm = THREE.MathUtils.clamp(posCm, 0, SCALE_MAX_CM);
    c.group.position.x = (c.positionCm / 100) * WORLD_SCALE;
    const tag = snappedNodeIdx !== undefined ? `N${snappedNodeIdx}` : `C${idx}`;
    drawLabelSpriteCanvas(c.labelCanvas, tag, `x=${c.positionCm.toFixed(1)}cm`, '#ef4444');
    c.labelTex.needsUpdate = true;
  };

  const updateScale = (
    forkPinX: number,
    lengthM: number,
    nodePositionsCm: number[],
    loopLengthCm: number,
    visible: boolean,
  ) => {
    group.visible = visible;
    if (!visible) return;

    // Lock 0 cm mark to the fork pin so readings directly measure x from the fork node!
    group.position.x = forkPinX;

    const lenUnits = lengthM * WORLD_SCALE;
    spanBar.scale.x = Math.max(0.01, lenUnits);
    spanBar.position.x = lenUnits / 2;

    // Keep right bracket anchored under pulley end of active span when reasonable
    rightBracket.position.x = Math.min(SCALE_LENGTH_UNITS - 0.06, Math.max(lenUnits, 1.0));

    // Loop-length callout centered over first loop (N0..N1)
    if (nodePositionsCm.length >= 2) {
      loopLabel.sprite.visible = true;
      const midCm = (nodePositionsCm[0] + nodePositionsCm[1]) / 2;
      loopLabel.sprite.position.x = (midCm / 100) * WORLD_SCALE;
      drawLabelSpriteCanvas(
        loopLabel.canvas,
        `L/p = ${loopLengthCm.toFixed(1)} cm`,
        undefined,
        '#f5b442',
      );
      loopLabel.texture.needsUpdate = true;
    } else {
      loopLabel.sprite.visible = false;
    }

    for (let i = 0; i < MAX_CALIPERS; i++) {
      const c = calipers[i];
      if (i < nodePositionsCm.length) {
        c.group.visible = true;
        updateSingleCaliper(i, nodePositionsCm[i], i);
        // Stagger heights neatly when nodes are close together; always below L/p badge at +0.72
        const tight = loopLengthCm < 24;
        c.labelSprite.position.y = tight
          ? rulerY + (i % 2 === 0 ? 0.28 : 0.48)
          : rulerY + 0.30;
      } else {
        c.group.visible = false;
      }
    }
  };

  return {
    group,
    spanBar,
    loopLabelSprite: loopLabel.sprite,
    loopLabelCanvas: loopLabel.canvas,
    loopLabelTex: loopLabel.texture,
    calipers,
    dragTargets,
    updateScale,
    updateSingleCaliper,
  };
}
