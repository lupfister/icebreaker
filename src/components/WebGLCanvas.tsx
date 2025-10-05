"use client";

import { useRef, useEffect, useCallback } from 'react';
import { Params, Vec2, Triangle, Group } from '@/types/webgl';
import { useWebGL } from '@/hooks/useWebGL';
import { buildTriangles } from '@/utils/triangleGenerator';
import { stepPhysics, explodeAt } from '@/utils/physicsEngine';
import { LayerManager } from '@/utils/layerManager';

interface WebGLCanvasProps {
  params: Params;
  onParamsChange: (updates: Partial<Params>) => void;
}

export const WebGLCanvas: React.FC<WebGLCanvasProps> = ({ params, onParamsChange }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<Vec2>({ x: 0.5, y: 0.5 }); // normalized screen (0..1)
  const layerManagerRef = useRef<LayerManager | null>(null);
  const globalIdCounterRef = useRef<number>(0);

  const {
    glRef,
    setupGL,
    uploadGeometry,
    bindAttributes,
    resizeCanvas,
    syncBuffersFromTriangles,
    setTriangles,
    setGroups,
    getTriangles,
    getGroups,
  } = useWebGL();

  const rebuildMesh = useCallback(() => {
    const { triangles, groups } = buildTriangles(6, 3, params.layerCount, params);
    
    // Initialize global ID counter to the highest existing ID + 1
    const maxId = groups.length > 0 ? Math.max(...groups.map(g => g.id)) : -1;
    globalIdCounterRef.current = maxId + 1;
    
    setTriangles(triangles);
    setGroups(groups);
    
    const gl = glRef.current;
    if (gl) {
      uploadGeometry(gl);
      bindAttributes(gl);
    }
    
    // Initialize layer manager
    if (layerManagerRef.current) {
      layerManagerRef.current.initializeLayers(params.layerCount);
    }
  }, [params.layerCount, params.layerSpacing, setTriangles, setGroups, uploadGeometry, bindAttributes, glRef]);

  const adjustLayerDepths = useCallback((groups: Group[]) => {
    // Find all active, non-shattered layers and sort by layerId
    const activeLayers = groups
      .filter(g => g.isActive && !g.isShattered)
      .sort((a, b) => a.layerId - b.layerId);
    
    // Only adjust depths for active, non-shattered layers
    return groups.map(group => {
      if (group.isActive && !group.isShattered) {
        // Active layers get proper depth based on their position (topmost = 0)
        const layerIndex = activeLayers.findIndex(l => l.layerId === group.layerId);
        return {
          ...group,
          depth: layerIndex * params.layerSpacing
        };
      } else if (group.isShattered) {
        // Shattered pieces go just behind the topmost active layer to avoid z-fighting
        return {
          ...group,
          depth: -0.1 // Just behind the front layer
        };
      }
      // Inactive groups keep their original depth
      return group;
    });
  }, [params.layerSpacing]);

  const handleRemoveLayer = useCallback((layerId: number) => {
    const currentGroups = getGroups();
    const currentTriangles = getTriangles();
    
    console.log(`Removing layer ${layerId}. Before: ${currentGroups.length} groups, ${currentTriangles.length} triangles`);
    
    // Remove all groups and triangles for this specific layer
    const remainingGroups = currentGroups.filter(g => g.layerId !== layerId);
    const remainingTriangles = currentTriangles.filter(t => 
      remainingGroups.some(g => g.id === t.groupId)
    );
    
    console.log(`After removal: ${remainingGroups.length} groups, ${remainingTriangles.length} triangles`);
    
    if (remainingGroups.length !== currentGroups.length) {
      // Adjust depths after removal - all remaining layers shift up
      const adjustedGroups = adjustLayerDepths(remainingGroups);
      
      setGroups(adjustedGroups);
      setTriangles(remainingTriangles);
      
      // Upload the cleaned geometry to GPU
      const gl = glRef.current;
      if (gl) {
        uploadGeometry(gl);
        bindAttributes(gl);
      }
    }
  }, [getGroups, getTriangles, setGroups, setTriangles, uploadGeometry, bindAttributes, glRef, adjustLayerDepths]);

  const handleAddNewLayer = useCallback((newTriangles: Triangle[], newGroups: Group[]) => {
    // If empty arrays, this is a signal to generate a new layer
    if (newTriangles.length === 0 && newGroups.length === 0) {
      const currentGroups = getGroups();
      const maxLayerId = Math.max(...currentGroups.map(g => g.layerId));
      const newLayerId = maxLayerId + 1;
      
      console.log(`Generating new layer ${newLayerId}. Current groups: ${currentGroups.length}`);
      
      // Generate a single new layer
      const { triangles: generatedTriangles, groups: generatedGroups } = buildTriangles(6, 3, 1, params);
      
      // Create a mapping from old group IDs to new group IDs
      const groupIdMapping = new Map<number, number>();
      
      // Update the layer ID and depth for the new layer
      const updatedNewGroups = generatedGroups.map(group => {
        const newId = globalIdCounterRef.current++;
        groupIdMapping.set(group.id, newId);
        return {
          ...group,
          id: newId, // Use global counter for unique IDs
          layerId: newLayerId,
          depth: currentGroups.length * params.layerSpacing, // New layers go to the bottom of the stack
          brightness: 0.1, // Start very dark
          isActive: true,
          isShattered: false
        };
      });
      
      // Update triangle group IDs to match the new groups
      const updatedNewTriangles = generatedTriangles.map(triangle => ({
        ...triangle,
        groupId: groupIdMapping.get(triangle.groupId) || triangle.groupId
      }));
      
      // Add new triangles and groups
      const currentTriangles = getTriangles();
      const updatedTriangles = [...currentTriangles, ...updatedNewTriangles];
      const updatedGroups = [...currentGroups, ...updatedNewGroups];
      
      // Adjust depths so the topmost layer is at depth 0
      const adjustedGroups = adjustLayerDepths(updatedGroups);
      
      console.log(`After adding: ${adjustedGroups.length} groups, ${updatedTriangles.length} triangles`);
      
      setTriangles(updatedTriangles);
      setGroups(adjustedGroups);
      
      // Upload the new geometry to GPU
      const gl = glRef.current;
      if (gl) {
        uploadGeometry(gl);
        bindAttributes(gl);
      }
    } else {
      // Handle normal case (if we ever need it)
      const currentTriangles = getTriangles();
      const currentGroups = getGroups();
      
      const updatedTriangles = [...currentTriangles, ...newTriangles];
      const updatedGroups = [...currentGroups, ...newGroups];
      
      setTriangles(updatedTriangles);
      setGroups(updatedGroups);
      
      const gl = glRef.current;
      if (gl) {
        uploadGeometry(gl);
        bindAttributes(gl);
      }
    }
  }, [getTriangles, getGroups, setTriangles, setGroups, uploadGeometry, bindAttributes, glRef, params, adjustLayerDepths]);

  const handleClick = useCallback((e: MouseEvent) => {
    const nx = e.pageX / window.innerWidth;
    const ny = e.pageY / window.innerHeight;
    pointerRef.current.x = nx;
    pointerRef.current.y = ny;
    
    const groups = getGroups();
    const targetLayer = explodeAt(nx, ny, groups, params, handleAddNewLayer, handleRemoveLayer);
    onParamsChange({ currentActiveLayer: targetLayer });
  }, [getGroups, onParamsChange, handleAddNewLayer, handleRemoveLayer]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.code === "Space") {
      // rebuild mesh and reset physics
      onParamsChange({ currentActiveLayer: 0 });
      rebuildMesh();
    }
  }, [rebuildMesh, onParamsChange]);

  const handleResize = useCallback(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      resizeCanvas(canvas, params);
    }
  }, [resizeCanvas, params]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Initialize layer manager
    layerManagerRef.current = new LayerManager();

    const gl = setupGL(canvas);
    if (!gl) return;

    // Initial mesh setup
    rebuildMesh();

    // Event listeners
    window.addEventListener("resize", handleResize);
    canvas.addEventListener("click", handleClick);
    document.addEventListener("keydown", handleKeyDown);

    // Initial resize
    handleResize();

    let last = performance.now();
    const render = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const groups = getGroups();
      stepPhysics(groups, params, dt);

      syncBuffersFromTriangles(gl);
      gl.clearColor(3/255, 16/255, 25/255, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      
      // Render all triangles in one draw call for better performance
      const tris = getTriangles().length;
      gl.drawArrays(gl.TRIANGLES, 0, tris * 3);
      
      requestAnimationFrame(render);
    };
    render();

    return () => {
      window.removeEventListener("resize", handleResize);
      canvas.removeEventListener("click", handleClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [setupGL, rebuildMesh, handleResize, handleClick, handleKeyDown, params, syncBuffersFromTriangles, getTriangles, getGroups, setTriangles, setGroups, uploadGeometry, bindAttributes]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute"
      style={{
        width: '100vw',
        height: '100vh',
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        transformOrigin: 'center center'
      }}
      role="img"
      aria-label="Low poly shatter canvas"
      tabIndex={0}
    />
  );
};
