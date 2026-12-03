import { Html, Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useUI } from '../store';
import type { Game } from '../sim/game';
import { guideDestination, AGV_UPGRADE_COSTS } from '../sim/warehouse';
import { AGV_CONTROL, AGV_ROUTES, DELIVERY_COLORS, DISPATCH, HOUSES, WORLD_HEIGHT, WORLD_WIDTH } from '../sim/warehouseWorld';
import { concreteTexture, signTexture } from './textures';
import { runtime } from './runtime';

type Part = { x: number; y: number; z: number; w: number; h: number; d: number; color: string };
function Instances({ parts }: { parts: Part[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current; if (!mesh) return;
    const o = new THREE.Object3D(); const color = new THREE.Color();
    parts.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.scale.set(p.w, p.h, p.d); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, color.set(p.color)); });
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [parts]);
  return <instancedMesh ref={ref} args={[undefined, undefined, parts.length]} castShadow receiveShadow><boxGeometry /><meshStandardMaterial roughness={0.85} /></instancedMesh>;
}
function WorldSign({ text, color, x, y = 2.2, z, width = 3 }: { text: string; color: string; x: number; y?: number; z: number; width?: number }) {
  const texture = useMemo(() => signTexture(text, '#263035', color), [text, color]);
  return <Billboard position={[x, y, z]}><mesh><planeGeometry args={[width, width / 4]} /><meshBasicMaterial map={texture} transparent /></mesh></Billboard>;
}
export function WarehouseWorld() {
  const texture = useMemo(() => concreteTexture(), []);
  const parts = useMemo(() => {
    const p: Part[] = [];
    const add = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => p.push({ x, y, z, w, h, d, color });
    // Exterior sidewalks, street surface and an open loading yard.
    add(23, 0, 10, 6.5, 0.03, 19, '#424c52');
    add(16.5, 0, 17, 31, 0.03, 5.4, '#424c52');
    add(25.4, 0.06, 10, 0.6, 0.12, 19, '#bac6c4');
    add(16.5, 0.06, 20.2, 31, 0.12, 0.6, '#bac6c4');
    for (let i = 0; i < 12; i++) add(23, 0.035, 2 + i * 1.4, 0.1, 0.02, 0.7, '#f1dc85');
    for (let i = 0; i < 20; i++) add(2 + i * 1.4, 0.035, 17, 0.7, 0.02, 0.1, '#f1dc85');
    for (const h of HOUSES) {
      const c = DELIVERY_COLORS[h.color];
      add(h.x, 1.2, h.z, h.w, 2.4, h.d, c);
      add(h.x, 2.55, h.z, h.w + 0.4, 0.35, h.d + 0.4, '#e1e7e1');
      add(h.x, 0.25, h.z, h.w + 0.15, 0.5, h.d + 0.15, '#9ca9aa');
      for (const offset of [-1.4, 1.4]) {
        add(h.x + offset, 1.5, h.z - h.d / 2 - 0.025, 0.85, 0.85, 0.04, '#bfe5ec');
        add(h.x + offset, 1.5, h.z - h.d / 2 - 0.06, 0.05, 0.9, 0.04, '#e1e7e1');
      }
      add(h.doorX, 0.02, h.doorZ, 2.1, 0.04, 1.9, c);
    }
    for (const [x, z] of [[24, 2], [24, 14], [3, 20], [19, 20], [31, 20]]) {
      if (x === undefined || z === undefined) continue;
      add(x, 1.55, z, 0.08, 3.1, 0.08, '#34434a');
      add(x, 3.08, z, 0.8, 0.12, 0.2, '#e8d3a0');
    }
    // Shared bounds match the collision grid; no building is merely decorative.
    add(16.5, 0.4, 25, 34, 0.8, 0.18, '#637f70');
    add(33, 0.4, 12.5, 0.18, 0.8, 26, '#637f70');
    add(0, 0.4, 19, 0.18, 0.8, 12, '#637f70');
    add(26, 0.4, 0, 14, 0.8, 0.18, '#637f70');
    add(DISPATCH.x, 0.35, DISPATCH.z, 0.8, 0.7, 3.3, '#829ca3');
    // The magnetic circuits are drawn from the same waypoints as the AGVs.
    for (const route of AGV_ROUTES) for (let i = 0; i < route.length; i++) {
      const a = route[i]; const b = route[(i + 1) % route.length]; if (!a || !b) continue;
      const dx = b.x - a.x; const dz = b.z - a.z;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
      for (let j = 0; j <= steps; j++) add(a.x + dx * j / steps, 0.025, a.z + dz * j / steps, 0.15, 0.025, 0.15, '#62cfa6');
    }
    return p;
  }, []);
  return <group>
    <mesh rotation-x={-Math.PI / 2} position={[(WORLD_WIDTH - 1) / 2, -0.045, (WORLD_HEIGHT - 1) / 2]} receiveShadow><planeGeometry args={[WORLD_WIDTH, WORLD_HEIGHT]} /><meshStandardMaterial color="#748b7a" map={texture} roughness={1} /></mesh>
    <Instances parts={parts} />
    {HOUSES.map(h => <group key={`${h.x},${h.z}`}><WorldSign text={`CASA ${h.color === 'azul' ? 'AZUL' : 'LARANJA'}`} color={DELIVERY_COLORS[h.color]} x={h.doorX} z={h.doorZ} /><pointLight position={[h.doorX, 2, h.doorZ]} intensity={1.2} color={DELIVERY_COLORS[h.color]} distance={5} /></group>)}
    <WorldSign text="PÁTIO · ENTREGAS" color="#f1dc85" x={22} z={11} y={3} width={3.5} />
    <AgvControl />
    {[0, 1].map(i => <AgvView key={i} index={i} />)}
    {Array.from({ length: 18 }, (_, i) => <OrderView key={i} index={i} />)}
    <GuideArrow />
  </group>;
}
function OrderView({ index }: { index: number }) {
  const ref = useRef<THREE.Group>(null); const labels = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  useFrame(() => {
    const g = runtime.game; const o = g?.logistics.delivery.orders[index]; const root = ref.current;
    if (!g || !o || !root) return;
    root.visible = o.status !== 'empty'; root.position.set(o.x, o.y, o.z);
    if (o.status === 'truck') root.rotation.y = g.logistics.truck.heading;
    else if (o.owner >= 0) { const p = g.players[o.owner]; if (p) root.rotation.y = Math.atan2(p.facing.x, p.facing.z); }
    for (const label of labels.current) if (label) { label.color.set(DELIVERY_COLORS[o.color]); label.emissive.set(DELIVERY_COLORS[o.color]); }
  });
  return <group ref={ref} visible={false}>
    <mesh castShadow><boxGeometry args={[0.5, 0.45, 0.48]} /><meshStandardMaterial color="#cba06a" roughness={0.9} /></mesh>
    {[0.247, -0.247].map((z, i) => <mesh key={z} position={[0, 0, z]}><boxGeometry args={[0.42, 0.33, 0.025]} /><meshStandardMaterial ref={m => { labels.current[i] = m; }} color="#3B82F6" emissive="#3B82F6" emissiveIntensity={0.15} /></mesh>)}
    <mesh position={[0, 0.231, 0]}><boxGeometry args={[0.1, 0.018, 0.49]} /><meshStandardMaterial color="#efe4ba" /></mesh>
  </group>;
}
function AgvView({ index }: { index: number }) {
  const ref = useRef<THREE.Group>(null); const beacon = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    const g = runtime.game; const d = g?.logistics.delivery; const a = d?.agvs[index]; const o = ref.current;
    if (!g || !d || !a || !o) return;
    o.visible = d.agvLevel >= (index === 0 ? 1 : 3); o.position.set(a.x, 0, a.z); o.rotation.y = a.heading;
    if (beacon.current) beacon.current.emissiveIntensity = Math.sin(g.time * 7) > 0 ? 1.5 : 0.15;
  });
  return <group ref={ref} visible={false}>
    <mesh castShadow position={[0, 0.22, 0]}><boxGeometry args={[0.8, 0.38, 1.1]} /><meshStandardMaterial color="#e5ebe4" roughness={0.55} metalness={0.15} /></mesh>
    <mesh position={[0, 0.43, 0]}><boxGeometry args={[0.76, 0.08, 0.96]} /><meshStandardMaterial color="#34434a" /></mesh>
    <mesh position={[0, 0.35, 0.56]}><boxGeometry args={[0.6, 0.1, 0.02]} /><meshStandardMaterial color="#62cfa6" emissive="#62cfa6" emissiveIntensity={0.7} /></mesh>
    {[-0.42, 0.42].flatMap(x => [-0.3, 0.3].map(z => <mesh key={`${x},${z}`} position={[x, 0.13, z]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.12, 0.12, 0.08, 10]} /><meshStandardMaterial color="#263035" /></mesh>))}
    <mesh position={[0.3, 0.52, -0.4]}><sphereGeometry args={[0.07, 8, 8]} /><meshStandardMaterial ref={beacon} color="#f1dc85" emissive="#f1dc85" /></mesh>
  </group>;
}
function AgvControl() {
  const text = useRef<HTMLSpanElement>(null);
  const show = useUI(s => s.screen === 'game' && !s.paused && !s.tutorial);
  useFrame(() => {
    const level = runtime.game?.logistics.delivery.agvLevel ?? 0;
    if (text.current) text.current.textContent = !level ? 'AGV · libera em 30% do contrato' : `AGV NÍVEL ${level} · ${level >= 3 ? 'MÁXIMO' : `próximo: ${AGV_UPGRADE_COSTS[level + 1]} coins`}`;
  });
  return <group position={[AGV_CONTROL.x, 0, AGV_CONTROL.z]}>
    <mesh castShadow position={[0, 0.5, 0]}><boxGeometry args={[0.65, 1, 0.5]} /><meshStandardMaterial color="#34434a" /></mesh>
    <mesh position={[0, 1, 0.1]} rotation-x={-0.3}><boxGeometry args={[0.55, 0.35, 0.08]} /><meshStandardMaterial color="#62cfa6" emissive="#62cfa6" emissiveIntensity={0.4} /></mesh>
    {show && <Html position={[0, 1.6, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}><span ref={text} className="whitespace-nowrap rounded bg-background/90 px-2 py-1 text-[10px] font-bold text-success" /></Html>}
  </group>;
}
function GuideArrow() {
  const ref = useRef<THREE.Group>(null); const material = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    const g = runtime.game; const o = ref.current; if (!g || !o) return;
    const index = g.logistics.truck.driver >= 0 ? g.logistics.truck.driver : 0;
    const target = guideDestination(g, index); const p = g.players[index];
    o.visible = Boolean(target && p); if (!target || !p) return;
    const dx = target.x - p.pos.x; const dz = target.z - p.pos.z; const distance = Math.max(0.01, Math.hypot(dx, dz));
    o.position.set(p.pos.x + dx / distance * 2, 0.14, p.pos.z + dz / distance * 2); o.rotation.y = Math.atan2(dx, dz);
    if (material.current) material.current.color.set(DELIVERY_COLORS[target.color]);
  });
  return <group ref={ref} visible={false}><mesh position={[0, 0, 0.3]} rotation-x={Math.PI / 2}><coneGeometry args={[0.38, 0.6, 3]} /><meshBasicMaterial ref={material} color="#3B82F6" /></mesh><mesh position={[0, 0, -0.15]}><boxGeometry args={[0.16, 0.05, 0.65]} /><meshBasicMaterial color="#f1dc85" /></mesh></group>;
}