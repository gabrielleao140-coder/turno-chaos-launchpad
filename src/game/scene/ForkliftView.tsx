import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type * as THREE from "three";
import { runtime } from "./runtime";

/** Procedural forklift (no CC0 forklift model was reachable). Forward = +Z (forks). */
export function ForkliftView() {
  const root = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.MeshStandardMaterial>(null);
  const light = useRef<THREE.PointLight>(null);
  const forks = useRef<THREE.Group>(null);
  const load = useRef<THREE.Group>(null);
  useFrame((state) => {
    const g = runtime.game;
    const o = root.current;
    if (!g || !o) return;
    const driven = g.level.mode === "warehouse";
    const f = driven ? g.logistics.forklift : g.forklift;
    o.visible = g.level.mode !== "distribution";
    o.position.set(f.x, 0, f.z);
    o.rotation.y = f.heading;
    if (forks.current) forks.current.position.y = driven ? g.logistics.forklift.forkHeight - 0.16 : 0;
    if (load.current) load.current.visible = !driven || g.logistics.forklift.cargo >= 0;
    const on = Math.sin(g.time * 9) > 0;
    if (beacon.current) beacon.current.emissiveIntensity = on ? 3 : 0.3;
    if (light.current) light.current.intensity = on ? 2.5 : 0.2;
  });
  const body = "#f2b705";
  const dark = "#25292d";
  return (
    <group ref={root}>
      {/* chassis */}
      <mesh castShadow position={[0, 0.32, -0.05]}>
        <boxGeometry args={[0.66, 0.36, 0.8]} />
        <meshPhysicalMaterial color={body} roughness={0.5} metalness={0.15} clearcoat={0.8} clearcoatRoughness={0.25} />
      </mesh>
      {/* counterweight */}
      <mesh castShadow position={[0, 0.36, -0.45]}>
        <boxGeometry args={[0.68, 0.46, 0.2]} />
        <meshStandardMaterial color={dark} roughness={0.6} metalness={0.4} />
      </mesh>
      {/* seat */}
      <mesh castShadow position={[0, 0.6, -0.15]}>
        <boxGeometry args={[0.36, 0.14, 0.3]} />
        <meshStandardMaterial color={dark} roughness={0.8} />
      </mesh>
      {/* overhead guard */}
      {([[-0.29, -0.35], [0.29, -0.35], [-0.29, 0.2], [0.29, 0.2]] as const).map(([x, z], i) => (
        <mesh key={i} castShadow position={[x, 0.85, z]}>
          <boxGeometry args={[0.05, 0.75, 0.05]} />
          <meshStandardMaterial color={dark} roughness={0.5} metalness={0.5} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 1.23, -0.07]}>
        <boxGeometry args={[0.66, 0.05, 0.64]} />
        <meshPhysicalMaterial color={body} roughness={0.5} metalness={0.15} clearcoat={0.8} clearcoatRoughness={0.25} />
      </mesh>
      {/* beacon */}
      <mesh position={[0, 1.32, -0.25]}>
        <cylinderGeometry args={[0.07, 0.08, 0.12, 12]} />
        <meshStandardMaterial ref={beacon} color="#ff8a1f" emissive="#ff7a00" emissiveIntensity={2} />
      </mesh>
      <pointLight ref={light} position={[0, 1.45, -0.25]} color="#ff8a1f" distance={3.5} intensity={2} />
      {/* mast */}
      {[-0.22, 0.22].map((x) => (
        <mesh key={x} castShadow position={[x, 0.75, 0.4]}>
          <boxGeometry args={[0.06, 1.4, 0.06]} />
          <meshStandardMaterial color={dark} roughness={0.4} metalness={0.6} />
        </mesh>
      ))}
      {/* forks */}
      <group ref={forks}>
        {[-0.15, 0.15].map((x) => (
          <mesh key={x} castShadow position={[x, 0.16, 0.7]}>
            <boxGeometry args={[0.07, 0.04, 0.6]} />
            <meshStandardMaterial color="#9aa3a9" roughness={0.3} metalness={0.8} />
          </mesh>
        ))}
      </group>
      {/* A carga real da fase logística é desenhada por LogisticsScene. */}
      <group ref={load} visible={false}>
        <mesh castShadow position={[0, 0.22, 0.7]}>
          <boxGeometry args={[0.6, 0.08, 0.55]} />
          <meshStandardMaterial color="#a0754a" roughness={0.9} />
        </mesh>
        <mesh castShadow position={[0, 0.45, 0.7]}>
          <boxGeometry args={[0.5, 0.38, 0.45]} />
          <meshStandardMaterial color="#c98a4b" roughness={0.85} />
        </mesh>
      </group>
      {/* wheels */}
      {([[-0.34, 0.25], [0.34, 0.25], [-0.34, -0.35], [0.34, -0.35]] as const).map(([x, z], i) => (
        <mesh key={i} castShadow position={[x, 0.14, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.14, 0.14, 0.12, 16]} />
          <meshStandardMaterial color="#141618" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}
