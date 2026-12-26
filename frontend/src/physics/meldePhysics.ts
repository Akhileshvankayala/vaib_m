export type ExperimentMode = 'transverse' | 'longitudinal';
export type ThreadMaterialId = 'cotton' | 'silk' | 'nylon';
export type CameraPresetId = 'full' | 'side' | 'fork' | 'pulley';

export interface ThreadMaterial {
  id: ThreadMaterialId;
  label: string;
  mu: number; // linear mass density in kg/m
  muLabel: string;
  colorHex: number;
  threadRadius: number;
  waveColorHex: number;
}

export const GRAVITY = 9.81; // m/s^2
export const WORLD_SCALE = 4.0; // Three.js units per meter (1 cm = 0.04 units)

export const THREAD_MATERIALS: Record<ThreadMaterialId, ThreadMaterial> = {
  cotton: {
    id: 'cotton',
    label: 'Cotton',
    mu: 0.0004,
    muLabel: '0.40 g/m',
    colorHex: 0xf4eee0,
    threadRadius: 0.011,
    waveColorHex: 0xffe49e,
  },
  silk: {
    id: 'silk',
    label: 'Silk',
    mu: 0.00025,
    muLabel: '0.25 g/m',
    colorHex: 0xfef3c7,
    threadRadius: 0.0085,
    waveColorHex: 0x99f6e4,
  },
  nylon: {
    id: 'nylon',
    label: 'Nylon',
    mu: 0.00062,
    muLabel: '0.62 g/m',
    colorHex: 0xe2ecfa,
    threadRadius: 0.013,
    waveColorHex: 0x7dd3fc,
  },
};

export interface ExperimentParams {
  powerOn: boolean;
  mode: ExperimentMode;
  voltage: number; // 2V to 12V
  lengthM: number; // 0.50m to 1.50m
  massG: number; // 10g to 200g
  frequencyHz: number; // 50Hz to 120Hz
  materialId: ThreadMaterialId;
  showScale: boolean;
}

export const FIXED_FORK_FREQUENCY_HZ = 60;

export const DEFAULT_PARAMS: ExperimentParams = {
  powerOn: true,
  mode: 'transverse',
  voltage: 6,
  lengthM: 1.0,
  massG: 65,
  frequencyHz: FIXED_FORK_FREQUENCY_HZ,
  materialId: 'cotton',
  showScale: true,
};

export interface MeldePhysicsState {
  tensionN: number;
  waveSpeedMs: number;
  effectiveStringFreqHz: number;
  exactLoops: number;
  loops: number;
  detuning: number; // |exactLoops - loops|
  resonanceQuality: number; // 0 (off) to 1 (perfect resonance)
  isResonant: boolean;
  wavelengthCm: number;
  loopLengthCm: number;
  nodePositionsCm: number[];
  antinodePositionsCm: number[];
  amplitudeUnits: number; // peak vertical amplitude in Three.js world units
}

export const RESONANCE_TOLERANCE = 0.095;

/**
 * Computes exact Melde's experiment standing wave quantities.
 * Transverse:   f_fork = (p / (2 * L)) * sqrt(T / mu)   => p = (2 * L * f_fork) / v
 * Longitudinal: f_fork = (p / L) * sqrt(T / mu)         => p = (L * f_fork) / v
 */
export function computeMeldePhysics(params: ExperimentParams): MeldePhysicsState {
  const mat = THREAD_MATERIALS[params.materialId];
  const massKg = Math.max(0.005, params.massG / 1000);
  const tensionN = massKg * GRAVITY;
  const waveSpeedMs = Math.sqrt(tensionN / mat.mu);

  const isTransverse = params.mode === 'transverse';
  const effectiveStringFreqHz = isTransverse
    ? params.frequencyHz
    : params.frequencyHz * 0.5;

  // exact harmonic number p
  const exactLoops = (2 * params.lengthM * effectiveStringFreqHz) / waveSpeedMs;
  const loops = Math.max(1, Math.round(exactLoops));
  const detuning = Math.abs(exactLoops - loops);

  // Smooth Gaussian-like resonance response curve
  const resonanceQuality = Math.exp(-Math.pow(detuning / 0.14, 2));
  const isResonant = params.powerOn && detuning <= RESONANCE_TOLERANCE;

  const wavelengthCm = ((2 * params.lengthM) / loops) * 100;
  const loopLengthCm = (params.lengthM / loops) * 100;

  const nodePositionsCm: number[] = [];
  const antinodePositionsCm: number[] = [];
  for (let i = 0; i <= loops; i++) {
    nodePositionsCm.push((i * params.lengthM * 100) / loops);
    if (i < loops) {
      antinodePositionsCm.push(((i + 0.5) * params.lengthM * 100) / loops);
    }
  }

  // Voltage scales driving energy softly (2V -> 0.55x, 6V -> 0.85x, 12V -> 1.15x)
  const voltageFactor = 0.45 + (params.voltage / 12) * 0.7;
  // Slightly smaller physical amplitude when many loops exist or tension is very high
  const tensionScale = Math.min(1.18, Math.max(0.72, 1.08 - (loops - 2) * 0.08));
  const baseAmp = 0.25 * voltageFactor * tensionScale;
  const amplitudeUnits = params.powerOn
    ? baseAmp * (0.14 + 0.86 * resonanceQuality)
    : 0;

  return {
    tensionN,
    waveSpeedMs,
    effectiveStringFreqHz,
    exactLoops,
    loops,
    detuning,
    resonanceQuality,
    isResonant,
    wavelengthCm,
    loopLengthCm,
    nodePositionsCm,
    antinodePositionsCm,
    amplitudeUnits,
  };
}

