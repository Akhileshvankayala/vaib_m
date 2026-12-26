export type ExperimentMode = 'transverse' | 'longitudinal';
export type ThreadMaterialId = 'cotton' | 'silk' | 'nylon';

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
export const FIXED_FORK_FREQUENCY_HZ = 60;
export const RESONANCE_TOLERANCE = 0.095;

export const MIN_LENGTH_M = 0.5;
export const MAX_LENGTH_M = 1.5;
export const MIN_MASS_G = 10;
export const MAX_MASS_G = 200;
export const MIN_VOLTAGE_V = 2;
export const MAX_VOLTAGE_V = 12;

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
  voltage: number;
  lengthM: number;
  massG: number;
  frequencyHz: number;
  materialId: ThreadMaterialId;
  showScale: boolean;
}

export interface MeldePhysicsState {
  tensionN: number;
  waveSpeedMs: number;
  effectiveStringFreqHz: number;
  exactLoops: number;
  loops: number;
  detuning: number;
  resonanceQuality: number;
  isResonant: boolean;
  wavelengthCm: number;
  loopLengthCm: number;
  nodePositionsCm: number[];
  antinodePositionsCm: number[];
  amplitudeUnits: number;
}

/**
 * Computes exact Melde's experiment standing wave quantities.
 * Transverse:   f_fork = (p / (2 * L)) * sqrt(T / mu)
 * Longitudinal: f_fork = (p / L) * sqrt(T / mu)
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

  const exactLoops = (2 * params.lengthM * effectiveStringFreqHz) / waveSpeedMs;
  const loops = Math.max(1, Math.round(exactLoops));
  const detuning = Math.abs(exactLoops - loops);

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

  const voltageFactor = 0.45 + (params.voltage / 12) * 0.7;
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

export function findNearestResonanceMassG(params: ExperimentParams): {
  loops: number;
  massG: number;
} {
  const current = computeMeldePhysics(params);
  const candidates: Array<{ loops: number; massG: number; dist: number }> = [];

  for (let p = 1; p <= 8; p++) {
    const m = computeResonantMassG(p, params);
    if (m >= MIN_MASS_G && m <= MAX_MASS_G) {
      candidates.push({ loops: p, massG: m, dist: Math.abs(p - current.exactLoops) });
    }
  }

  if (candidates.length === 0) {
    const m = computeResonantMassG(current.loops, params);
    return {
      loops: current.loops,
      massG: Math.min(MAX_MASS_G, Math.max(MIN_MASS_G, Math.round(m * 10) / 10)),
    };
  }

  candidates.sort((a, b) => a.dist - b.dist);
  return {
    loops: candidates[0].loops,
    massG: Math.round(candidates[0].massG * 10) / 10,
  };
}
