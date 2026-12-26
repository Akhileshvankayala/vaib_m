# Melde's Experiment — 3D Physics Lab

Interactive 3D simulation of Melde's Experiment split into two standalone deployment folders:

- `frontend/` — React + Vite + TypeScript + Three.js app (ready for **Vercel**)
- `backend/` — Express + TypeScript physics API with explicit CORS allowlist (ready for **Render**)

---

## 1. Deploy Backend on Render

1. Push this repository to GitHub/GitLab.
2. In Render, click **New → Blueprint** (uses `render.yaml`) or **New → Web Service**:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
3. Set Environment Variables in Render:
   - `NODE_ENV` = `production`
   - `FRONTEND_URL` = `https://<your-project>.vercel.app` *(exact production URL; trailing slashes are normalized automatically)*
   - `ALLOWED_ORIGINS` = optional comma-separated custom domains (e.g. `https://lab.example.com`)
   - `VERCEL_PROJECT_SLUG` = optional project slug to allow preview deployments like `https://<slug>-*.vercel.app`
   - `ALLOW_VERCEL_PREVIEWS` = `false` *(only set `true` if you intentionally want all `https://*.vercel.app` preview origins)*
4. Deploy and copy your Render URL (e.g. `https://melde-experiment-api.onrender.com`).

### API Endpoints
- `GET /api/health` — health check
- `GET /api/materials` — thread material presets and fixed `60 Hz` fork frequency
- `POST /api/compute` — validated Melde standing-wave computation
- `POST /api/auto-tune` — snaps hanging mass to nearest achievable resonance loop

---

## 2. Deploy Frontend on Vercel

1. In Vercel, import the same repository:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Vite *(auto-configured via `frontend/vercel.json`)*
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
2. Add Environment Variable in Vercel:
   - `VITE_API_BASE_URL` = `https://melde-experiment-api.onrender.com` *(no trailing slash needed)*
3. Deploy. Copy your live Vercel URL and paste it into Render's `FRONTEND_URL` env var (then redeploy/restart Render if changed).

If the backend is temporarily offline or cold-starting on Render's free tier, the 3D simulation keeps running smoothly using local deterministic physics.

---

## 3. Local Development

From the workspace root (runs both API and frontend on port 3000):

```bash
npm install
npm run dev
npm test
npm run build
```

Or run them separately:

```bash
cd backend && npm install && npm run dev   # http://localhost:5000
cd frontend && npm install && npm run dev  # http://localhost:5173 (proxies /api -> :5000)
```