/**
 * Computes the mass (grams) required to produce exact integer harmonic p
 * for the given frequency, length, mode, and material.
 */
export function computeResonantMassG(
  targetLoops: number,
  params: Pick<ExperimentParams, 'mode' | 'lengthM' | 'frequencyHz' | 'materialId'>,
): number {
  const mat = THREAD_MATERIALS[params.materialId];
  const p = Math.max(1, Math.round(targetLoops));
  const factor = params.mode === 'transverse' ? 2 : 1;
  const tensionN = Math.pow((factor * params.lengthM * params.frequencyHz) / p, 2) * mat.mu;
  return (tensionN / GRAVITY) * 1000;
}

/**
 * Returns the nearest achievable integer harmonic within the allowed mass range [10g, 200g].
 */
export function findNearestResonanceMassG(params: ExperimentParams): {
  loops: number;
  massG: number;
} {
  const minM = 10;
  const maxM = 200;
  const current = computeMeldePhysics(params);

  // Prefer the rounded loop count if in range, otherwise find closest valid harmonic in [1..8]
  const candidates: Array<{ loops: number; massG: number; dist: number }> = [];
  for (let p = 1; p <= 8; p++) {
    const m = computeResonantMassG(p, params);
    if (m >= minM && m <= maxM) {
      candidates.push({ loops: p, massG: m, dist: Math.abs(p - current.exactLoops) });
    }
  }

  if (candidates.length === 0) {
    // Clamp closest loop mass
    const m = computeResonantMassG(current.loops, params);
    return { loops: current.loops, massG: Math.min(maxM, Math.max(minM, Math.round(m * 10) / 10)) };
  }

  candidates.sort((a, b) => a.dist - b.dist);
  return {
    loops: candidates[0].loops,
    massG: Math.round(candidates[0].massG * 10) / 10,
  };
}

export interface SlottedWeight {
  massG: number;
  radius: number;
  height: number;
  kind: 'brass' | 'steel' | 'copper';
}

/**
 * Breaks a total hanging mass (grams) into realistic slotted discs on the hanger.
 * Assumes hanger pan itself weighs 10g.
 */
export function decomposeWeights(totalMassG: number): SlottedWeight[] {
  const HANGER_BASE_G = 10;
  let remaining = Math.max(0, Math.round((totalMassG - HANGER_BASE_G) / 5) * 5);
  const discs: SlottedWeight[] = [];

  const denominations: Array<{
    massG: number;
    radius: number;
    height: number;
    kind: 'brass' | 'steel' | 'copper';
  }> = [
    { massG: 50, radius: 0.21, height: 0.068, kind: 'brass' },
    { massG: 20, radius: 0.175, height: 0.052, kind: 'steel' },
    { massG: 10, radius: 0.145, height: 0.04, kind: 'copper' },
    { massG: 5, radius: 0.125, height: 0.028, kind: 'brass' },
  ];

  for (const d of denominations) {
    while (remaining >= d.massG && discs.length < 10) {
      discs.push({ ...d });
      remaining -= d.massG;
    }
  }
  return discs;
}

/**
 * Evaluates normalized transverse displacement of the string at fraction u in [0, 1]
 * and animation phase phi (radians). Off-resonance mixes in damped traveling beats.
 */
export function sampleStringDisplacement(
  u: number,
  phi: number,
  state: MeldePhysicsState,
  powerOn: boolean,
): number {
  if (!powerOn || u <= 0 || u >= 1) return 0;

  const p = state.exactLoops;
  const resonantShape = Math.sin(state.loops * Math.PI * u) * Math.sin(phi);
  if (state.resonanceQuality > 0.92) {
    return resonantShape * state.amplitudeUnits;
  }

  // Off-resonance: messy beating superposition of mismatched standing + damped traveling components
  const q = state.resonanceQuality;
  const mismatch =
    Math.sin(p * Math.PI * u) * Math.sin(phi) * 0.6 +
    Math.sin((p + 0.7) * Math.PI * u - phi * 1.17) * 0.45 +
    Math.sin((p - 0.55) * Math.PI * u + phi * 0.83) * 0.3;
  // Spatial damping toward the pulley when off resonance
  const boundaryEnvelope = Math.sin(Math.PI * u) * (1 - 0.38 * u * (1 - q));
  const combined = resonantShape * q + mismatch * boundaryEnvelope * (1 - q);
  return combined * state.amplitudeUnits;
}
