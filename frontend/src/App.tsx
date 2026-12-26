import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlHud } from './components/ControlHud';
import { fetchAutoTune } from './config/api';
import {
  CameraPresetId,
  DEFAULT_PARAMS,
  ExperimentParams,
  computeMeldePhysics,
} from './physics/meldePhysics';
import { MeldeSceneController } from './scene/MeldeScene';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<MeldeSceneController | null>(null);

  const [params, setParams] = useState<ExperimentParams>(DEFAULT_PARAMS);
  const [dockOpen, setDockOpen] = useState(true);
  const [activeCamera, setActiveCamera] = useState<CameraPresetId>('full');
  const [contextLost, setContextLost] = useState(false);

  const paramsRef = useRef(params);
  paramsRef.current = params;
  const tuneRequestIdRef = useRef(0);

  const physics = useMemo(() => computeMeldePhysics(params), [params]);

  // Mount Three.js scene exactly once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const controller = new MeldeSceneController(el, DEFAULT_PARAMS, {
      onWebGLContextLost: () => setContextLost(true),
      onWebGLContextRestored: () => setContextLost(false),
    });
    controllerRef.current = controller;

    // On narrow mobile screens start with collapsed dock for an unobstructed view
    if (window.innerWidth < 640) {
      setDockOpen(false);
    }

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Push parameter updates to Three.js controller without recreating renderer
  useEffect(() => {
    controllerRef.current?.updateParams(params);
  }, [params]);

  // Keyboard shortcut 'H' toggles control dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleUpdateParams = useCallback((patch: Partial<ExperimentParams>) => {
    tuneRequestIdRef.current += 1;
    setParams((prev) => ({
      ...prev,
      ...patch,
      frequencyHz: DEFAULT_PARAMS.frequencyHz,
    }));
  }, []);

  const handleAutoTune = useCallback(() => {
    const reqId = ++tuneRequestIdRef.current;
    const snapshot = paramsRef.current;
    void fetchAutoTune(snapshot).then((snapped) => {
      if (tuneRequestIdRef.current !== reqId) return;
      setParams((prev) => ({
        ...prev,
        powerOn: true,
        massG: snapped.massG,
        frequencyHz: DEFAULT_PARAMS.frequencyHz,
      }));
    });
  }, []);

  const handleCameraPreset = useCallback((id: CameraPresetId) => {
    setActiveCamera(id);
    controllerRef.current?.setCameraPreset(id);
  }, []);

  return (
    <main
      className="relative h-screen w-screen overflow-hidden bg-[#18202a]"
      data-power={params.powerOn ? 'on' : 'off'}
      data-mode={params.mode}
      data-resonant={physics.isResonant ? 'true' : 'false'}
      data-loops={physics.loops}
    >
      {/* Isolated WebGL canvas mount container */}
      <div
        ref={mountRef}
        data-testid="melde-canvas-container"
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />

      {contextLost && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#18202a]/90 text-sm text-slate-200">
          3D graphics context paused. Restoring view…
        </div>
      )}

      <ControlHud
        params={params}
        physics={physics}
        dockOpen={dockOpen}
        activeCamera={activeCamera}
        onToggleDock={() => setDockOpen((prev) => !prev)}
        onUpdateParams={handleUpdateParams}
        onAutoTune={handleAutoTune}
        onCameraPreset={handleCameraPreset}
      />
    </main>
  );
}
