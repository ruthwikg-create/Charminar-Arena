// Charminar Arena — WebGPU WGSL Crimson Mesh Shader
// Runs natively via navigator.gpu in Chromium/Edge/Safari WebGPU-enabled browsers.

struct Uniforms {
  time : f32,
  aspect : f32,
  pointerX : f32,
  pointerY : f32,
}

@group(0) @binding(0) var<uniform> u : Uniforms;

struct VertexOut {
  @builtin(position) pos : vec4<f32>,
  @location(0) uv : vec2<f32>,
}

@vertex
fn vs_main(@builtin(vertex_index) idx : u32) -> VertexOut {
  var positions = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>(3.0, -1.0),
    vec2<f32>(-1.0, 3.0)
  );
  var out : VertexOut;
  let p = positions[idx];
  out.pos = vec4<f32>(p, 0.0, 1.0);
  out.uv = p * 0.5 + 0.5;
  return out;
}

@fragment
fn fs_main(in : VertexOut) -> @location(0) vec4<f32> {
  var p = in.uv - 0.5;
  p.x = p.x * u.aspect;
  p = p - vec2<f32>(u.pointerX - 0.5, 0.5 - u.pointerY) * 0.14;

  let d = length(p);
  let scan = sin((p.y * 28.0) - u.time * 3.0) * 0.5 + 0.5;
  let wave = sin((d * 20.0) - u.time * 2.4);
  let ring = smoothstep(0.03, 0.0, abs(d - (0.14 + fract(u.time * 0.22) * 0.48)));
  let gridX = smoothstep(0.025, 0.0, abs(fract(p.x * 6.0) - 0.5));
  let gridY = smoothstep(0.025, 0.0, abs(fract(p.y * 6.0) - 0.5));
  let fade = 1.0 - smoothstep(0.15, 0.78, d);

  let bg = vec3<f32>(0.039, 0.039, 0.043);
  let red = vec3<f32>(0.863, 0.122, 0.227);
  let white = vec3<f32>(0.96, 0.96, 0.97);

  var col = bg;
  col = col + red * (max(gridX, gridY) * 0.16 * fade);
  col = col + red * (smoothstep(0.6, 1.0, wave) * 0.20 * fade);
  col = col + red * (ring * 0.72 * fade);
  col = col + white * (smoothstep(0.018, 0.0, d) * 0.9);
  col = col + red * (scan * 0.03 * fade);

  return vec4<f32>(col, 1.0);
}
