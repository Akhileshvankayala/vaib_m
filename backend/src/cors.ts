import type { CorsOptions } from 'cors';

export interface CorsPolicyConfig {
  exactOrigins: Set<string>;
  vercelProjectSlug?: string;
  allowAllVercelPreviews: boolean;
}

const DEFAULT_LOCAL_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
];

/**
 * Normalizes an origin URL by trimming whitespace, removing trailing slashes,
 * and returning scheme + host (+ non-default port) in lowercase.
 * Returns null for invalid or non-HTTP(S) origins.
 */
export function normalizeOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Builds the CORS origin allowlist from environment variables.
 * Never returns wildcard '*' so responses remain safe across browsers.
 */
export function buildCorsPolicy(env: NodeJS.ProcessEnv = process.env): CorsPolicyConfig {
  const exactOrigins = new Set<string>();
  const isProd = env.NODE_ENV === 'production';

  if (!isProd) {
    for (const local of DEFAULT_LOCAL_ORIGINS) {
      exactOrigins.add(local);
    }
  }

  const rawEntries: string[] = [];
  if (env.FRONTEND_URL) rawEntries.push(env.FRONTEND_URL);
  if (env.ALLOWED_ORIGINS) {
    rawEntries.push(...env.ALLOWED_ORIGINS.split(','));
  }

  for (const entry of rawEntries) {
    const normalized = normalizeOrigin(entry);
    if (normalized) {
      exactOrigins.add(normalized);
    }
  }

  const slug = env.VERCEL_PROJECT_SLUG?.trim().toLowerCase();
  const vercelProjectSlug = slug && /^[a-z0-9-]+$/.test(slug) ? slug : undefined;
  const allowAllVercelPreviews = env.ALLOW_VERCEL_PREVIEWS === 'true';

  return {
    exactOrigins,
    vercelProjectSlug,
    allowAllVercelPreviews,
  };
}

/**
 * Checks whether a request Origin header is permitted by the policy.
 * Non-browser requests without an Origin header (health checks, curl) are allowed.
 */
export function isOriginAllowed(origin: string | undefined, policy: CorsPolicyConfig): boolean {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;

  if (policy.exactOrigins.has(normalized)) {
    return true;
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') {
    return false;
  }

  const hostname = parsed.hostname.toLowerCase();

  if (policy.vercelProjectSlug) {
    const slugPattern = new RegExp(
      `^${escapeRegex(policy.vercelProjectSlug)}(-[a-z0-9-]+)?\\.vercel\\.app$`,
      'i',
    );
    if (slugPattern.test(hostname)) {
      return true;
    }
  }

  if (policy.allowAllVercelPreviews) {
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)?\.vercel\.app$/i.test(hostname)) {
      return true;
    }
  }

  return false;
}

export function createCorsOptions(env: NodeJS.ProcessEnv = process.env): CorsOptions {
  const policy = buildCorsPolicy(env);

  return {
    origin(origin, callback) {
      if (isOriginAllowed(origin, policy)) {
        callback(null, true);
        return;
      }
      // Omit Access-Control-Allow-Origin cleanly without throwing a 500 error
      callback(null, false);
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
    credentials: false,
    maxAge: 86400,
    optionsSuccessStatus: 204,
  };
}
