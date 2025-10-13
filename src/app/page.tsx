// page: Next.js page wiring parameters and rendering the ShatterCanvas.
// Holds user-adjustable Params and forwards updates to the canvas.
"use client";

import { useMemo, useRef, useCallback } from "react";
import { Params } from '@/types/webgl';
import { ShatterCanvas } from '@/components/canvas/ShatterCanvas';

export default function Page() {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const params = useMemo<Params>(
    () => ({
      gravity: 0.0,
      damping: 0.998,
      impulse: 4.0,
      impulseRadius: 0.8,
      wireframe: false,
      loadMyImage: () => inputRef.current?.click(),
      // Layer control parameters
      layerCount: 3,
      layerOpacity: 1.0,
      layerSpacing: 0.1,
      enableBlending: true,
      currentActiveLayer: 0,
    }),
    []
  );

  const handleParamsChange = useCallback((updates: Partial<Params>) => {
    Object.assign(params, updates);
  }, [params]);

  return (
    <main className="main-container" style={{ backgroundColor: '#031019' }}>
      <div 
        className="canvas-wrapper fade-in"
        style={{ aspectRatio: '1080/540' }}
      >
        <ShatterCanvas 
          params={params} 
          onParamsChange={handleParamsChange}
        />
        <div className="noise-overlay" />
      </div>
    </main>
  );
}

