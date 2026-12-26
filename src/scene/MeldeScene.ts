import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraPresetId,
  ExperimentParams,
  MeldePhysicsState,
  THREAD_MATERIALS,
  WORLD_SCALE,
  computeMeldePhysics,
  sampleStringDisplacement,
} from '../physics/meldePhysics';
import {
  PULLEY_CENTER_Y,
  PULLEY_GROOVE_R,
  PULLEY_X,
  SCALE_Z,
  THREAD_Y,
  createBatteryEliminator,
  createLabBenchAndRoom,
  createMeterScale,
  createPulleyClamp,
  createSharedMaterials,
  createTuningForkAssembly,
  createWeightHanger,
} from './apparatus';
import { createLabelSprite, drawLabelSpriteCanvas } from './textures';

const WAVE_SEGMENTS = 96;
const MAX_NODES = 9;
const GHOST_OFFSETS = [-1.0, -0.68, -0.35, 0.35, 0.68, 1.0];

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecMid1 = new THREE.Vector3();
const _vecMid2 = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface CameraPreset {
  pos: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  full: {
    pos: [0.85, 2.55, 11.9],
    target: [0.75, 0.55, -0.1],
  },
  side: {
    pos: [2.35, 1.52, 5.5],
    target: [2.35, 1.32, -0.12],
  },
  fork: {
    pos: [-0.95, 1.65, 3.1],
    target: [0.22, 0.85, -0.25],
  },
  pulley: {
    pos: [5.65, 0.65, 3.75],
    target: [4.38, 0.05, 0.0],
  },
};

export interface SceneCallbacks {
  onWebGLContextLost?: () => void;
  onWebGLContextRestored?: () => void;
}

