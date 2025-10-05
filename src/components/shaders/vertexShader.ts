export const vertShaderSource = `
precision mediump float;

attribute vec2 a_position; // base triangle vertices (clip space)
attribute vec2 a_uv;       // image uv
attribute vec2 a_translate; // per-triangle translation (clip space)
attribute float a_angle;    // per-triangle rotation
attribute float a_colorShift; // per-triangle color shift
attribute float a_roughness;  // per-triangle roughness
attribute float a_reflectivity; // per-triangle reflectivity
attribute float a_materialType; // per-triangle material type
attribute float a_depth;    // per-triangle depth for layering
attribute float a_layerId;  // per-triangle layer ID
attribute float a_brightness; // per-triangle brightness multiplier

uniform float u_ratio; // canvas width/height
uniform vec2 u_resolution; // screen resolution
uniform float u_layerOpacity; // layer opacity for blending

varying vec2 vUv;
varying vec2 vScreenPos; // screen position for grain
varying float vColorShift;
varying float vRoughness;
varying float vReflectivity;
varying float vMaterialType;
varying float vLayerId;
varying float vBrightness;

void main() {
  // Rotate around the triangle-local origin (provided vertices are centered around triangle centroid in JS)
  float c = cos(a_angle);
  float s = sin(a_angle);
  vec2 p = a_position;
  vec2 pr = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  vec2 pos = pr + a_translate;
  // apply aspect ratio on x so triangles remain proportionate
  // Use depth for proper Z-ordering of multiple shard layers
  gl_Position = vec4(vec2(pos.x, pos.y), a_depth, 1.0);
  vUv = a_uv;
  // Calculate screen position for grain (convert from clip space to screen space)
  vScreenPos = (gl_Position.xy * 0.5 + 0.5) * u_resolution;
  vColorShift = a_colorShift;
  vRoughness = a_roughness;
  vReflectivity = a_reflectivity;
  vMaterialType = a_materialType;
  vLayerId = a_layerId;
  vBrightness = a_brightness;
}
`;
