"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, Float, Sparkles } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import { Physics, RigidBody } from "@react-three/rapier";
import CameraControlsImpl from "camera-controls";
import * as THREE from "three";
import { getProject, types } from "@theatre/core";
import { useRouter } from "next/navigation";
import { CAMERA_STOPS, MINARET_GAMES, type MinaretGameConfig } from "./camera-rig";
import { useArenaStore, type QualityTier } from "@/store/arena-store";
import { playSfx } from "@/lib/sound";

CameraControlsImpl.install({ THREE });

/** Reactive prefers-reduced-motion hook — responds immediately to mid-session OS changes. */
function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => true,
  );
}

/** Shared cel-shading 3-band toon gradient map generated in memory. */
function useToonGradient() {
  return useMemo(() => {
    const data = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]);
    const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  }, []);
}

function Minaret({
  config,
  toonMap,
  reducedMotion,
  onSelect,
}: {
  config: MinaretGameConfig;
  toonMap: THREE.DataTexture;
  reducedMotion: boolean;
  onSelect: (cfg: MinaretGameConfig) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const beaconRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    if (beaconRef.current && !reducedMotion) {
      beaconRef.current.rotation.y += delta * (hovered ? 2.4 : 0.7);
      beaconRef.current.position.y = 10.6 + Math.sin(state.clock.elapsedTime * 2.1 + config.position[0]) * 0.18;
    }
  });

  return (
    <group
      position={config.position}
      onClick={(e) => {
        e.stopPropagation();
        void playSfx("click");
        onSelect(config);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
        void playSfx("hover");
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
    >
      {/* Plinth */}
      <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.0, 1.4, 2.0]} />
        <meshToonMaterial color="#1d1829" gradientMap={toonMap} />
      </mesh>
      {/* Lower octagonal shaft */}
      <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.72, 0.92, 4.4, 8]} />
        <meshToonMaterial color="#2a2436" gradientMap={toonMap} />
      </mesh>
      {/* First brass balcony cornice */}
      <mesh position={[0, 5.65, 0]}>
        <cylinderGeometry args={[1.08, 0.98, 0.28, 8]} />
        <meshStandardMaterial color="#C59B45" metalness={0.7} roughness={0.32} />
      </mesh>
      {/* Upper shaft */}
      <mesh position={[0, 7.15, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.56, 0.68, 2.8, 8]} />
        <meshToonMaterial color="#352d44" gradientMap={toonMap} />
      </mesh>
      {/* Second cornice + accent glow ring */}
      <mesh position={[0, 8.48, 0]}>
        <cylinderGeometry args={[0.92, 0.84, 0.24, 8]} />
        <meshStandardMaterial
          color={config.color}
          emissive={config.color}
          emissiveIntensity={hovered ? 2.4 : 1.0}
          toneMapped={false}
        />
      </mesh>
      {/* Stylised chhatri lotus dome */}
      <mesh position={[0, 9.2, 0]} castShadow>
        <sphereGeometry args={[0.66, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.68]} />
        <meshToonMaterial color="#E9DFC8" gradientMap={toonMap} />
      </mesh>
      {/* Floating interactive game beacon diamond */}
      <mesh ref={beaconRef} position={[0, 10.6, 0]}>
        <octahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial
          color={config.color}
          emissive={config.color}
          emissiveIntensity={hovered ? 3.2 : 1.7}
          toneMapped={false}
        />
      </mesh>
      {hovered ? (
        <Html position={[0, 11.45, 0]} center distanceFactor={14}>
          <div className="pointer-events-none whitespace-nowrap border border-[#C59B45] bg-[#0D0B14]/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#E9DFC8]">
            {config.label} · Explore
          </div>
        </Html>
      ) : null}
    </group>
  );
}

