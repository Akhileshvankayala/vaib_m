import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCorsPolicy, isOriginAllowed, normalizeOrigin } from './cors.ts';
import { validateExperimentInput } from './validation.ts';

test('normalizeOrigin strips trailing slashes and lowercases host', () => {
  assert.equal(normalizeOrigin('https://My-App.Vercel.App/'), 'https://my-app.vercel.app');
  assert.equal(normalizeOrigin('  http://localhost:5173/  '), 'http://localhost:5173');
  assert.equal(normalizeOrigin('ftp://example.com'), null);
  assert.equal(normalizeOrigin('not-a-url'), null);
});

test('buildCorsPolicy allows configured FRONTEND_URL and ALLOWED_ORIGINS', () => {
  const policy = buildCorsPolicy({
    NODE_ENV: 'production',
    FRONTEND_URL: 'https://melde-lab.vercel.app/',
    ALLOWED_ORIGINS: 'https://custom.example.org, https://staging.example.org/',
  });

  assert.equal(isOriginAllowed('https://melde-lab.vercel.app', policy), true);
  assert.equal(isOriginAllowed('https://custom.example.org', policy), true);
  assert.equal(isOriginAllowed('https://staging.example.org', policy), true);
  // Localhost is not implicitly allowed in production unless listed
  assert.equal(isOriginAllowed('http://localhost:3000', policy), false);
  // Disallowed external origins are rejected
  assert.equal(isOriginAllowed('https://evil.example.com', policy), false);
  // Missing Origin (health checks / curl) passes
  assert.equal(isOriginAllowed(undefined, policy), true);
});

test('buildCorsPolicy matches scoped Vercel preview slug when configured', () => {
  const policy = buildCorsPolicy({
    NODE_ENV: 'production',
    VERCEL_PROJECT_SLUG: 'melde-experiment',
    ALLOW_VERCEL_PREVIEWS: 'false',
  });

  assert.equal(isOriginAllowed('https://melde-experiment.vercel.app', policy), true);
  assert.equal(isOriginAllowed('https://melde-experiment-git-fix-cors.vercel.app', policy), true);
  assert.equal(isOriginAllowed('https://other-project.vercel.app', policy), false);
});

test('buildCorsPolicy honors explicit ALLOW_VERCEL_PREVIEWS=true only for https', () => {
  const policy = buildCorsPolicy({
    NODE_ENV: 'production',
    ALLOW_VERCEL_PREVIEWS: 'true',
  });

  assert.equal(isOriginAllowed('https://preview-123.vercel.app', policy), true);
  assert.equal(isOriginAllowed('http://preview-123.vercel.app', policy), false);
  assert.equal(isOriginAllowed('https://vercel.app.evil.com', policy), false);
});

test('validateExperimentInput accepts valid payload and locks frequency to 60 Hz', () => {
  const res = validateExperimentInput({
    powerOn: true,
    mode: 'transverse',
    voltage: 6,
    lengthM: 1.0,
    massG: 65,
    frequencyHz: 120,
    materialId: 'cotton',
  });

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.value.frequencyHz, 60);
    assert.equal(res.value.mode, 'transverse');
  }
});

test('validateExperimentInput rejects out-of-range and invalid inputs', () => {
  assert.equal(
    validateExperimentInput({ mode: 'invalid', materialId: 'cotton', lengthM: 1, massG: 50 }).ok,
    false,
  );
  assert.equal(
    validateExperimentInput({ mode: 'transverse', materialId: 'steel', lengthM: 1, massG: 50 }).ok,
    false,
  );
  assert.equal(
    validateExperimentInput({ mode: 'transverse', materialId: 'cotton', lengthM: 5, massG: 50 }).ok,
    false,
  );
  assert.equal(
    validateExperimentInput({ mode: 'transverse', materialId: 'cotton', lengthM: 1, massG: 999 }).ok,
    false,
  );
});
