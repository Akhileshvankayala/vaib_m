import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PARAMS,
  GRAVITY,
  computeMeldePhysics,
  computeResonantMassG,
  decomposeWeights,
  findNearestResonanceMassG,
  sampleStringDisplacement,
} from './meldePhysics';

test('default transverse setup achieves clean 3-loop resonance', () => {
  const state = computeMeldePhysics(DEFAULT_PARAMS);
  assert.equal(state.loops, 3);
  assert.equal(state.isResonant, true);
  assert.ok(Math.abs(state.tensionN - 0.065 * GRAVITY) < 1e-6);
  assert.equal(state.nodePositionsCm.length, 4);
  assert.equal(state.antinodePositionsCm.length, 3);
  assert.ok(Math.abs(state.nodePositionsCm[0] - 0) < 1e-6);
  assert.ok(Math.abs(state.nodePositionsCm[3] - 100) < 1e-6);
  assert.ok(Math.abs(state.wavelengthCm - 200 / 3) < 1e-4);
});

test('longitudinal formula yields half string frequency and exact resonant mass', () => {
  const longParams = { ...DEFAULT_PARAMS, mode: 'longitudinal' as const, lengthM: 1.0, frequencyHz: 60 };
  const exactMass2 = computeResonantMassG(2, longParams);
  // p = 2, f = 60, L = 1, mu = 0.0004 => T = (1 * 60 / 2)^2 * 0.0004 = 0.36 N => M = 36.697 g
  assert.ok(Math.abs(exactMass2 - (0.36 / GRAVITY) * 1000) < 1e-3);

  const state = computeMeldePhysics({ ...longParams, massG: exactMass2 });
  assert.equal(state.effectiveStringFreqHz, 30);
  assert.equal(state.loops, 2);
  assert.equal(state.isResonant, true);
  assert.ok(state.detuning < 1e-5);
});

test('off-resonance mass drops resonance quality and marks isResonant false', () => {
  const state = computeMeldePhysics({ ...DEFAULT_PARAMS, massG: 112 });
  assert.equal(state.isResonant, false);
  assert.ok(state.detuning > 0.2);
  assert.ok(state.resonanceQuality < 0.25);
});

test('power OFF yields zero amplitude and isResonant false', () => {
  const state = computeMeldePhysics({ ...DEFAULT_PARAMS, powerOn: false });
  assert.equal(state.amplitudeUnits, 0);
  assert.equal(state.isResonant, false);
  assert.equal(sampleStringDisplacement(0.5, Math.PI / 2, state, false), 0);
});

test('findNearestResonanceMassG snaps to valid harmonic within [10, 200] g', () => {
  const snapped = findNearestResonanceMassG({
    ...DEFAULT_PARAMS,
    mode: 'transverse',
    massG: 100,
    materialId: 'nylon',
  });
  assert.ok(snapped.massG >= 10 && snapped.massG <= 200);
  const check = computeMeldePhysics({
    ...DEFAULT_PARAMS,
    mode: 'transverse',
    materialId: 'nylon',
    massG: snapped.massG,
  });
  assert.equal(check.isResonant, true);
  assert.equal(check.loops, snapped.loops);
});

test('decomposeWeights splits hanging mass into slotted discs', () => {
  const discs = decomposeWeights(85); // 10g base + 75g => 50 + 20 + 5
  assert.deepEqual(
    discs.map((d) => d.massG),
    [50, 20, 5],
  );
  assert.equal(decomposeWeights(10).length, 0);
});

test('nodes remain pinned at zero displacement on resonant wave', () => {
  const state = computeMeldePhysics({ ...DEFAULT_PARAMS, massG: computeResonantMassG(3, DEFAULT_PARAMS) });
  for (let i = 0; i <= 3; i++) {
    assert.ok(Math.abs(sampleStringDisplacement(i / 3, Math.PI / 2, state, true)) < 1e-6);
  }
  assert.ok(Math.abs(sampleStringDisplacement(1 / 6, Math.PI / 2, state, true)) > 0.1);
});
