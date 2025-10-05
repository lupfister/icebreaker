"use client";

import { useMemo, useRef, useCallback, useState } from "react";
import { Params } from '@/types/webgl';
import { WebGLCanvas } from '@/components/WebGLCanvas';
import { GUIControls } from '@/components/GUIControls';
import { LayerManager } from '@/utils/layerManager';

export default function Page() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const layerManagerRef = useRef<LayerManager | null>(null);
  const [hasShattered, setHasShattered] = useState(false);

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
    // Check if currentActiveLayer is being updated (indicating shattering occurred)
    if (updates.currentActiveLayer !== undefined) {
      // Set hasShattered to true whenever currentActiveLayer is updated (even if same value)
      // This indicates that explodeAt was called and shattering occurred
      setHasShattered(true);
    }
    Object.assign(params, updates);
  }, [params]);

  const handleLayerCountChange = useCallback(() => {
    // This will be handled by the WebGLCanvas component
  }, []);

  const handleLayerSpacingChange = useCallback(() => {
    // This will be handled by the WebGLCanvas component
  }, []);

  const handleResetLayers = useCallback(() => {
    params.currentActiveLayer = 0;
    setHasShattered(false);
    // This will be handled by the WebGLCanvas component
  }, [params]);

  const handleBlendingChange = useCallback((value: boolean) => {
    params.enableBlending = value;
  }, [params]);

  // Initialize layer manager
  if (!layerManagerRef.current) {
    layerManagerRef.current = new LayerManager();
  }

  return (
    <main className="h-full w-full flex items-center justify-center" style={{ backgroundColor: '#031019' }}>
      <div 
        className="w-[1080px] h-[540px] overflow-hidden relative fade-in"
        style={{ aspectRatio: '1080/540' }}
      >
        <WebGLCanvas 
          params={params} 
          onParamsChange={handleParamsChange}
        />
        
        {/* Text overlays for each layer except the first one */}
        {Array.from({ length: params.layerCount }, (_, index) => {
          // Skip layer 0 - it should not have text
          if (index === 0) return null;
          
          const layerIndex = index;
          // Text should appear on the layer that becomes visible after shattering
          // When layer 0 is shattered (currentActiveLayer = 0), layer 1 becomes visible
          // When layer 1 is shattered (currentActiveLayer = 1), layer 2 becomes visible
          // etc.
          // Text should appear on the layer that becomes visible after shattering
          // When layer 0 is shattered (currentActiveLayer = 0), layer 1 becomes visible
          // When layer 1 is shattered (currentActiveLayer = 1), layer 2 becomes visible
          // etc.
          const isVisible = hasShattered && params.currentActiveLayer === layerIndex - 1;
          
          
          return (
            <div
              key={`layer-text-${layerIndex}`}
              className={`absolute inset-0 layer-text pointer-events-none transition-opacity duration-500 ${
                isVisible ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                zIndex: 5 + layerIndex, // Higher z-index for each subsequent layer
                fontFamily: 'Reddit Sans, sans-serif',
                fontSize: '18pt',
                color: 'white',
                padding: '20px',
                lineHeight: '1.4'
              }}
            >
              <div style={{ textAlign: 'center', maxWidth: '90%' }}>
                How much ice could an ice breaker break if an ice breaker could break ice?
              </div>
            </div>
          );
        })}
        
        <GUIControls
          params={params}
          onLayerCountChange={handleLayerCountChange}
          onLayerSpacingChange={handleLayerSpacingChange}
          onResetLayers={handleResetLayers}
          onBlendingChange={handleBlendingChange}
        />
        <div className="noise-overlay" />
      </div>
    </main>
  );
}