function StylizedCharminar({
  toonMap,
  reducedMotion,
  onSelectGame,
}: {
  toonMap: THREE.DataTexture;
  reducedMotion: boolean;
  onSelectGame: (cfg: MinaretGameConfig) => void;
}) {
  const archPillars: [number, number][] = [
    [-2.4, 3.8],
    [2.4, 3.8],
    [-2.4, -3.8],
    [2.4, -3.8],
    [-3.8, 2.4],
    [-3.8, -2.4],
    [3.8, 2.4],
    [3.8, -2.4],
  ];

  return (
    <group position={[0, 0, 0]}>
      {/* Slightly elevate monument right-of-center framing on wide desktop screens */}
      {/* Ground Arena Courtyard */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[32, 64]} />
        <meshStandardMaterial color="#0d0b14" roughness={0.85} metalness={0.2} />
      </mesh>
      {/* Brass concentric rings on courtyard floor */}
      {[5.8, 8.8, 12.6].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[r - 0.06, r, 64]} />
          <meshBasicMaterial color="#C59B45" transparent opacity={0.38} />
        </mesh>
      ))}
      {/* Central pedestal under grand arch */}
      <mesh position={[0, 0.35, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[2.1, 2.5, 0.7, 8]} />
        <meshToonMaterial color="#1f192d" gradientMap={toonMap} />
      </mesh>
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[1.65, 1.85, 0.14, 8]} />
        <meshStandardMaterial
          color="#C59B45"
          emissive="#C59B45"
          emissiveIntensity={0.65}
          metalness={0.75}
          roughness={0.28}
        />
      </mesh>

      {/* Four Grand Arch Wall Faces (open central pointed archway silhouette) */}
      {archPillars.map(([x, z], idx) => (
        <mesh key={idx} position={[x, 2.5, z]} castShadow receiveShadow>
          <boxGeometry args={[1.3, 5.0, 1.3]} />
          <meshToonMaterial color="#2f2842" gradientMap={toonMap} />
        </mesh>
      ))}
      {/* Pointed Deccan arch curves across front & back faces */}
      {[3.8, -3.8].map((z, i) => (
        <mesh key={`arch-${i}`} position={[0, 3.25, z]} rotation={[0, 0, 0]}>
          <torusGeometry args={[1.95, 0.24, 10, 28, Math.PI]} />
          <meshToonMaterial color="#3c3354" gradientMap={toonMap} />
        </mesh>
      ))}
      {/* Decorative upper parapet crenellations */}
      {[-2.8, -1.4, 0, 1.4, 2.8].map((x) => (
        <mesh key={`merlon-f-${x}`} position={[x, 6.25, 3.8]}>
          <boxGeometry args={[0.55, 0.42, 0.35]} />
          <meshStandardMaterial color="#C59B45" metalness={0.72} roughness={0.32} />
        </mesh>
      ))}

      {/* Upper roof cornice square slab + recessed open courtyard gallery */}
      <mesh position={[0, 5.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[9.0, 0.9, 1.4]} />
        <meshToonMaterial color="#2d263d" gradientMap={toonMap} />
      </mesh>
      <mesh position={[0, 5.2, 3.8]} castShadow receiveShadow>
        <boxGeometry args={[7.4, 1.3, 1.1]} />
        <meshToonMaterial color="#2d263d" gradientMap={toonMap} />
      </mesh>
      <mesh position={[0, 5.2, -3.8]} castShadow receiveShadow>
        <boxGeometry args={[7.4, 1.3, 1.1]} />
        <meshToonMaterial color="#2d263d" gradientMap={toonMap} />
      </mesh>
      <mesh position={[3.8, 5.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.1, 1.3, 7.4]} />
        <meshToonMaterial color="#2d263d" gradientMap={toonMap} />
      </mesh>
      <mesh position={[-3.8, 5.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.1, 1.3, 7.4]} />
        <meshToonMaterial color="#2d263d" gradientMap={toonMap} />
      </mesh>

      {/* Glowing Lac Red & Teal arch trim accents */}
      <mesh position={[0, 4.55, 3.8]}>
        <boxGeometry args={[4.4, 0.14, 1.2]} />
        <meshStandardMaterial
          color="#D7263D"
          emissive="#D7263D"
          emissiveIntensity={1.6}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 4.55, -3.8]}>
        <boxGeometry args={[4.4, 0.14, 1.2]} />
        <meshStandardMaterial
          color="#12A594"
          emissive="#12A594"
          emissiveIntensity={1.4}
          toneMapped={false}
        />
      </mesh>
      {/* Brass balustrade trim on gallery roof */}
      <mesh position={[0, 6.0, 3.8]}>
        <boxGeometry args={[7.7, 0.16, 1.22]} />
        <meshStandardMaterial color="#C59B45" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0, 6.0, -3.8]}>
        <boxGeometry args={[7.7, 0.16, 1.22]} />
        <meshStandardMaterial color="#C59B45" metalness={0.8} roughness={0.25} />
      </mesh>

      {/* Four Corner Minarets — each represents one game */}
      {MINARET_GAMES.map((cfg) => (
        <Minaret
          key={cfg.slug}
          config={cfg}
          toonMap={toonMap}
          reducedMotion={reducedMotion}
          onSelect={onSelectGame}
        />
      ))}
    </group>
  );
}

