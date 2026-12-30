import { Suspense, lazy, useState } from "react";

const ThreeShaderStage = lazy(() => import("./engines/ThreeShaderStage"));
const WgslWebGpuStage = lazy(() => import("./engines/WgslWebGpuStage"));
const R3FLobbyScene = lazy(() => import("./engines/R3FLobbyScene"));
const BabylonEngineStage = lazy(() => import("./engines/BabylonEngineStage"));
const SplineSceneSlot = lazy(() => import("./engines/SplineSceneSlot"));

type EngineId = "glsl" | "wgsl" | "r3f" | "babylon" | "spline";

const ENGINE_TABS: Array<{ id: EngineId; label: string; stack: string }> = [
  { id: "glsl", label: "Three.js + GLSL", stack: "WebGL fragment shader" },
  { id: "wgsl", label: "WGSL / WebGPU", stack: "navigator.gpu native shader" },
  { id: "r3f", label: "React Three Fiber", stack: "Online room node mesh" },
  { id: "babylon", label: "Babylon.js", stack: "Interactive relay ring" },
  { id: "spline", label: "Spline", stack: "@splinetool/runtime loader" },
];

/**
 * Lazy-loaded interactive graphics & native-stack lab. Only ONE engine mounts at a time
 * so initial page load stays fast and WebGL/WebGPU contexts never collide.
 */
export function EngineLabSection({ reducedMotion }: { reducedMotion: boolean }) {
  const [engine, setEngine] = useState<EngineId>("glsl");
  const current = ENGINE_TABS.find((t) => t.id === engine) ?? ENGINE_TABS[0];

  return (
    <section id="engines" className="es-section" aria-labelledby="engines-heading">
      <div className="es-sec-head">
        <div>
          <span className="es-kicker">06 · Graphics &amp; Compute Stack</span>
          <h2 id="engines-heading" className="es-sec-title">
            Interactive Engine Lab
          </h2>
        </div>
        <p className="es-sec-sub">
          Switch between live lazy-loaded renderers powered by our real shader, 3D, GSAP, JavaScript, TypeScript, WebAssembly, Rust, and C++ modules.
        </p>
      </div>

      <div className="es-hub-bar">
        <div className="es-tabs" role="tablist" aria-label="Rendering engines">
          {ENGINE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={engine === tab.id}
              className={`es-tab ${engine === tab.id ? "is-active" : ""}`}
              onClick={() => setEngine(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="es-mono-date">{current.stack}</span>
      </div>

      <Suspense
        fallback={
          <div className="es-engine-loading">Loading {current.label} module...</div>
        }
      >
        {engine === "glsl" && <ThreeShaderStage reducedMotion={reducedMotion} />}
        {engine === "wgsl" && <WgslWebGpuStage reducedMotion={reducedMotion} />}
        {engine === "r3f" && <R3FLobbyScene reducedMotion={reducedMotion} />}
        {engine === "babylon" && <BabylonEngineStage reducedMotion={reducedMotion} />}
        {engine === "spline" && <SplineSceneSlot />}
      </Suspense>

      <div className="es-stack-strip">
        <span>HTML5</span>
        <span>CSS3</span>
        <span>JavaScript</span>
        <span>TypeScript</span>
        <span>GLSL</span>
        <span>WGSL</span>
        <span>WebAssembly (live)</span>
        <span>Rust (<code>native/rust-scoring</code>)</span>
        <span>C++ (<code>native/cpp-bracket</code>)</span>
        <span>GSAP</span>
      </div>
    </section>
  );
}
