import { useEffect, useRef } from "react";
import {
  ArcRotateCamera,
  Color3,
  Color4,
  Engine,
  HemisphericLight,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";

/**
 * Lazy-loaded Babylon.js scene illustrating a decentralized online custom-lobby relay ring.
 */
export default function BabylonEngineStage({ reducedMotion }: { reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let engine: Engine;
    try {
      engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false });
    } catch {
      return;
    }

    const scene = new Scene(engine);
    scene.clearColor = new Color4(0.039, 0.039, 0.043, 1);

    const camera = new ArcRotateCamera("cam", Math.PI / 4, Math.PI / 2.8, 5.2, Vector3.Zero(), scene);
    camera.attachControl(canvas, true);
    camera.lowerRadiusLimit = 3.2;
    camera.upperRadiusLimit = 8.5;

    new HemisphericLight("hemi", new Vector3(0, 1, 0), scene).intensity = 0.85;

    const crimsonMat = new StandardMaterial("crimson", scene);
    crimsonMat.diffuseColor = Color3.FromHexString("#dc1f3a");
    crimsonMat.emissiveColor = Color3.FromHexString("#4a0812");

    const wireMat = new StandardMaterial("wire", scene);
    wireMat.diffuseColor = Color3.FromHexString("#f5f5f5");
    wireMat.wireframe = true;

    const torus = MeshBuilder.CreateTorus("ring", { diameter: 2.5, thickness: 0.08, tessellation: 48 }, scene);
    torus.material = crimsonMat;

    const core = MeshBuilder.CreateIcoSphere("core", { radius: 0.72, subdivisions: 1 }, scene);
    core.material = wireMat;

    engine.runRenderLoop(() => {
      if (!reducedMotion) {
        torus.rotation.x += 0.008;
        torus.rotation.y += 0.011;
        core.rotation.y -= 0.009;
      }
      scene.render();
    });

    const onResize = () => engine.resize();
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      scene.dispose();
      engine.dispose();
    };
  }, [reducedMotion]);

  return (
    <div className="es-engine-stage">
      <canvas ref={canvasRef} className="es-engine-canvas" aria-label="Babylon.js custom room relay ring" />
      <div className="es-engine-meta">
        <span>Babylon.js</span>
        <span>Drag to orbit online relay geometry</span>
      </div>
    </div>
  );
}