/** Drag-rotatable Championship Trophy under the central Charminar arch. */
function ChampionshipTrophy({ reducedMotion }: { reducedMotion: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const dragging = useRef(false);
  const lastX = useRef(0);
  const manualSpin = useRef(0);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    if (!dragging.current && !reducedMotion) {
      manualSpin.current += delta * 0.45;
    }
    groupRef.current.rotation.y = manualSpin.current;
    groupRef.current.position.y = reducedMotion
      ? 2.65
      : 2.65 + Math.sin(state.clock.elapsedTime * 1.6) * 0.16;
  });

  return (
    <group
      ref={groupRef}
      position={[0, 2.65, 0]}
      onPointerDown={(e) => {
        e.stopPropagation();
        dragging.current = true;
        lastX.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!dragging.current) return;
        const dx = e.clientX - lastX.current;
        lastX.current = e.clientX;
        manualSpin.current += dx * 0.015;
      }}
      onPointerUp={() => {
        dragging.current = false;
      }}
      onPointerLeave={() => {
        dragging.current = false;
      }}
    >
      {/* Pedestal collar */}
      <mesh position={[0, -0.95, 0]}>
        <cylinderGeometry args={[0.42, 0.56, 0.3, 6]} />
        <meshStandardMaterial color="#C59B45" metalness={0.9} roughness={0.18} />
      </mesh>
      {/* Stem */}
      <mesh position={[0, -0.42, 0]}>
        <cylinderGeometry args={[0.14, 0.28, 0.85, 6]} />
        <meshStandardMaterial color="#E9DFC8" metalness={0.85} roughness={0.22} />
      </mesh>
      {/* Outer faceted crown cup */}
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.88, 0.34, 1.05, 6]} />
        <meshStandardMaterial
          color="#e5be66"
          emissive="#C59B45"
          emissiveIntensity={0.32}
          metalness={0.68}
          roughness={0.28}
        />
      </mesh>
      {/* Floating inner lac red crystal core */}
      <mesh position={[0, 0.92, 0]} rotation={[0, Math.PI / 4, 0]}>
        <octahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial
          color="#D7263D"
          emissive="#D7263D"
          emissiveIntensity={2.6}
          toneMapped={false}
        />
      </mesh>
      {/* Orbiting brass halo */}
      <mesh rotation={[Math.PI * 0.42, 0.25, 0]}>
        <torusGeometry args={[1.18, 0.04, 12, 48]} />
        <meshStandardMaterial
          color="#C59B45"
          emissive="#C59B45"
          emissiveIntensity={0.85}
          metalness={0.8}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}

/** Original cel-shaded anime fighter silhouette + stylized energy blade (no publisher IP). */
function AnimeFighterFigure({
  position,
  rotationY,
  accent,
  toonMap,
}: {
  position: [number, number, number];
  rotationY: number;
  accent: string;
  toonMap: THREE.DataTexture;
}) {
  const ref = useRef<THREE.Group>(null);
  const dragging = useRef(false);
  const lastX = useRef(0);
  const rotY = useRef(rotationY);

  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = rotY.current;
    ref.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 1.4 + position[0]) * 0.04;
  });

  return (
    <group
      ref={ref}
      position={position}
      onPointerDown={(e) => {
        e.stopPropagation();
        dragging.current = true;
        lastX.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!dragging.current) return;
        rotY.current += (e.clientX - lastX.current) * 0.02;
        lastX.current = e.clientX;
      }}
      onPointerUp={() => {
        dragging.current = false;
      }}
      onPointerLeave={() => {
        dragging.current = false;
      }}
    >
      {/* Boots / Legs */}
      <mesh position={[-0.22, 0.55, 0]} castShadow>
        <boxGeometry args={[0.24, 1.1, 0.28]} />
        <meshToonMaterial color="#191426" gradientMap={toonMap} />
      </mesh>
      <mesh position={[0.22, 0.55, 0]} castShadow>
        <boxGeometry args={[0.24, 1.1, 0.28]} />
        <meshToonMaterial color="#191426" gradientMap={toonMap} />
      </mesh>
      {/* Armored Coat Torso */}
      <mesh position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.52, 1.1, 6]} />
        <meshToonMaterial color="#2a2338" gradientMap={toonMap} />
      </mesh>
      {/* Shoulders & armored mantle */}
      <mesh position={[0, 1.85, 0]} castShadow>
        <boxGeometry args={[1.05, 0.24, 0.44]} />
        <meshToonMaterial color="#2e2640" gradientMap={toonMap} />
      </mesh>
      {/* Accent scarf / collar */}
      <mesh position={[0, 2.0, 0.04]} rotation={[Math.PI * 0.48, 0, 0]}>
        <torusGeometry args={[0.26, 0.075, 8, 16]} />
        <meshToonMaterial color={accent} gradientMap={toonMap} />
      </mesh>
      {/* Head + sleek visor */}
      <mesh position={[0, 2.38, 0]} castShadow>
        <sphereGeometry args={[0.24, 12, 12]} />
        <meshToonMaterial color="#E9DFC8" gradientMap={toonMap} />
      </mesh>
      <mesh position={[0, 2.4, 0.21]}>
        <boxGeometry args={[0.28, 0.065, 0.06]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>
      {/* Stylized anime hair spikes */}
      <mesh position={[0, 2.6, -0.05]} rotation={[-0.45, 0, 0]}>
        <coneGeometry args={[0.26, 0.44, 5]} />
        <meshToonMaterial color="#120f1c" gradientMap={toonMap} />
      </mesh>
      {/* Stylized original plasma blade */}
      <group position={[0.62, 1.48, 0.25]} rotation={[0.4, 0, -0.22]}>
        <mesh position={[0, -0.45, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.55, 6]} />
          <meshStandardMaterial color="#C59B45" metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.55, 0]}>
          <boxGeometry args={[0.07, 1.5, 0.16]} />
          <meshStandardMaterial
            color={accent}
            emissive={accent}
            emissiveIntensity={1.8}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/** Physics-driven glowing brass monolith shards settling onto the courtyard plinth (Rapier). */
