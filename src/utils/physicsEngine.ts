import { Group, Params, Vec2, Triangle } from '@/types/webgl';

export const stepPhysics = (
  groups: Group[], 
  params: Params, 
  dt: number
): void => {
  const damping = params.damping;
  
  // Update physics for active groups
  for (const g of groups) {
    if (!g.isActive) continue;
    
    // Apply gradual acceleration for shattered groups
    if (g.isShattered && g.age < 0.3) { // Only for first 0.3 seconds
      // Ease-in curve: starts slow, accelerates
      const normalizedAge = g.age / 0.3;
      const accelerationMultiplier = 0.3 + 0.7 * (normalizedAge * normalizedAge); // Quadratic ease-in
      g.vel.x *= (1 + (accelerationMultiplier - 1) * dt * 3); // Gradual acceleration
      g.vel.y *= (1 + (accelerationMultiplier - 1) * dt * 3);
      g.angVel *= (1 + (accelerationMultiplier - 1) * dt * 3);
    }
    
    g.vel.y -= params.gravity * dt;
    g.vel.x *= damping;
    g.vel.y *= damping;
    g.angVel *= damping;
    g.pos.x += g.vel.x * dt;
    g.pos.y += g.vel.y * dt;
    g.ang += g.angVel * dt;
    g.age += dt;
    
    // Gradually brighten layers that are not the top layer with smooth easing
    if (g.layerId > 0 && g.brightness < 1.0) {
      // Use ease-in-out cubic for slower start, faster middle, slower end
      const easeInOutCubic = (t: number) => {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      };
      
      // Calculate target brightness based on age with easing
      const maxAge = 1.2; // Faster transition duration
      const normalizedAge = Math.min(g.age / maxAge, 1.0);
      const targetBrightness = 0.5 + (0.7 * easeInOutCubic(normalizedAge)); // From 0.3 to 1.0 (more subtle dark start)
      
      // Smooth interpolation towards target brightness
      const lerpSpeed = 2.5; // Slightly slower interpolation for smoother effect
      g.brightness = g.brightness + (targetBrightness - g.brightness) * lerpSpeed * dt;
    }
  }
};

// Simple cleanup: remove a specific layer after a delay
export const scheduleLayerRemoval = (
  groups: Group[], 
  layerId: number, 
  delayMs: number,
  onRemoveLayer: (layerId: number) => void
): void => {
  setTimeout(() => {
    onRemoveLayer(layerId);
  }, delayMs);
};

export const explodeAt = (
  nx: number, 
  ny: number, 
  groups: Group[], 
  params: Params,
  onAddNewLayer?: (newTriangles: any[], newGroups: Group[]) => void,
  onRemoveLayer?: (layerId: number) => void
): number => {
  // nx,ny in 0..1 screen coords; convert to clip space and scale to match 1.2x shards with fixed aspect ratio
  const scale = 1.2; // Match the scale used in triangle generation
  const aspectRatio = 1.5; // Match the fixed aspect ratio used in triangle generation
  const cx = ((nx - 0.5) * 2) * scale * aspectRatio;
  const cy = ((0.5 - ny) * 2) * scale;
  
  // Find the topmost active layer
  let targetLayer = -1;
  let minLayerId = Infinity;
  
  for (const g of groups) {
    if (!g.isActive || g.isShattered) continue;
    
    // Check if this layer has shards close to their original positions
    const distanceFromOrigin = Math.sqrt(g.pos.x * g.pos.x + g.pos.y * g.pos.y);
    if (distanceFromOrigin < 0.5 && g.layerId < minLayerId) {
      minLayerId = g.layerId;
      targetLayer = g.layerId;
    }
  }
  
  // If no unmoved layers found, target the topmost active layer
  if (targetLayer === -1) {
    for (const g of groups) {
      if (g.isActive && !g.isShattered && g.layerId < minLayerId) {
        minLayerId = g.layerId;
        targetLayer = g.layerId;
      }
    }
  }
  
  // First, reset brightness and age of the next layer that will become visible
  const nextLayer = targetLayer + 1;
  for (const g of groups) {
    if (g.isActive && !g.isShattered && g.layerId === nextLayer) {
      g.brightness = 0.3; // Reset to subtle dark for the newly revealed layer
      g.age = 0; // Reset age to ensure consistent brightness transition timing
    }
  }
  
  // Apply explosion only to the target layer
  for (const g of groups) {
    if (!g.isActive || g.isShattered || g.layerId !== targetLayer) continue;
    
    const dx = g.pos.x - cx;
    const dy = g.pos.y - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const falloff = Math.max(0, 1 - dist / (params.impulseRadius * 2));
    const strength = params.impulse * falloff;
    const nxv = dist > 1e-5 ? dx / dist : (Math.random() - 0.5);
    const nyv = dist > 1e-5 ? dy / dist : (Math.random() - 0.5);
    
    // More gradual explosion with varied movement - reduced initial force
    const randomFactor = 0.7 + 0.6 * Math.random(); // 0.7 to 1.3 - more variation
    const initialForceMultiplier = 0.4; // Start with 40% of the force, acceleration will build it up
    g.vel.x += nxv * strength * randomFactor * initialForceMultiplier;
    g.vel.y += nyv * strength * randomFactor * initialForceMultiplier;
    g.angVel += (Math.random() - 0.5) * 3.0 * strength * initialForceMultiplier; // More rotation for dramatic effect
    
    // Mark as shattered
    g.isShattered = true;
  }
  
  // Schedule removal of this layer after 3 seconds
  if (onRemoveLayer) {
    scheduleLayerRemoval(groups, targetLayer, 3000, onRemoveLayer);
  }
  
  // Always generate a new layer when shattering (for infinite breaking)
  if (onAddNewLayer) {
    // Signal that a new layer should be generated
    onAddNewLayer([], []); // Empty arrays as signal
  }
  
  return targetLayer;
};
