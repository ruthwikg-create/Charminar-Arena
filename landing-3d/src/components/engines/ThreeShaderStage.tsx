import { useEffect, useRef } from "react";
import * as THREE from "three";
import vertShader from "../../shaders/arenaPulse.vert.glsl?raw";
import fragShader from "../../shaders/arenaPulse.frag.glsl?raw";

/**
 * Raw Three.js WebGL full-quad renderer executing our external GLSL shaders
 * (`arenaPulse.vert.glsl` & `arenaPulse.frag.glsl`) with interactive pointer warp.
 */
export default function ThreeShaderStage({ reducedMotion }: { reducedMotion: boolean }) {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth || 640, host.clientHeight || 340);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const uniforms = {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader: vertShader,
      fragmentShader: fragShader,
      uniforms,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    scene.add(quad);

    const onResize = () => {
      if (!host) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      renderer.setSize(w, h);
      uniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
    };

    const onPointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      uniforms.uPointer.value.set(
        (e.clientX - rect.left) / Math.max(1, rect.width),
        1 - (e.clientY - rect.top) / Math.max(1, rect.height),
      );
    };

    window.addEventListener("resize", onResize);
    renderer.domElement.addEventListener("pointermove", onPointer);

    let rafId = 0;
    const start = performance.now();
    const renderFrame = (now: number) => {
      uniforms.uTime.value = reducedMotion ? 1.2 : (now - start) * 0.001;
      renderer.render(scene, camera);
      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };
    renderFrame(performance.now());

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointermove", onPointer);
      quad.geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [reducedMotion]);

  return (
    <div className="es-engine-stage">
      <div ref={hostRef} className="es-engine-canvas" aria-label="Three.js GLSL pulse shader canvas" />
      <div className="es-engine-meta">
        <span>Three.js + GLSL</span>
        <span>Move cursor to warp radial lobby wave</span>
      </div>
    </div>
  );
}