function ArenaPhysicsShards() {
  const shards: [number, number, number][] = [
    [-2.4, 4.2, 6.2],
    [2.6, 5.1, 6.4],
    [0.4, 6.0, -6.5],
  ];
  return (
    <Physics gravity={[0, -3.5, 0]}>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, -0.1, 0]} visible={false}>
          <boxGeometry args={[40, 0.2, 40]} />
        </mesh>
      </RigidBody>
      {shards.map((pos, idx) => (
        <RigidBody key={idx} position={pos} restitution={0.45} friction={0.6} angularDamping={0.4}>
          <mesh castShadow>
            <octahedronGeometry args={[0.22, 0]} />
            <meshStandardMaterial
              color={idx === 1 ? "#D7263D" : "#C59B45"}
              emissive={idx === 1 ? "#D7263D" : "#C59B45"}
              emissiveIntensity={1.5}
              toneMapped={false}
            />
          </mesh>
        </RigidBody>
      ))}
    </Physics>
  );
}

let cachedIntroCam: { value: { z: number; y: number } } | null = null;

function getIntroCameraObject(): { value: { z: number; y: number } } {
  if (cachedIntroCam) return cachedIntroCam;
  const project = getProject("CharminarArenaCamera", {
    state: {
      sheetsById: {
        IntroSweep: {
          staticOverrides: {
            byObject: {
              Camera: { z: 22, y: 6.2 },
            },
          },
        },
      },
      definitionVersion: "0.4.0",
      revisionHistory: ["charminar-init"],
    },
  });
  const sheet = project.sheet("IntroSweep");
  const obj = sheet.object(
    "Camera",
    {
      z: types.number(22, { range: [8, 30] }),
      y: types.number(6.2, { range: [2, 18] }),
    },
    { reconfigure: true },
  );
  cachedIntroCam = obj;
  return obj;
}

/** Camera controller blending route stop, scroll offset, mouse parallax, and Theatre.js intro. */
function ArenaCameraRig() {
  const { camera, gl, pointer } = useThree();
  const cameraStop = useArenaStore((s) => s.cameraStop);
  const scrollProgress = useArenaStore((s) => s.scrollProgress);
  const setSceneReady = useArenaStore((s) => s.setSceneReady);
  const controlsRef = useRef<CameraControlsImpl | null>(null);
  const introDone = useRef(false);

  const theatreObj = useMemo(() => getIntroCameraObject(), []);

  useEffect(() => {
    const controls = new CameraControlsImpl(camera, gl.domElement);
    controls.dollyToCursor = false;
    controls.minDistance = 6;
    controls.maxDistance = 36;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.smoothTime = 0.65;
    controlsRef.current = controls;
    setSceneReady(true);

    // Quick Theatre.js intro read (respects reduced motion)
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      introDone.current = true;
    } else {
      const val = theatreObj.value;
      camera.position.set(0, val.y, val.z);
      setTimeout(() => {
        introDone.current = true;
      }, 900);
    }

    return () => {
      controls.dispose();
    };
  }, [camera, gl.domElement, setSceneReady, theatreObj]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const pose = CAMERA_STOPS[cameraStop] ?? CAMERA_STOPS.home;
    const scrollLift = cameraStop === "home" ? scrollProgress * 4.2 : 0;
    const scrollOrbit = cameraStop === "home" ? scrollProgress * 6.0 : 0;
    void controls.setLookAt(
      pose.pos[0] + scrollOrbit,
      pose.pos[1] + scrollLift,
      pose.pos[2] - scrollProgress * 3.0,
      pose.target[0],
      pose.target[1],
      pose.target[2],
      true,
    );
  }, [cameraStop, scrollProgress]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (introDone.current) {
      // Subtle mouse parallax offset on azimuth/polar target
      const pose = CAMERA_STOPS[cameraStop] ?? CAMERA_STOPS.home;
      controls.setTarget(
        pose.target[0] + pointer.x * 0.65,
        pose.target[1] + pointer.y * 0.32,
        pose.target[2],
        false,
      );
    }
    controls.update(delta);
  });

  return null;
}

