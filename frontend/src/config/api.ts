import {
  ExperimentParams,
  findNearestResonanceMassG,
} from '../physics/meldePhysics';

export interface AutoTuneResponse {
  loops: number;
  massG: number;
  source: 'api' | 'local';
}

/**
 * Returns the normalized backend API base URL.
 * - In local AI Studio preview / same-origin hosting, defaults to '' (relative /api/...).
 * - On Vercel, set VITE_API_BASE_URL to your deployed Render URL (e.g. https://melde-api.onrender.com).
 */
export function getApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL ?? '').trim();
  if (!raw) return '';
  return raw.replace(/\/+$/, '');
}

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
}

/**
 * Requests nearest resonance tuning from the Express backend API.
 * Falls back cleanly to local deterministic physics if the backend is offline or cold-starting.
 */
export async function fetchAutoTune(
  params: ExperimentParams,
  timeoutMs = 2500,
): Promise<AutoTuneResponse> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(buildApiUrl('/api/auto-tune'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        powerOn: params.powerOn,
        mode: params.mode,
        voltage: params.voltage,
        lengthM: params.lengthM,
        massG: params.massG,
        materialId: params.materialId,
        showScale: params.showScale,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`API returned HTTP ${res.status}`);
    }

    const data = (await res.json()) as { loops?: unknown; massG?: unknown };
    if (
      typeof data.loops === 'number' &&
      Number.isFinite(data.loops) &&
      typeof data.massG === 'number' &&
      Number.isFinite(data.massG)
    ) {
      return {
        loops: data.loops,
        massG: data.massG,
        source: 'api',
      };
    }

    throw new Error('Malformed auto-tune response.');
  } catch {
    const fallback = findNearestResonanceMassG(params);
    return {
      loops: fallback.loops,
      massG: fallback.massG,
      source: 'local',
    };
  } finally {
    window.clearTimeout(timer);
  }
}
