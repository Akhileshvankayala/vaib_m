import {
  Camera,
  ChevronDown,
  ChevronUp,
  Power,
  Ruler,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  CircleOff,
} from 'lucide-react';
import {
  CameraPresetId,
  ExperimentMode,
  ExperimentParams,
  MeldePhysicsState,
  THREAD_MATERIALS,
  ThreadMaterialId,
} from '../physics/meldePhysics';

interface ControlHudProps {
  params: ExperimentParams;
  physics: MeldePhysicsState;
  dockOpen: boolean;
  activeCamera: CameraPresetId;
  onToggleDock: () => void;
  onUpdateParams: (patch: Partial<ExperimentParams>) => void;
  onAutoTune: () => void;
  onCameraPreset: (id: CameraPresetId) => void;
}

const CAMERA_BUTTONS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'full', label: 'Full Bench' },
  { id: 'side', label: 'Side Wave' },
  { id: 'fork', label: 'Tuning Fork' },
  { id: 'pulley', label: 'Pulley & Weights' },
];

const VOLTAGE_OPTIONS = [2, 4, 6, 8, 10, 12];

export function ControlHud({
  params,
  physics,
  dockOpen,
  activeCamera,
  onToggleDock,
  onUpdateParams,
  onAutoTune,
  onCameraPreset,
}: ControlHudProps) {
  const formulaText =
    params.mode === 'transverse' ? 'f = (p / 2L) √(T / μ)' : 'f = (p / L) √(T / μ)';

  const adjustMass = (delta: number) => {
    const next = Math.min(200, Math.max(10, Math.round((params.massG + delta) * 10) / 10));
    onUpdateParams({ massG: next });
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row: Minimal Title (left) & Compact Live Lab Readings (right) */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        {/* Top-Left Title */}
        <header className="pointer-events-auto inline-flex flex-col self-start rounded-lg border border-white/15 bg-slate-950/90 px-3.5 py-2 shadow-lg">
          <h1 className="text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap sm:text-lg">
            Melde&apos;s Experiment
          </h1>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-300/95 sm:text-xs">
            <span className="capitalize">{params.mode} mode</span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span className="font-mono-tabular text-amber-300">{formulaText}</span>
          </div>
        </header>

        {/* Top-Right Live Lab Data & Readings Box */}
        <section
          aria-label="Live Lab Data and Readings"
          className="pointer-events-auto w-full max-w-[295px] self-start rounded-lg border border-white/15 bg-slate-950/90 p-2.5 shadow-xl sm:self-end"
        >
          {/* Resonance Status Header (static icon + explicit label) */}
          <div
            data-testid="resonance-status"
            className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold tracking-wide ${
              !params.powerOn
                ? 'border-slate-500/35 bg-slate-800/70 text-slate-300'
                : physics.isResonant
                  ? 'border-emerald-400/45 bg-emerald-950/75 text-emerald-300'
                  : 'border-amber-400/45 bg-amber-950/70 text-amber-200'
            }`}
          >
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              {!params.powerOn ? (
                <CircleOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : physics.isResonant ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              {!params.powerOn
                ? 'POWER OFF'
                : physics.isResonant
                  ? 'RESONANCE ACHIEVED'
                  : 'OFF RESONANCE'}
            </span>
            <span className="font-mono-tabular text-[10px] opacity-85">
              p={physics.exactLoops.toFixed(2)}
            </span>
          </div>

          {/* Numeric Readout Grid */}
          <dl className="mt-2 grid grid-cols-3 gap-x-2 gap-y-1.5 text-[11px]">
            <div>
              <dt className="text-slate-400">Tension T</dt>
              <dd
                data-testid="reading-tension"
                className="font-mono-tabular font-medium text-slate-100"
              >
                {physics.tensionN.toFixed(3)} N
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Loops p</dt>
              <dd
                data-testid="reading-loops"
                className="font-mono-tabular font-medium text-amber-300"
              >
                {physics.loops} {physics.loops === 1 ? 'loop' : 'loops'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Wave λ</dt>
              <dd
                data-testid="reading-wavelength"
                className="font-mono-tabular font-medium text-sky-300"
              >
                {physics.wavelengthCm.toFixed(1)} cm
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Loop L/p</dt>
              <dd className="font-mono-tabular font-medium text-slate-200">
                {physics.loopLengthCm.toFixed(1)} cm
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Speed v</dt>
              <dd className="font-mono-tabular font-medium text-slate-200">
                {physics.waveSpeedMs.toFixed(1)} m/s
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">String f</dt>
              <dd className="font-mono-tabular font-medium text-slate-200">
                {physics.effectiveStringFreqHz.toFixed(0)} Hz
              </dd>
            </div>
          </dl>

          {/* Auto-Tune Button */}
          <button
            type="button"
            onClick={onAutoTune}
            className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-amber-400/45 bg-amber-500/20 px-3 py-1.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/32 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Auto-Tune to Nearest Resonance
          </button>
        </section>
      </div>

      {/* Bottom Collapsible Control Dock */}
      <div className="pointer-events-none flex flex-col items-center">
        {/* Collapse / Expand Handle */}
        <button
          type="button"
          onClick={onToggleDock}
          aria-expanded={dockOpen}
          aria-controls="melde-control-dock"
          className="pointer-events-auto flex cursor-pointer items-center gap-1.5 rounded-t-lg border border-b-0 border-white/15 bg-slate-950/90 px-3.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 whitespace-nowrap"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              Hide Controls
            </>
          ) : (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              Show Controls
            </>
          )}
        </button>

        {dockOpen && (
          <nav
            id="melde-control-dock"
            aria-label="Experiment Controls"
            className="pointer-events-auto w-full max-w-[1220px] rounded-lg border border-white/15 bg-slate-950/90 px-3 py-2 shadow-2xl sm:px-3.5"
          >
            {/* Row 1: Primary Switches, Mode, Voltage, Material, Scale & Camera Presets */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2 lg:flex-nowrap">
              <div className="flex flex-wrap items-center gap-1.5 lg:flex-nowrap">
                {/* Power Toggle */}
                <button
                  type="button"
                  onClick={() => onUpdateParams({ powerOn: !params.powerOn })}
                  aria-pressed={params.powerOn}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    params.powerOn
                      ? 'border-rose-400/55 bg-rose-600/85 text-white hover:bg-rose-500'
                      : 'border-white/18 bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Power className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {params.powerOn ? 'Power ON' : 'Power OFF'}
                </button>

                {/* Mode Segmented Toggle */}
                <div
                  role="group"
                  aria-label="Vibration Mode"
                  className="flex items-center rounded-md border border-white/12 bg-black/35 p-0.5"
                >
                  {(['transverse', 'longitudinal'] as ExperimentMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onUpdateParams({ mode: m })}
                      aria-pressed={params.mode === m}
                      className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium capitalize transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        params.mode === m
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                {/* Voltage Selector */}
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 whitespace-nowrap">
                  <span>Supply</span>
                  <select
                    aria-label="Battery eliminator voltage"
                    value={params.voltage}
                    onChange={(e) => onUpdateParams({ voltage: Number(e.target.value) })}
                    className="cursor-pointer rounded-md border border-white/15 bg-slate-900/90 px-2 py-1 font-mono-tabular text-[11px] text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    {VOLTAGE_OPTIONS.map((v) => (
                      <option key={v} value={v}>
                        {v}V
                      </option>
                    ))}
                  </select>
                </label>

                {/* Thread Material (Linear Density mu) */}
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 whitespace-nowrap">
                  <span>Thread μ</span>
                  <select
                    aria-label="Thread linear mass density preset"
                    value={params.materialId}
                    onChange={(e) =>
                      onUpdateParams({ materialId: e.target.value as ThreadMaterialId })
                    }
                    className="cursor-pointer rounded-md border border-white/15 bg-slate-900/90 px-2 py-1 font-mono-tabular text-[11px] text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    {(Object.keys(THREAD_MATERIALS) as ThreadMaterialId[]).map((id) => (
                      <option key={id} value={id}>
                        {THREAD_MATERIALS[id].label} ({THREAD_MATERIALS[id].muLabel})
                      </option>
                    ))}
                  </select>
                </label>

                {/* 3D Meter Scale Toggle */}
                <button
                  type="button"
                  onClick={() => onUpdateParams({ showScale: !params.showScale })}
                  aria-pressed={params.showScale}
                  className={`flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    params.showScale
                      ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                      : 'border-white/14 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Ruler className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  3D Scale
                </button>
              </div>

              {/* Camera Presets */}
              <div
                role="group"
                aria-label="Camera Views"
                className="flex items-center gap-1 overflow-x-auto"
              >
                <Camera className="mr-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                {CAMERA_BUTTONS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => onCameraPreset(cam.id)}
                    className={`cursor-pointer rounded border px-2 py-1 text-[11px] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      activeCamera === cam.id
                        ? 'border-white/35 bg-white/15 text-white'
                        : 'border-white/10 bg-transparent text-slate-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Row 2: Precision Sliders & Slotted Weight Chips */}
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-4">
              {/* Thread Vibrating Length L */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="slider-length" className="text-slate-300">
                    Vibrating Length (L)
                  </label>
                  <span className="font-mono-tabular font-medium text-amber-300">
                    {params.lengthM.toFixed(2)} m
                  </span>
                </div>
                <input
                  id="slider-length"
                  type="range"
                  min={0.5}
                  max={1.5}
                  step={0.01}
                  value={params.lengthM}
                  onChange={(e) => onUpdateParams({ lengthM: Number(e.target.value) })}
                  className="lab-slider"
                />
              </div>

              {/* Tuning Fork Frequency f */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="slider-frequency" className="text-slate-300">
                    Fork Frequency (f)
                  </label>
                  <span className="font-mono-tabular font-medium text-amber-300">
                    {params.frequencyHz} Hz
                  </span>
                </div>
                <input
                  id="slider-frequency"
                  type="range"
                  min={50}
                  max={120}
                  step={1}
                  value={params.frequencyHz}
                  onChange={(e) => onUpdateParams({ frequencyHz: Number(e.target.value) })}
                  className="lab-slider"
                />
              </div>

              {/* Hanging Mass M + Slotted Weight Quick Buttons */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <label htmlFor="slider-mass" className="text-slate-300 whitespace-nowrap">
                    Hanging Mass (M)
                  </label>
                  <div className="flex items-center gap-1">
                    {[-10, 5, 10, 20, 50].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => adjustMass(d)}
                        aria-label={`${d > 0 ? 'Add' : 'Remove'} ${Math.abs(d)} grams`}
                        className="cursor-pointer rounded border border-white/14 bg-white/8 px-1.5 py-0.5 font-mono-tabular text-[10px] text-slate-200 transition-colors hover:bg-amber-400/25 hover:text-amber-200 whitespace-nowrap"
                      >
                        {d > 0 ? `+${d}g` : `${d}g`}
                      </button>
                    ))}
                    <span className="ml-1 font-mono-tabular font-medium text-amber-300 whitespace-nowrap">
                      {params.massG.toFixed(1).replace(/\.0$/, '')} g
                    </span>
                  </div>
                </div>
                <input
                  id="slider-mass"
                  type="range"
                  min={10}
                  max={200}
                  step={0.5}
                  value={params.massG}
                  onChange={(e) => onUpdateParams({ massG: Number(e.target.value) })}
                  className="lab-slider"
                />
              </div>
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