export class MeldeSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;

  private sharedMats: ReturnType<typeof createSharedMaterials>;
  private battery: ReturnType<typeof createBatteryEliminator>;
  private fork: ReturnType<typeof createTuningForkAssembly>;
  private pulley: ReturnType<typeof createPulleyClamp>;
  private hanger: ReturnType<typeof createWeightHanger>;
  private meterScale: ReturnType<typeof createMeterScale>;

  // Dynamic connecting wires
  private wireRedMesh: THREE.Mesh | null = null;
  private wireBlackMesh: THREE.Mesh | null = null;
  private wireRedMat: THREE.MeshStandardMaterial;
  private wireBlackMat: THREE.MeshStandardMaterial;
  private lastWireForkX = -999;
  private lastWireForkRot = -999;

  // Standing wave visualization meshes
  private activeStringMesh: THREE.Mesh;
  private activeStringGeo: THREE.BufferGeometry;
  private activeStringMat: THREE.MeshStandardMaterial;
  private envelopeRibbonMesh: THREE.Mesh;
  private envelopeRibbonGeo: THREE.BufferGeometry;
  private envelopeRibbonMat: THREE.MeshBasicMaterial;
  private ghostLines: THREE.Line[] = [];
  private ghostMats: THREE.LineBasicMaterial[] = [];

  // Arc thread hugging top-right quadrant of pulley groove
  private arcThreadMesh: THREE.Mesh;
  private arcThreadMat: THREE.MeshStandardMaterial;

  // Node & Antinode marker pools
  private nodeSpheres: THREE.Mesh[] = [];
  private nodeLabels: Array<{
    sprite: THREE.Sprite;
    canvas: HTMLCanvasElement;
    texture: THREE.CanvasTexture;
  }> = [];
  private antinodeMarkers: THREE.Mesh[] = [];
  private nodeMat: THREE.MeshStandardMaterial;
  private antinodeMat: THREE.MeshBasicMaterial;

  // State & Animation
  private params: ExperimentParams;
  private physics: MeldePhysicsState;
  private currentForkModeBlend = 0; // 0 = vertical (transverse), 1 = horizontal (longitudinal)
  private currentForkPinX = 0.38;
  private lastPulleyWheelAngle = 0;
  private phase = 0;
  private simTime = 0;
  private lastFrameMs = 0;
  private frameId = 0;
  private disposed = false;

  // Camera damping transition
  private cameraAnimating = false;

  // Dragging calipers along the floating 3D meter scale
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -SCALE_Z);
  private draggingCaliperIdx: number | null = null;

  private callbacks: SceneCallbacks;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialParams: ExperimentParams,
    callbacks: SceneCallbacks = {},
  ) {
    this.container = container;
    this.params = { ...initialParams };
    this.physics = computeMeldePhysics(this.params);
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Context loss safety
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
      false,
    );

    // Scene + soft studio fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x18202a);
    this.scene.fog = new THREE.Fog(0x18202a, 14, 34);

    // Procedural RoomEnvironment for rich brass/steel/copper reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera positioned at clean full-bench hero angle
    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 80);
    const fullPreset = CAMERA_PRESETS.full;
    this.camera.position.set(...fullPreset.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...fullPreset.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 1.8;
    this.controls.maxDistance = 19;
    this.controls.maxPolarAngle = Math.PI * 0.58;
    this.controls.addEventListener('start', () => {
      this.cameraAnimating = false;
    });
    this.controls.update();

    // Balanced 3-point warm/cool laboratory lighting rig
    const hemi = new THREE.HemisphereLight(0xaad0f5, 0x3f3020, 0.72);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.0);
    keyLight.position.set(4.5, 9.0, 6.2);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 26;
      keyLight.shadow.camera.left = -7.5;
      keyLight.shadow.camera.right = 7.5;
      keyLight.shadow.camera.top = 5.5;
      keyLight.shadow.camera.bottom = -4.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8bbef0, 0.85);
    rimLight.position.set(-6.0, 4.0, -5.0);
    this.scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.45);
    fillLight.position.set(-4.5, 2.5, 7.5);
    this.scene.add(fillLight);

    // Build shared materials and apparatus
    const shadows = !this.isSoftwareGl;
    this.sharedMats = createSharedMaterials(maxAniso);

    const benchRoom = createLabBenchAndRoom(this.sharedMats, maxAniso, shadows);
    this.scene.add(benchRoom);

    this.battery = createBatteryEliminator(this.sharedMats, maxAniso, shadows);
    this.battery.group.position.set(-3.88, 0, -0.35);
    this.battery.group.rotation.y = 0.24;
    this.scene.add(this.battery.group);

    this.currentForkPinX = PULLEY_X - this.params.lengthM * WORLD_SCALE;
    this.currentForkModeBlend = this.params.mode === 'longitudinal' ? 1 : 0;

    this.fork = createTuningForkAssembly(this.sharedMats, shadows);
    this.fork.group.position.set(this.currentForkPinX, 0, 0);
    this.fork.setModeBlend(this.currentForkModeBlend);
    this.scene.add(this.fork.group);

    this.pulley = createPulleyClamp(this.sharedMats, shadows);
    this.scene.add(this.pulley.group);

    this.hanger = createWeightHanger(this.sharedMats, shadows);
    this.scene.add(this.hanger.group);

    this.meterScale = createMeterScale(this.sharedMats, maxAniso, shadows);
    this.scene.add(this.meterScale.group);

    // Dynamic insulated wire materials
    this.wireRedMat = new THREE.MeshStandardMaterial({
      color: 0xd93232,
      roughness: 0.52,
      metalness: 0.08,
    });
    this.wireBlackMat = new THREE.MeshStandardMaterial({
      color: 0x1b2028,
      roughness: 0.62,
      metalness: 0.08,
    });

    // Thread arc wrapping smoothly over the top-right quarter of the pulley groove
    const arcPoints: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI / 2 - (i / 14) * (Math.PI / 2);
      arcPoints.push(
        new THREE.Vector3(
          PULLEY_X + Math.cos(a) * PULLEY_GROOVE_R,
          PULLEY_CENTER_Y + Math.sin(a) * PULLEY_GROOVE_R,
          0,
        ),
      );
    }
    const arcCurve = new THREE.CatmullRomCurve3(arcPoints);
    this.arcThreadMat = new THREE.MeshStandardMaterial({
      color: THREAD_MATERIALS[this.params.materialId].colorHex,
      roughness: 0.7,
      metalness: 0.02,
    });
    this.arcThreadMesh = new THREE.Mesh(
      new THREE.TubeGeometry(arcCurve, 16, 0.012, 8, false),
      this.arcThreadMat,
    );
    this.scene.add(this.arcThreadMesh);

    // Active vibrating thread rendered as a thickened ribbon strip (fast, crisp, high contrast)
    const strVerts = new Float32Array((WAVE_SEGMENTS + 1) * 2 * 3);
    const strIndices: number[] = [];
    for (let i = 0; i < WAVE_SEGMENTS; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      strIndices.push(a, b, c, b, d, c);
    }
    this.activeStringGeo = new THREE.BufferGeometry();
    this.activeStringGeo.setAttribute('position', new THREE.BufferAttribute(strVerts, 3));
    this.activeStringGeo.setIndex(strIndices);
    this.activeStringMat = new THREE.MeshStandardMaterial({
      color: THREAD_MATERIALS[this.params.materialId].colorHex,
      emissive: 0xffe09c,
      emissiveIntensity: 0.38,
      roughness: 0.45,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    this.activeStringMesh = new THREE.Mesh(this.activeStringGeo, this.activeStringMat);
    this.activeStringMesh.frustumCulled = false;
    this.scene.add(this.activeStringMesh);

    // Translucent standing-wave envelope fill ribbon for persistence-of-vision glow
    const envVerts = new Float32Array((WAVE_SEGMENTS + 1) * 2 * 3);
    this.envelopeRibbonGeo = new THREE.BufferGeometry();
    this.envelopeRibbonGeo.setAttribute('position', new THREE.BufferAttribute(envVerts, 3));
    this.envelopeRibbonGeo.setIndex(strIndices);
    this.envelopeRibbonMat = new THREE.MeshBasicMaterial({
      color: THREAD_MATERIALS[this.params.materialId].waveColorHex,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.envelopeRibbonMesh = new THREE.Mesh(this.envelopeRibbonGeo, this.envelopeRibbonMat);
    this.envelopeRibbonMesh.frustumCulled = false;
    this.scene.add(this.envelopeRibbonMesh);

    // Ghosting persistence-of-vision curves
    for (let g = 0; g < GHOST_OFFSETS.length; g++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array((WAVE_SEGMENTS + 1) * 3), 3),
      );
      const isOuter = Math.abs(GHOST_OFFSETS[g]) > 0.9;
      const mat = new THREE.LineBasicMaterial({
        color: THREAD_MATERIALS[this.params.materialId].waveColorHex,
        transparent: true,
        opacity: isOuter ? 0.62 : 0.25,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      this.scene.add(line);
      this.ghostLines.push(line);
      this.ghostMats.push(mat);
    }

    // Node marker spheres (N0, N1, N2...) + Antinode markers
    this.nodeMat = new THREE.MeshStandardMaterial({
      color: 0xff3b3b,
      emissive: 0xdc2626,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.1,
    });
    const nodeGeo = new THREE.SphereGeometry(0.044, 16, 12);

    this.antinodeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const antiGeo = new THREE.OctahedronGeometry(0.032, 0);

    for (let i = 0; i < MAX_NODES; i++) {
      const sph = new THREE.Mesh(nodeGeo, this.nodeMat);
      sph.visible = false;
      this.scene.add(sph);
      this.nodeSpheres.push(sph);

      const lbl = createLabelSprite(`N${i}`, undefined, '#ef4444', 120, 62);
      lbl.sprite.scale.set(0.28, 0.145, 1);
      lbl.sprite.visible = false;
      this.scene.add(lbl.sprite);
      this.nodeLabels.push(lbl);

      const anti = new THREE.Mesh(antiGeo, this.antinodeMat);
      anti.visible = false;
      this.scene.add(anti);
      this.antinodeMarkers.push(anti);
    }

    // Apply initial parameter state to all 3D models & wires
    this.syncParameters(this.params, true);

    // Pre-warm shaders on GPU only
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind pointer events for draggable meter scale calipers
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);

    // Resize observer
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastFrameMs = performance.now();
    this.tick();
  }

  public updateParams(next: ExperimentParams): void {
    const prevMass = this.params.massG;
    this.params = { ...next };
    this.physics = computeMeldePhysics(this.params);
    if (Math.abs(next.massG - prevMass) > 0.2) {
      // Gently turn pulley wheel slightly proportional to mass shift for mechanical realism
      this.lastPulleyWheelAngle += (next.massG - prevMass) * 0.015;
    }
    this.syncParameters(this.params, false);
  }

  public setCameraPreset(presetId: CameraPresetId): void {
    const p = CAMERA_PRESETS[presetId];
    _camGoalPos.set(...p.pos);
    _camGoalTarget.set(...p.target);
    this.cameraAnimating = true;
    // On software WebGL still transition quickly and smoothly across frames
    if (this.isSoftwareGl) {
      this.camera.position.copy(_camGoalPos);
      this.controls.target.copy(_camGoalTarget);
      this.controls.update();
      this.cameraAnimating = false;
    }
  }

  private syncParameters(p: ExperimentParams, immediate: boolean): void {
    this.battery.setPowered(p.powerOn);
    this.battery.setVoltage(p.voltage);
    this.hanger.setMassG(p.massG);

    const mat = THREAD_MATERIALS[p.materialId];
    this.hanger.setThreadColor(mat.colorHex);
    this.arcThreadMat.color.setHex(mat.colorHex);
    this.activeStringMat.color.setHex(mat.colorHex);
    this.activeStringMat.emissive.setHex(mat.waveColorHex);
    this.envelopeRibbonMat.color.setHex(mat.waveColorHex);
    this.ghostMats.forEach((m) => m.color.setHex(mat.waveColorHex));

    if (immediate) {
      this.currentForkPinX = PULLEY_X - p.lengthM * WORLD_SCALE;
      this.currentForkModeBlend = p.mode === 'longitudinal' ? 1 : 0;
      this.fork.group.position.x = this.currentForkPinX;
      this.fork.setModeBlend(this.currentForkModeBlend);
      this.rebuildConnectingWires();
    }

    this.updateNodesAndScale();
  }

  private updateNodesAndScale(): void {
    const activeLenUnits = PULLEY_X - this.currentForkPinX;
    const nodeCms = this.physics.nodePositionsCm;
    const antiCms = this.physics.antinodePositionsCm;

    // Color-shift node aura between vivid ruby (resonance) and muted amber (off resonance)
    if (this.physics.isResonant) {
      this.nodeMat.color.setHex(0xff3b3b);
      this.nodeMat.emissive.setHex(0xdc2626);
      this.nodeMat.emissiveIntensity = 1.65;
    } else {
      this.nodeMat.color.setHex(0xf59e0b);
      this.nodeMat.emissive.setHex(0xb45309);
      this.nodeMat.emissiveIntensity = 0.7;
    }

    const showMarkers = this.params.powerOn;
    for (let i = 0; i < MAX_NODES; i++) {
      const sph = this.nodeSpheres[i];
      const lbl = this.nodeLabels[i];
      if (showMarkers && i < nodeCms.length && this.physics.resonanceQuality > 0.25) {
        const xWorld = this.currentForkPinX + (nodeCms[i] / (this.params.lengthM * 100)) * activeLenUnits;
        sph.visible = true;
        sph.position.set(xWorld, THREAD_Y, 0);
        const s = this.physics.isResonant ? 1.0 : 0.76;
        sph.scale.setScalar(s);

        lbl.sprite.visible = true;
        lbl.sprite.position.set(xWorld, THREAD_Y - 0.16, 0.08);
        drawLabelSpriteCanvas(
          lbl.canvas,
          `N${i}`,
          undefined,
          this.physics.isResonant ? '#ef4444' : '#f59e0b',
        );
        lbl.texture.needsUpdate = true;
      } else {
        sph.visible = false;
        lbl.sprite.visible = false;
      }

      const anti = this.antinodeMarkers[i];
      if (showMarkers && i < antiCms.length && this.physics.isResonant) {
        const ax = this.currentForkPinX + (antiCms[i] / (this.params.lengthM * 100)) * activeLenUnits;
        anti.visible = true;
        anti.position.set(ax, THREAD_Y + this.physics.amplitudeUnits + 0.06, 0);
      } else {
        anti.visible = false;
      }
    }

    this.meterScale.updateScale(
      this.currentForkPinX,
      this.params.lengthM,
      this.physics.nodePositionsCm,
      this.physics.loopLengthCm,
      this.params.showScale,
    );
  }

  private rebuildConnectingWires(): void {
    this.battery.group.updateMatrixWorld(true);
    this.fork.group.updateMatrixWorld(true);

    const buildWire = (
      fromObj: THREE.Object3D,
      toObj: THREE.Object3D,
      mat: THREE.MeshStandardMaterial,
      sagZOffset: number,
      oldMesh: THREE.Mesh | null,
    ): THREE.Mesh => {
      fromObj.getWorldPosition(_vecA);
      toObj.getWorldPosition(_vecB);

      const midX = (_vecA.x + _vecB.x) * 0.5;
      _vecMid1.set(
        THREE.MathUtils.lerp(_vecA.x, midX, 0.55),
        Math.max(0.036, Math.min(_vecA.y, _vecB.y) - 0.18),
        THREE.MathUtils.lerp(_vecA.z, _vecB.z, 0.35) + sagZOffset,
      );
      _vecMid2.set(
        THREE.MathUtils.lerp(midX, _vecB.x, 0.45),
        Math.max(0.034, Math.min(_vecA.y, _vecB.y) - 0.22),
        THREE.MathUtils.lerp(_vecA.z, _vecB.z, 0.72) + sagZOffset * 0.65,
      );

      const curve = new THREE.CatmullRomCurve3([
        _vecA.clone(),
        _vecMid1.clone(),
        _vecMid2.clone(),
        _vecB.clone(),
      ]);
      const geo = new THREE.TubeGeometry(curve, 28, 0.017, 8, false);

      if (oldMesh) {
        oldMesh.geometry.dispose();
        oldMesh.geometry = geo;
        return oldMesh;
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = !this.isSoftwareGl;
      this.scene.add(mesh);
      return mesh;
    };

    this.wireRedMesh = buildWire(
      this.battery.posTerminal,
      this.fork.posTerminal,
      this.wireRedMat,
      0.34,
      this.wireRedMesh,
    );
    this.wireBlackMesh = buildWire(
      this.battery.negTerminal,
      this.fork.negTerminal,
      this.wireBlackMat,
      0.16,
      this.wireBlackMesh,
    );
    this.lastWireForkX = this.currentForkPinX;
    this.lastWireForkRot = this.currentForkModeBlend;
  }

  private updateWaveGeometry(): void {
    const startX = this.currentForkPinX;
    const endX = PULLEY_X;
    const span = endX - startX;
    const halfThick = THREAD_MATERIALS[this.params.materialId].threadRadius * 1.15;

    const strPos = this.activeStringGeo.attributes.position as THREE.BufferAttribute;
    const envPos = this.envelopeRibbonGeo.attributes.position as THREE.BufferAttribute;
    const p = this.physics;
    const on = this.params.powerOn;

    // Slight longitudinal elastic shimmer offset when in Longitudinal Mode
    const isLong = this.params.mode === 'longitudinal';
    const shimmer = on ? Math.sin(this.phase * (isLong ? 2 : 1)) * 0.012 : 0;

    for (let i = 0; i <= WAVE_SEGMENTS; i++) {
      const u = i / WAVE_SEGMENTS;
      const x = startX + u * span;
      const yDisp = sampleStringDisplacement(u, this.phase, p, on);
      const y = THREAD_Y + yDisp;

      // Active string thickened horizontal ribbon (always readable from front/side/top)
      strPos.setXYZ(i * 2, x, y + halfThick, 0);
      strPos.setXYZ(i * 2 + 1, x, y - halfThick, 0);

      // Envelope band between +peak and -peak
      const envAmp = on
        ? p.resonanceQuality > 0.85
          ? Math.abs(Math.sin(p.loops * Math.PI * u)) * p.amplitudeUnits
          : Math.sin(Math.PI * u) * p.amplitudeUnits * 0.85
        : 0;
      envPos.setXYZ(i * 2, x, THREAD_Y + envAmp + shimmer * envAmp, 0);
      envPos.setXYZ(i * 2 + 1, x, THREAD_Y - envAmp - shimmer * envAmp, 0);
    }
    strPos.needsUpdate = true;
    envPos.needsUpdate = true;
    this.activeStringGeo.computeVertexNormals();

    this.envelopeRibbonMesh.visible = on;
    this.envelopeRibbonMat.opacity = p.isResonant ? 0.16 : 0.08;
    this.activeStringMat.emissiveIntensity = on ? (p.isResonant ? 0.62 : 0.28) : 0.05;

    // Ghosting persistence-of-vision curves
    for (let g = 0; g < GHOST_OFFSETS.length; g++) {
      const line = this.ghostLines[g];
      line.visible = on;
      if (!on) continue;
      const offsetFactor = GHOST_OFFSETS[g];
      const gPos = line.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i <= WAVE_SEGMENTS; i++) {
        const u = i / WAVE_SEGMENTS;
        const x = startX + u * span;
        let yDisp: number;
        if (p.resonanceQuality > 0.85) {
          yDisp = Math.sin(p.loops * Math.PI * u) * p.amplitudeUnits * offsetFactor;
        } else {
          yDisp = sampleStringDisplacement(u, this.phase + offsetFactor * 1.4, p, true);
        }
        gPos.setXYZ(i, x, THREAD_Y + yDisp, 0);
      }
      gPos.needsUpdate = true;
      const mat = this.ghostMats[g];
      const isOuter = Math.abs(offsetFactor) > 0.9;
      mat.opacity = p.isResonant ? (isOuter ? 0.68 : 0.26) : isOuter ? 0.34 : 0.14;
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
    this.lastFrameMs = now;
    this.simTime += dt;

    // Visual wave angular speed scales softly with effective string frequency
    const visualOmega = 6.5 + (this.physics.effectiveStringFreqHz / 60) * 8.0;
    if (this.params.powerOn) {
      this.phase += dt * visualOmega;
    }

    // Smoothly damp tuning fork position (L) and vertical-to-horizontal orientation (mode)
    const targetForkX = PULLEY_X - this.params.lengthM * WORLD_SCALE;
    const targetBlend = this.params.mode === 'longitudinal' ? 1 : 0;
    const forkMoving =
      Math.abs(this.currentForkPinX - targetForkX) > 0.002 ||
      Math.abs(this.currentForkModeBlend - targetBlend) > 0.002;

    if (forkMoving) {
      if (this.isSoftwareGl) {
        this.currentForkPinX = targetForkX;
        this.currentForkModeBlend = targetBlend;
      } else {
        this.currentForkPinX = THREE.MathUtils.damp(this.currentForkPinX, targetForkX, 10, dt);
        this.currentForkModeBlend = THREE.MathUtils.damp(this.currentForkModeBlend, targetBlend, 8, dt);
      }
      this.fork.group.position.x = this.currentForkPinX;
      this.fork.setModeBlend(this.currentForkModeBlend);
      if (this.draggingCaliperIdx === null) {
        this.updateNodesAndScale();
      }
    }

    // Refresh connecting wire tubes whenever fork slides or rotates
    if (
      Math.abs(this.currentForkPinX - this.lastWireForkX) > 0.01 ||
      Math.abs(this.currentForkModeBlend - this.lastWireForkRot) > 0.015
    ) {
      this.rebuildConnectingWires();
    }

    // Vibrate fork prongs + interrupter spark flicker
    this.fork.updateVibration(
      this.simTime,
      this.phase * (this.params.mode === 'longitudinal' ? 2 : 1),
      this.params.powerOn,
      this.params.mode,
      this.params.voltage,
    );

    // Subtle pulley rotation responding to mass changes & micro oscillation
    const microPulley = this.params.powerOn ? Math.sin(this.phase) * 0.018 : 0;
    this.pulley.wheel.rotation.z = THREE.MathUtils.damp(
      this.pulley.wheel.rotation.z,
      this.lastPulleyWheelAngle + microPulley,
      8,
      dt,
    );

    // Smooth camera preset glide
    if (this.cameraAnimating) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoalPos.x, 7, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoalPos.y, 7, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoalPos.z, 7, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camGoalTarget.x, 7, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camGoalTarget.y, 7, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camGoalTarget.z, 7, dt);
      if (this.camera.position.distanceTo(_camGoalPos) < 0.025) {
        this.cameraAnimating = false;
      }
    }

    this.updateWaveGeometry();
    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.frameId = window.setTimeout(cb, 85);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 8);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 8);
  }

  private updatePointerNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (!this.params.showScale) return;
    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.meterScale.dragTargets, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.caliperIndex as number;
      if (this.meterScale.calipers[idx]?.group.visible) {
        this.draggingCaliperIdx = idx;
        this.controls.enabled = false;
        this.renderer.domElement.style.cursor = 'ew-resize';
      }
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.draggingCaliperIdx === null) return;
    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    if (this.raycaster.ray.intersectPlane(this.dragPlane, _vecA)) {
      const cm = ((_vecA.x - this.currentForkPinX) / WORLD_SCALE) * 100;
      this.meterScale.updateSingleCaliper(this.draggingCaliperIdx, cm);
    }
  };

  private handlePointerUp = (): void => {
    if (this.draggingCaliperIdx === null) return;
    const idx = this.draggingCaliperIdx;
    const caliper = this.meterScale.calipers[idx];
    // Snap smoothly to nearest visible node if within 5 cm
    let snappedIdx: number | undefined;
    let bestDist = 5.0;
    this.physics.nodePositionsCm.forEach((nCm, nIdx) => {
      const d = Math.abs(caliper.positionCm - nCm);
      if (d < bestDist) {
        bestDist = d;
        snappedIdx = nIdx;
      }
    });
    if (snappedIdx !== undefined) {
      this.meterScale.updateSingleCaliper(idx, this.physics.nodePositionsCm[snappedIdx], snappedIdx);
    }
    this.draggingCaliperIdx = null;
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = 'grab';
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.callbacks.onWebGLContextLost?.();
  };

  private handleContextRestored = (): void => {
    this.callbacks.onWebGLContextRestored?.();
    this.tick();
  };

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.controls.dispose();
    this.sharedMats.dispose();
    this.activeStringGeo.dispose();
    this.activeStringMat.dispose();
    this.envelopeRibbonGeo.dispose();
    this.envelopeRibbonMat.dispose();
    this.ghostLines.forEach((l) => l.geometry.dispose());
    this.ghostMats.forEach((m) => m.dispose());
    this.wireRedMesh?.geometry.dispose();
    this.wireBlackMesh?.geometry.dispose();
    this.wireRedMat.dispose();
    this.wireBlackMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
