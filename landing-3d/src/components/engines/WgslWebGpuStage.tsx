import { useEffect, useRef, useState } from "react";
import wgslCode from "../../shaders/crimsonGrid.wgsl?raw";
import { checkWebGpuSupport } from "../../lib/lobbyRuntime";

/**
 * Native WebGPU WGSL renderer executing `crimsonGrid.wgsl` directly on `navigator.gpu`.
 * Switches cleanly to a dedicated 2D fallback canvas if the browser/GPU lacks WebGPU support.
 */
export default function WgslWebGpuStage({ reducedMotion }: { reducedMotion: boolean }) {
  const gpuCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<"checking" | "active" | "fallback">("checking");

  // Try native WebGPU first
  useEffect(() => {
    let cancelled = false;
    let rafId = 0;
    let deviceCleanup: (() => void) | null = null;

    const init = async () => {
      const supported = await checkWebGpuSupport();
      if (cancelled) return;
      if (!supported) {
        setStatus("fallback");
        return;
      }

      const canvas = gpuCanvasRef.current;
      if (!canvas) {
        setStatus("fallback");
        return;
      }

      try {
        const gpu = (navigator as unknown as { gpu: Record<string, (...a: unknown[]) => Promise<Record<string, unknown>>> }).gpu;
        const adapter = await gpu.requestAdapter();
        if (!adapter || cancelled) {
          setStatus("fallback");
          return;
        }
        const requestDevice = adapter.requestDevice as () => Promise<Record<string, unknown>>;
        const device = (await requestDevice()) as unknown as {
          createShaderModule: (d: { code: string }) => unknown;
          createRenderPipeline: (d: unknown) => { getBindGroupLayout: (i: number) => unknown };
          createBuffer: (d: { size: number; usage: number }) => unknown;
          createBindGroup: (d: unknown) => unknown;
          queue: { writeBuffer: (b: unknown, o: number, data: Float32Array) => void; submit: (c: unknown[]) => void };
          createCommandEncoder: () => {
            beginRenderPass: (d: unknown) => {
              setPipeline: (p: unknown) => void;
              setBindGroup: (i: number, g: unknown) => void;
              draw: (n: number) => void;
              end: () => void;
            };
            finish: () => unknown;
          };
          destroy: () => void;
        };

        const context = canvas.getContext("webgpu") as unknown as {
          configure: (d: { device: unknown; format: string; alphaMode: string }) => void;
          getCurrentTexture: () => { createView: () => unknown };
        } | null;
        if (!context) {
          setStatus("fallback");
          return;
        }

        const format = (gpu as unknown as { getPreferredCanvasFormat: () => string }).getPreferredCanvasFormat();
        context.configure({ device, format, alphaMode: "opaque" });

        const module = device.createShaderModule({ code: wgslCode });
        const pipeline = device.createRenderPipeline({
          layout: "auto",
          vertex: { module, entryPoint: "vs_main" },
          fragment: { module, entryPoint: "fs_main", targets: [{ format }] },
          primitive: { topology: "triangle-list" },
        });

        const uniformBuffer = device.createBuffer({
          size: 16,
          usage: 0x40 | 0x08,
        });
        const bindGroup = device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: { buffer: uniformBuffer } }],
        });

        let px = 0.5;
        let py = 0.5;
        const onMove = (e: PointerEvent) => {
          const rect = canvas.getBoundingClientRect();
          px = (e.clientX - rect.left) / Math.max(1, rect.width);
          py = (e.clientY - rect.top) / Math.max(1, rect.height);
        };
        canvas.addEventListener("pointermove", onMove);

        setStatus("active");
        const start = performance.now();
        const frame = (now: number) => {
          if (cancelled) return;
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          canvas.width = Math.max(1, Math.floor((canvas.clientWidth || 640) * dpr));
          canvas.height = Math.max(1, Math.floor((canvas.clientHeight || 360) * dpr));
          device.queue.writeBuffer(
            uniformBuffer,
            0,
            new Float32Array([reducedMotion ? 1.4 : (now - start) * 0.001, canvas.width / canvas.height, px, py]),
          );
          const encoder = device.createCommandEncoder();
          const pass = encoder.beginRenderPass({
            colorAttachments: [
              {
                view: context.getCurrentTexture().createView(),
                clearValue: { r: 0.04, g: 0.04, b: 0.045, a: 1 },
                loadOp: "clear",
                storeOp: "store",
              },
            ],
          });
          pass.setPipeline(pipeline);
          pass.setBindGroup(0, bindGroup);
          pass.draw(3);
          pass.end();
          device.queue.submit([encoder.finish()]);
          if (!reducedMotion) rafId = window.requestAnimationFrame(frame);
        };
        frame(performance.now());
        deviceCleanup = () => {
          canvas.removeEventListener("pointermove", onMove);
          device.destroy();
        };
      } catch {
        setStatus("fallback");
      }
    };

    init();
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      deviceCleanup?.();
    };
  }, [reducedMotion]);

  // Dedicated 2D fallback canvas so `getContext("webgpu")` never blocks fallback rendering
  useEffect(() => {
    if (status !== "fallback") return;
    const canvas = fallbackCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const w = canvas.clientWidth || 960;
      const h = canvas.clientHeight || 360;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = "#0a0a0b";
      ctx.fillRect(0, 0, w, h);

      // Subtle WGSL-equivalent crimson grid
      ctx.strokeStyle = "rgba(220, 31, 58, 0.16)";
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const t = reducedMotion ? 1.5 : (now - start) * 0.001;
      const r1 = 36 + ((t * 48) % Math.max(80, Math.min(w, h) * 0.44));
      const r2 = 36 + (((t + 1.8) * 48) % Math.max(80, Math.min(w, h) * 0.44));

      for (const r of [r1, r2]) {
        const alpha = Math.max(0, 1 - r / (Math.min(w, h) * 0.5));
        ctx.strokeStyle = `rgba(220, 31, 58, ${0.85 * alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = "#f5f5f5";
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(245, 245, 245, 0.72)";
      ctx.font = '11px "IBM Plex Mono", monospace';
      ctx.fillText("WGSL FALLBACK PREVIEW (NO WEBGPU ADAPTER)", 18, 26);

      if (!reducedMotion) rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [status, reducedMotion]);

  return (
    <div className="es-engine-stage">
      {status === "fallback" ? (
        <canvas
          key="wgsl-fallback"
          ref={fallbackCanvasRef}
          className="es-engine-canvas"
          aria-label="WGSL 2D fallback crimson grid preview"
        />
      ) : (
        <canvas
          key="wgsl-gpu"
          ref={gpuCanvasRef}
          className="es-engine-canvas"
          aria-label="WGSL WebGPU crimson grid shader"
        />
      )}
      <div className="es-engine-meta">
        <span>
          WGSL (
          {status === "active"
            ? "WebGPU active"
            : status === "fallback"
              ? "2D fallback — no WebGPU GPU adapter"
              : "checking"}
          )
        </span>
        <span>Shader source: crimsonGrid.wgsl</span>
      </div>
    </div>
  );
}
