export const fragShaderSource = `
precision highp float;

varying vec2 vUv;
varying vec2 vScreenPos; // screen position for grain
varying float vColorShift;
varying float vRoughness;
varying float vReflectivity;
varying float vMaterialType;
varying float vLayerId;
varying float vBrightness;

uniform float u_layerOpacity; // layer opacity for blending

// Generate bluish gradient colors based on UV position and shard properties
vec3 getShardColor(vec2 uv, float colorShift, float roughness, float reflectivity, float materialType) {
  // Create a gradient from almost white at top to deep teal at bottom
  float topGradient = 1.0 - uv.y; // 1.0 at top, 0.0 at bottom
  
  // Scale noise and patterns based on shard roughness
  float noiseScale = 8.0 + roughness * 20.0;
  float patternScale = 2.0 + roughness * 8.0;
  
  // Add more complex noise patterns for roughness and reflection
  float noise1 = fract(sin(dot(uv * noiseScale, vec2(12.9898, 78.233))) * 43758.5453);
  float noise2 = fract(sin(dot(uv * (noiseScale * 2.0), vec2(23.1407, 2.6651))) * 43758.5453);
  float noise3 = fract(sin(dot(uv * (noiseScale * 0.7), vec2(7.1234, 3.4567))) * 43758.5453);
  
  // Create multiple overlapping patterns for surface variation
  float pattern1 = 0.5 + 0.5 * sin(uv.x * patternScale + uv.y * (patternScale * 0.6));
  float pattern2 = 0.5 + 0.5 * sin(uv.x * (patternScale * 0.5) + uv.y * (patternScale * 1.2));
  float pattern3 = 0.5 + 0.5 * sin(uv.x * (patternScale * 2.0) + uv.y * (patternScale * 0.3));
  
  // Combine patterns with noise for rough, reflective surface
  float surfaceVariation = (pattern1 * 0.4 + pattern2 * 0.3 + pattern3 * 0.3) * (0.2 + roughness * 0.4);
  surfaceVariation += (noise1 * 0.4 + noise2 * 0.3 + noise3 * 0.3) * (0.1 + roughness * 0.3);
  
  // Base colors from provided palette - exact RGB values
  vec3 almostWhite = vec3(0.949, 0.949, 0.949); // #F2F2F2
  vec3 lightGrayBlue = vec3(0.659, 0.780, 0.812); // #A8C7CF
  vec3 lightSkyBlue = vec3(0.392, 0.561, 0.604); // #648F9A
  vec3 mediumDustyBlue = vec3(0.094, 0.333, 0.392); // #185564
  vec3 deepTeal = vec3(0.0, 0.216, 0.275);     // #003746
  
  // Apply color shift for temperature variation between shards
  float tempShift = (colorShift - 0.5) * 0.1; // reduced variation to keep colors closer to original
  almostWhite = mix(almostWhite, almostWhite * 1.05, tempShift);
  lightGrayBlue = mix(lightGrayBlue, lightGrayBlue * 1.05, tempShift);
  lightSkyBlue = mix(lightSkyBlue, lightSkyBlue * 1.05, tempShift);
  mediumDustyBlue = mix(mediumDustyBlue, mediumDustyBlue * 1.05, tempShift);
  deepTeal = mix(deepTeal, deepTeal * 1.05, tempShift);
  
  // Apply material type variation (some shards more metallic, others more matte)
  float metallic = materialType;
  almostWhite = mix(almostWhite, almostWhite * 1.1, metallic * 0.3);
  lightGrayBlue = mix(lightGrayBlue, lightGrayBlue * 1.05, metallic * 0.2);
  lightSkyBlue = mix(lightSkyBlue, lightSkyBlue * 1.08, metallic * 0.25);
  mediumDustyBlue = mix(mediumDustyBlue, mediumDustyBlue * 1.05, metallic * 0.2);
  deepTeal = mix(deepTeal, deepTeal * 1.03, metallic * 0.15);
  
  // Create smooth transitions between colors with bias toward lighter colors
  vec3 color1 = mix(deepTeal, mediumDustyBlue, smoothstep(0.0, 0.3, topGradient));
  vec3 color2 = mix(mediumDustyBlue, lightSkyBlue, smoothstep(0.1, 0.5, topGradient)); // shifted left
  vec3 color3 = mix(lightSkyBlue, lightGrayBlue, smoothstep(0.3, 0.7, topGradient)); // shifted left
  vec3 color4 = mix(lightGrayBlue, almostWhite, smoothstep(0.5, 0.9, topGradient)); // shifted left
  
  // Blend all colors smoothly with increased probability of lighter colors
  vec3 finalColor = mix(color1, color2, smoothstep(0.0, 1.0, topGradient));
  finalColor = mix(finalColor, color3, smoothstep(0.2, 1.0, topGradient)); // shifted left
  finalColor = mix(finalColor, color4, smoothstep(0.4, 1.0, topGradient)); // shifted left
  
  // Apply surface variation for roughness and reflection
  // Add both brightness and color variation
  float brightnessVariation = 0.8 + 0.4 * surfaceVariation;
  
  finalColor *= brightnessVariation;
  finalColor = mix(finalColor, finalColor * vec3(1.1, 1.05, 0.95), surfaceVariation * 0.3);
  
  // Increase overall saturation by boosting color intensity
  float luminance = dot(finalColor, vec3(0.299, 0.587, 0.114));
  finalColor = mix(vec3(luminance), finalColor, 1.4); // Increase saturation by 40%
  
  // Add reflective highlights based on shard reflectivity
  float highlight = smoothstep(0.6, 1.0, surfaceVariation) * (0.1 + reflectivity * 0.2);
  finalColor += vec3(highlight);
  
  // Add some darker areas for more depth variation
  float shadow = smoothstep(0.0, 0.4, 1.0 - surfaceVariation) * (0.1 + (1.0 - reflectivity) * 0.15);
  finalColor *= (1.0 - shadow);
  
  // Apply screen-space grain as overlay effect to preserve brightness
  float grain = fract(sin(dot(vScreenPos * 0.9, vec2(12.9898, 78.233))) * 43758.5453);
  grain = (grain - 0.5) * 0.04; // slightly higher amplitude for more visible grain
  finalColor = mix(finalColor, finalColor + vec3(grain), 0.25 + roughness * 0.5); // slightly stronger blend
  
  return finalColor;
}

void main() {
  vec3 color = getShardColor(vUv, vColorShift, vRoughness, vReflectivity, vMaterialType);
  
  // Apply brightness multiplier for dark-to-light effect on newly revealed layers
  color *= vBrightness;
  
  // Apply layer opacity for blending multiple layers
  gl_FragColor = vec4(color, u_layerOpacity);
}
`;
