import { useMemo, useRef, useCallback } from 'react';
import { ShatterCanvas } from '@/components/canvas/ShatterCanvas';
import { Params } from '@/types/webgl';

const App = () => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const params = useMemo<Params>(() => ({
    gravity: 0.0,
    damping: 0.998,
    impulse: 4.0,
    impulseRadius: 0.8,
    wireframe: false,
    loadMyImage: () => inputRef.current?.click(),
    layerCount: 3,
    layerOpacity: 1.0,
    layerSpacing: 0.1,
    enableBlending: true,
    currentActiveLayer: 0,
  }), []);

  const handleParamsChange = useCallback((updates: Partial<Params>) => {
    Object.assign(params, updates);
  }, [params]);

  return (
    <main className="main-container" style={{ backgroundColor: '#031019' }}>
      <div className="canvas-wrapper fade-in" style={{ aspectRatio: '1080/540' }}>
        <ShatterCanvas params={params} onParamsChange={handleParamsChange} />
        <div className="noise-overlay" />
        <input ref={inputRef} type="file" accept="image/*" className="hidden" />
      </div>
    </main>
  );
};

export default App;


