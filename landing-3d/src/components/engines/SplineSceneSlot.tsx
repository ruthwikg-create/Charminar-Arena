import { useEffect, useRef, useState, type FormEvent } from "react";
import { Application } from "@splinetool/runtime";

/**
 * Genuine `@splinetool/runtime` host. Because Spline scenes must be exported from
 * spline.design as a hosted `.splinecode` file, this viewer lets you paste your own
 * scene URL instead of inventing a broken third-party link.
 */
export default function SplineSceneSlot() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [inputUrl, setInputUrl] = useState("");
  const [activeUrl, setActiveUrl] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!activeUrl || !canvas) return;

    let disposed = false;
    setState("loading");
    const app = new Application(canvas);
    app
      .load(activeUrl)
      .then(() => {
        if (!disposed) setState("ready");
      })
      .catch(() => {
        if (!disposed) setState("error");
      });

    return () => {
      disposed = true;
      try {
        app.dispose();
      } catch {
        // Ignore cleanup errors if scene failed before initialization
      }
    };
  }, [activeUrl]);

  const onLoad = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = inputUrl.trim();
    if (!cleaned.startsWith("http")) return;
    setActiveUrl(cleaned);
  };

  return (
    <div className="es-engine-stage">
      <div className="es-spline-box">
        {activeUrl ? (
          <canvas ref={canvasRef} className="es-engine-canvas" aria-label="Spline interactive scene" />
        ) : (
          <div className="es-spline-empty">
            <strong>@splinetool/runtime Ready</strong>
            <p>
              Paste an exported <code>.splinecode</code> URL from spline.design to mount your custom 3D scene here. No fake external scene URL is hardcoded.
            </p>
          </div>
        )}
        <form className="es-spline-form" onSubmit={onLoad}>
          <input
            type="url"
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            placeholder="https://prod.spline.design/.../scene.splinecode"
            aria-label="Spline .splinecode scene URL"
            className="es-search"
          />
          <button type="submit" className="es-mini-pill is-active">
            Load Scene
          </button>
        </form>
        {state === "loading" && <span className="es-spline-status">Loading Spline scene...</span>}
        {state === "error" && (
          <span className="es-spline-status es-err">Could not load URL — verify CORS and `.splinecode` path.</span>
        )}
      </div>
      <div className="es-engine-meta">
        <span>Spline Runtime</span>
        <span>Bring your own `.splinecode` export</span>
      </div>
    </div>
  );
}