function ArenaWorld({ quality }: { quality: QualityTier }) {
  const router = useRouter();
  const toonMap = useToonGradient();
  const reducedMotion = usePrefersReducedMotion();
  const setCameraStop = useArenaStore((s) => s.setCameraStop);
  const setActiveMinaretGame = useArenaStore((s) => s.setActiveMinaretGame);

  const handleSelectGame = (cfg: MinaretGameConfig) => {
    setCameraStop(cfg.stopKey);
    setActiveMinaretGame(cfg.slug);
    router.push(`/tournaments?game=${encodeURIComponent(cfg.slug)}`);
  };

  return (
    <>
      <color attach="background" args={["#0d0b14"]} />
      <fog attach="fog" args={["#0d0b14", 34, 90]} />

      <ambientLight intensity={0.72} color="#9e92c8" />
      <hemisphereLight args={["#E9DFC8", "#1f1830", 0.55]} />
      <directionalLight
        position={[12, 18, 14]}
        intensity={2.1}
        color="#E9DFC8"
        castShadow={quality !== "low"}
      />
      <pointLight position={[0, 3.4, 0]} intensity={12.0} color="#C59B45" distance={22} decay={1.6} />
      <pointLight position={[-4.5, 5.2, 4.5]} intensity={8.0} color="#D7263D" distance={20} decay={1.6} />
      <pointLight position={[4.5, 5.2, 4.5]} intensity={8.0} color="#12A594" distance={20} decay={1.6} />

      <ArenaCameraRig />
      <StylizedCharminar
        toonMap={toonMap}
        reducedMotion={reducedMotion}
        onSelectGame={handleSelectGame}
      />

      <Float
        speed={reducedMotion ? 0 : 1.5}
        rotationIntensity={reducedMotion ? 0 : 0.08}
        floatIntensity={reducedMotion ? 0 : 0.18}
      >
        <ChampionshipTrophy reducedMotion={reducedMotion} />
      </Float>

      <AnimeFighterFigure
        position={[-2.9, 0, 5.9]}
        rotationY={0.38}
        accent="#D7263D"
        toonMap={toonMap}
      />
      <AnimeFighterFigure
        position={[2.9, 0, 5.9]}
        rotationY={-0.38}
        accent="#12A594"
        toonMap={toonMap}
      />

      {quality !== "low" ? <ArenaPhysicsShards /> : null}

      <Sparkles
        count={quality === "high" ? 90 : quality === "medium" ? 45 : 20}
        scale={[18, 12, 18]}
        size={quality === "high" ? 2.4 : 1.8}
        speed={reducedMotion ? 0 : 0.35}
        opacity={0.75}
        color="#C59B45"
        position={[0, 5, 0]}
      />

      {quality !== "low" ? (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={1.0} intensity={quality === "high" ? 0.52 : 0.35} />
          <Vignette eskil={false} offset={0.28} darkness={0.62} />
        </EffectComposer>
      ) : null}
    </>
  );
}

export default function CharminarScene({ quality }: { quality: QualityTier }) {
  return (
    <Canvas
      role="img"
      aria-label="Interactive 3D Charminar night esports arena with four clickable game minarets, a championship trophy, and cel-shaded anime fighters."
      shadows={quality !== "low"}
      dpr={quality === "high" ? [1, 1.75] : [1, 1.25]}
      camera={{ position: [-3.4, 6.2, 23.8], fov: 44, near: 0.2, far: 120 }}
      gl={{ antialias: quality !== "low", powerPreference: "high-performance", alpha: false }}
    >
      <ArenaWorld quality={quality} />
    </Canvas>
  );
}
