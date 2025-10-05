"use client";

import { useEffect, useRef } from 'react';
import GUI from "lil-gui";
import { Params } from '@/types/webgl';

interface GUIControlsProps {
  params: Params;
  onLayerCountChange: () => void;
  onLayerSpacingChange: () => void;
  onResetLayers: () => void;
  onBlendingChange: (value: boolean) => void;
}

export const GUIControls: React.FC<GUIControlsProps> = ({
  params,
  onLayerCountChange,
  onLayerSpacingChange,
  onResetLayers,
  onBlendingChange,
}) => {
  const guiRef = useRef<GUI | null>(null);

  useEffect(() => {
    const gui = new GUI();
    guiRef.current = gui;
    gui.close();

    // Physics controls
    const physicsFolder = gui.addFolder("physics");
    physicsFolder.add(params, "gravity", -2, 2, 0.01);
    physicsFolder.add(params, "damping", 0.9, 0.999, 0.0005);
    physicsFolder.add(params, "impulse", 0.1, 6, 0.01);
    physicsFolder.add(params, "impulseRadius", 0.05, 1.2, 0.01);
    
    // Layer controls
    const layerFolder = gui.addFolder("layers");
    layerFolder.add(params, "layerCount", 1, 5, 1).onChange(onLayerCountChange);
    layerFolder.add(params, "layerOpacity", 0.1, 1.0, 0.01);
    layerFolder.add(params, "layerSpacing", 0.01, 0.5, 0.01).onChange(onLayerSpacingChange);
    layerFolder.add(params, "enableBlending").onChange(onBlendingChange);
    
    // Add current active layer display (read-only)
    layerFolder.add(params, "currentActiveLayer", 0, params.layerCount - 1, 1).listen();
    
    // Add reset layers function
    layerFolder.add({ resetLayers: onResetLayers }, "resetLayers");
    

    return () => {
      gui.destroy();
    };
  }, [
    params,
    onLayerCountChange,
    onLayerSpacingChange,
    onResetLayers,
    onBlendingChange,
  ]);

  return null; // GUI is rendered directly to DOM
};
