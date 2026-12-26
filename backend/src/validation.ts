import {
  ExperimentMode,
  ExperimentParams,
  FIXED_FORK_FREQUENCY_HZ,
  MAX_LENGTH_M,
  MAX_MASS_G,
  MAX_VOLTAGE_V,
  MIN_LENGTH_M,
  MIN_MASS_G,
  MIN_VOLTAGE_V,
  THREAD_MATERIALS,
  ThreadMaterialId,
} from './physics/meldePhysics.ts';

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

const VALID_MODES = new Set<ExperimentMode>(['transverse', 'longitudinal']);
const VALID_MATERIALS = new Set<ThreadMaterialId>(
  Object.keys(THREAD_MATERIALS) as ThreadMaterialId[],
);

function asFiniteNumber(value: unknown, field: string, min: number, max: number): ValidationResult<number> {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return { ok: false, error: `${field} must be a finite number.` };
  }
  if (value < min || value > max) {
    return { ok: false, error: `${field} must be between ${min} and ${max}.` };
  }
  return { ok: true, value };
}

export function validateExperimentInput(body: unknown): ValidationResult<ExperimentParams> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const record = body as Record<string, unknown>;

  const powerOn = record.powerOn === undefined ? true : record.powerOn;
  if (typeof powerOn !== 'boolean') {
    return { ok: false, error: 'powerOn must be a boolean.' };
  }

  const showScale = record.showScale === undefined ? true : record.showScale;
  if (typeof showScale !== 'boolean') {
    return { ok: false, error: 'showScale must be a boolean.' };
  }

  const mode = record.mode;
  if (typeof mode !== 'string' || !VALID_MODES.has(mode as ExperimentMode)) {
    return { ok: false, error: 'mode must be "transverse" or "longitudinal".' };
  }

  const materialId = record.materialId;
  if (typeof materialId !== 'string' || !VALID_MATERIALS.has(materialId as ThreadMaterialId)) {
    return { ok: false, error: 'materialId must be "cotton", "silk", or "nylon".' };
  }

  const lengthRes = asFiniteNumber(record.lengthM, 'lengthM', MIN_LENGTH_M, MAX_LENGTH_M);
  if (!lengthRes.ok) return lengthRes;

  const massRes = asFiniteNumber(record.massG, 'massG', MIN_MASS_G, MAX_MASS_G);
  if (!massRes.ok) return massRes;

  const voltageRaw = record.voltage === undefined ? 6 : record.voltage;
  const voltageRes = asFiniteNumber(voltageRaw, 'voltage', MIN_VOLTAGE_V, MAX_VOLTAGE_V);
  if (!voltageRes.ok) return voltageRes;

  return {
    ok: true,
    value: {
      powerOn,
      showScale,
      mode: mode as ExperimentMode,
      materialId: materialId as ThreadMaterialId,
      lengthM: lengthRes.value,
      massG: massRes.value,
      voltage: voltageRes.value,
      // Tuning fork natural frequency is intentionally fixed at 60 Hz
      frequencyHz: FIXED_FORK_FREQUENCY_HZ,
    },
  };
}
