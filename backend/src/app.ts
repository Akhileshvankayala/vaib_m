import cors from 'cors';
import express, { Express, NextFunction, Request, Response } from 'express';
import { buildCorsPolicy, createCorsOptions, isOriginAllowed } from './cors.ts';
import {
  FIXED_FORK_FREQUENCY_HZ,
  THREAD_MATERIALS,
  computeMeldePhysics,
  findNearestResonanceMassG,
} from './physics/meldePhysics.ts';
import { validateExperimentInput } from './validation.ts';

/**
 * Creates the Express API router with CORS, security headers, and strict validation.
 * Exported separately so it can run standalone on Render OR be mounted inside the
 * AI Studio preview server on port 3000.
 */
export function createApiRouter(env: NodeJS.ProcessEnv = process.env): express.Router {
  const router = express.Router();
  const policy = buildCorsPolicy(env);
  const corsMiddleware = cors(createCorsOptions(env));

  router.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.append('Vary', 'Origin');

    const origin = req.headers.origin;
    if (origin && !isOriginAllowed(origin, policy)) {
      res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
      return;
    }
    next();
  });

  // Handle CORS headers and OPTIONS preflight for every /api route
  router.use(corsMiddleware);
  router.options('*', corsMiddleware);
  router.use(express.json({ limit: '16kb' }));

  router.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'melde-experiment-api',
      fixedForkFrequencyHz: FIXED_FORK_FREQUENCY_HZ,
    });
  });

  router.get('/materials', (_req: Request, res: Response) => {
    const materials = Object.values(THREAD_MATERIALS).map((m) => ({
      id: m.id,
      label: m.label,
      mu: m.mu,
      muLabel: m.muLabel,
    }));
    res.status(200).json({
      fixedForkFrequencyHz: FIXED_FORK_FREQUENCY_HZ,
      materials,
    });
  });

  router.post('/compute', (req: Request, res: Response) => {
    const validation = validateExperimentInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const physics = computeMeldePhysics(validation.value);
    res.status(200).json({
      params: validation.value,
      physics,
    });
  });

  router.post('/auto-tune', (req: Request, res: Response) => {
    const validation = validateExperimentInput(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const snapped = findNearestResonanceMassG(validation.value);
    const tunedParams = {
      ...validation.value,
      powerOn: true,
      massG: snapped.massG,
    };
    const physics = computeMeldePhysics(tunedParams);
    res.status(200).json({
      loops: snapped.loops,
      massG: snapped.massG,
      physics,
    });
  });

  router.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({ error: 'Invalid JSON payload.' });
      return;
    }
    res.status(500).json({ error: 'Internal server error.' });
  });

  return router;
}

export function createApiApp(env: NodeJS.ProcessEnv = process.env): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use('/api', createApiRouter(env));
  app.get('/', (_req: Request, res: Response) => {
    res.status(200).json({
      service: 'melde-experiment-api',
      health: '/api/health',
    });
  });
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Route not found.' });
  });
  return app;
}
