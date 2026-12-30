precision highp float;

uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uPointer;

varying vec2 vUv;

// Procedural hash for subtle film grain
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution.xy) / min(uResolution.x, uResolution.y);
  vec2 ptr = (uPointer - 0.5) * 0.65;
  uv -= ptr * 0.35;

  // Radial online-lobby wave field (matte obsidian + single crimson accent)
  float dist = length(uv);
  float waveA = sin(dist * 18.0 - uTime * 2.1);
  float waveB = cos((uv.x * 12.0 + uv.y * 8.0) - uTime * 1.15);
  float pulse = smoothstep(0.55, 0.98, waveA * 0.6 + waveB * 0.4);

  // Subtle radar coordinate grid
  vec2 g = abs(fract(uv * 8.0 - 0.5) - 0.5) / fwidth(uv * 8.0);
  float grid = 1.0 - min(min(g.x, g.y), 1.0);

  // Edge fade into obsidian ground
  float vignette = 1.0 - smoothstep(0.18, 0.92, dist);
  float ring = smoothstep(0.025, 0.0, abs(dist - (0.18 + mod(uTime * 0.14, 0.62))));

  vec3 bg = vec3(0.039, 0.039, 0.043);
  vec3 crimson = vec3(0.863, 0.122, 0.227);
  vec3 ivory = vec3(0.95, 0.95, 0.96);

  vec3 col = bg;
  col += crimson * grid * 0.09 * vignette;
  col += crimson * pulse * 0.22 * vignette;
  col += crimson * ring * 0.68 * vignette;
  col += ivory * smoothstep(0.014, 0.0, dist) * 0.85;

  // Micro film grain so shading reads printed rather than synthetic
  col += (hash21(gl_FragCoord.xy + uTime) - 0.5) * 0.02;

  gl_FragColor = vec4(col, 1.0);
}
