import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

function NetworkMesh({ reducedMotion }: { reducedMotion: boolean }) {
  const groupRef = useRef<THREE.Group | null>(null);

  const nodes = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = 1.65;
      pts.push([Math.cos(a) * r, Math.sin(i * 1.4) * 0.42, Math.sin(a) * r]);
    }
    return pts;
  }, []);

  const lineGeom = useMemo(() => {
    const arr: number[] = [];
    for (const [x, y, z] of nodes) {
      arr.push(0, 0, 0, x, y, z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
    return g;
  }, [nodes]);

  useFrame((_, delta) => {
    if (!reducedMotion && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.34;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh>
        <octahedronGeometry args={[0.42, 0]} />
        <meshBasicMaterial color="#dc1f3a" wireframe />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.62, 1.66, 64]} />
        <meshBasicMaterial color="#dc1f3a" side={THREE.DoubleSide} transparent opacity={0.45} />
      </mesh>
      <lineSegments geometry={lineGeom}>
        <lineBasicMaterial color="#dc1f3a" transparent opacity={0.7} />
      </lineSegments>
      {nodes.map((pos, i) => (
        <mesh key={i} position={pos}>
          <boxGeometry args={[0.17, 0.17, 0.17]} />
          <meshBasicMaterial color={i % 3 === 0 ? "#dc1f3a" : "#f5f5f5"} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * React Three Fiber scene showing 12 online squads connecting from home into one custom room hub.
 */
export default function R3FLobbyScene({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div className="es-engine-stage">
      <div className="es-engine-canvas">
        <Canvas
          camera={{ position: [0, 1.3, 4.3], fov: 44 }}
          dpr={[1, 2]}
          gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" }}
          style={{ width: "100%", height: "100%" }}
        >
          <color attach="background" args={["#0a0a0b"]} />
          <NetworkMesh reducedMotion={reducedMotion} />
        </Canvas>
      </div>
      <div className="es-engine-meta">
        <span>React Three Fiber</span>
        <span>12 home squads linked to one online custom room</span>
      </div>
    </div>
  );
}
