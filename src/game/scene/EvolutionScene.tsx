import { Billboard, Html, Sparkles } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { requiredEpi } from '../epi';
import type { LightZone } from '../lighting';
import { manualTime, type Game } from '../sim/game';
import type { DockCycle } from '../sim/evolution';
import type { Tile } from '../sim/types';
import { MODELS, useFitted } from './models';
import { signTexture } from './textures';
import { runtime } from './runtime';
import { useUI } from '../store';

// Shared scene palette; no DOM style colours are introduced here.
const PALETTE = { metal: '#879da4', dark: '#263035', cyan: '#39dacf', red: '#ff463d', white: '#effbff', yellow: '#f5c518', shade: '#05070a' };

function CircularProgress({ fraction, position, color = PALETTE.cyan }: { fraction: () => number; position: [number, number, number]; color?: string }) {
  const parts = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => { const f = fraction(); parts.current.forEach((m, i) => { if (m) m.visible = f > 0 && i / 24 < Math.min(1, f); }); });
  return <Billboard position={position}><group>{Array.from({ length: 24 }, (_, i) => <mesh key={i} ref={m => { parts.current[i] = m; }} position={[Math.sin(i / 24 * Math.PI * 2) * 0.23, Math.cos(i / 24 * Math.PI * 2) * 0.23, 0]} rotation-z={-i / 24 * Math.PI * 2}><planeGeometry args={[0.065, 0.08]} /><meshBasicMaterial color={color} depthTest={false} /></mesh>)}</group></Billboard>;
}
function Luminaire({ zone }: { zone: LightZone }) {
  const lamp = useRef<THREE.MeshStandardMaterial>(null); const light = useRef<THREE.PointLight>(null); const shade = useRef<THREE.MeshBasicMaterial>(null);
  const sparks = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    const g = runtime.game; if (!g) return;
    const current = g.extra.zones[zone.id]; if (!current) return;
    const blackout = g.extra.blackout > 0;
    const value = blackout ? 0.12 : current.state === 'acesa' ? 1 : current.state === 'apagada' ? 0.08 : current.state === 'fraca' ? 0.35 : g.extra.reduced ? 0.6 : 0.55 + Math.sin(clock.elapsedTime * 8) * 0.25;
    if (lamp.current) { lamp.current.emissiveIntensity = value * 2; lamp.current.color.set(blackout ? PALETTE.red : PALETTE.white); lamp.current.emissive.set(blackout ? PALETTE.red : PALETTE.white); }
    if (light.current) { light.current.intensity = blackout ? 0.5 : value * 1.1; light.current.color.set(blackout ? PALETTE.red : PALETTE.white); }
    if (shade.current) shade.current.opacity += ((1 - value) * 0.55 - shade.current.opacity) * Math.min(1, dt * 4);
    if (sparks.current) sparks.current.visible = !g.extra.reduced && current.state === 'piscando';
  });
  return <group position={[zone.x, 0, zone.z]}>
    <mesh position={[0, 2.65, 0]}><boxGeometry args={[0.6, 0.05, 0.16]} /><meshStandardMaterial ref={lamp} color={PALETTE.white} emissive={PALETTE.white} emissiveIntensity={2} /></mesh>
    <pointLight ref={light} position={[0, 2, 0]} intensity={1} distance={3.2} decay={2} />
    <mesh position={[0, 2.1, 0]} rotation-x={-Math.PI / 2} renderOrder={12}><circleGeometry args={[1.25, 24]} /><meshBasicMaterial ref={shade} color={PALETTE.shade} transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 0.5, 0.65]}><boxGeometry args={[0.2, 0.3, 0.07]} /><meshStandardMaterial color={PALETTE.metal} emissive={PALETTE.cyan} emissiveIntensity={0.35} /></mesh>
    <group ref={sparks} position={[0, 2.7, 0]} visible={false}><Sparkles count={5} scale={0.5} speed={1.5} size={3} color={PALETTE.yellow} /></group>
    <CircularProgress position={[0, 1.1, 0.65]} fraction={() => (runtime.game?.extra.zones[zone.id]?.repair ?? 0) / 2} />
  </group>;
}
function StationJuice({ tile }: { tile: Tile }) {
  const steam = useRef<THREE.Group>(null); const warning = useRef<THREE.Group>(null); const glow = useRef<THREE.MeshStandardMaterial>(null);
  const slot = requiredEpi(tile.kind);
  const icon = useMemo(() => signTexture(slot === 'luvas' ? 'LUVAS' : slot === 'mascara' ? 'MÁSCARA' : 'BOTAS', PALETTE.dark, PALETTE.yellow), [slot]);
  useFrame(({ clock }) => {
    const g = runtime.game; if (!g) return;
    if (steam.current) steam.current.visible = tile.state === 'working';
    if (warning.current) warning.current.visible = Boolean(slot && g.players.some(p => Math.hypot(p.pos.x - tile.x, p.pos.z - tile.z) < 1.5 && !(g.extra.workers[p.id]?.equipment[slot])));
    if (glow.current) glow.current.emissiveIntensity = tile.state === 'working' ? g.extra.reduced ? 0.6 : 1.4 + Math.sin(clock.elapsedTime * 4) * 0.3 : 0.1;
  });
  return <group position={[tile.x, 0, tile.z]}>
    <CircularProgress position={[0.4, 1.9, 0]} fraction={() => tile.state === 'working' ? tile.progress / manualTime(tile) : 0} />
    <mesh position={[0, 0.93, 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[0.42, 0.46, 20]} /><meshStandardMaterial ref={glow} color={PALETTE.cyan} emissive={PALETTE.cyan} emissiveIntensity={0.1} /></mesh>
    {slot && <Billboard position={[0, 2.3, 0]}><group ref={warning} visible={false}><mesh><planeGeometry args={[0.65, 0.24]} /><meshBasicMaterial map={icon} transparent depthTest={false} /></mesh></group></Billboard>}
    {(tile.kind === 'weld' || tile.kind === 'press') && <group ref={steam} position={[0, 1.4, 0]} visible={false}><Sparkles count={runtime.game?.extra.reduced ? 4 : 16} scale={[0.6, tile.kind === 'press' ? 0.9 : 0.4, 0.6]} speed={tile.kind === 'press' ? 0.4 : 2} size={tile.kind === 'press' ? 5 : 3} opacity={tile.kind === 'press' ? 0.3 : 1} color={tile.kind === 'press' ? PALETTE.white : PALETTE.yellow} /></group>}
  </group>;
}
function BoxPart({ position, size, color = PALETTE.metal }: { position: [number, number, number]; size: [number, number, number]; color?: string }) {
  return <mesh position={position} castShadow><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.45} metalness={0.4} /></mesh>;
}
function Vehicle({ game, dock, index }: { game: Game; dock: DockCycle; index: number }) {
  const fitted = useFitted(MODELS.truck, { footprint: 2.6 }); const truck = useMemo(() => fitted.object.clone(true), [fitted]);
  const root = useRef<THREE.Group>(null); const scanner = useRef<THREE.Mesh>(null); const confetti = useRef<THREE.Group>(null);
  const tile = game.tiles[dock.tile]; const modal = game.level.logistics?.modal ?? 'rodoviario';
  const sign = useMemo(() => signTexture(`${dock.name.toUpperCase()} · IoT`, PALETTE.dark, PALETTE.cyan), [dock.name]);
  useFrame(() => {
    const g = runtime.game; const d = g?.extra.docks[index]; if (!root.current || !d) return;
    // Yard-only route: reverse in from the outer lane (+x), drive straight out to +x. Never toward the hall.
    const off = d.phase === 'departing' ? Math.max(0, 2 - d.left) * 5 : d.phase === 'arriving' ? Math.max(0, d.left) * 5 : 0;
    root.current.position.x = off;
    root.current.visible = d.active && off < 9;
    if (scanner.current) scanner.current.visible = d.phase === 'boarding';
    if (confetti.current) confetti.current.visible = d.phase === 'departing' && d.left > 1.2 && !g?.extra.reduced;
  });
  if (!tile) return null;
  return <group position={[tile.x + 2, 0, tile.z]}>
    <BoxPart position={[-0.5, 0.25, 0]} size={[2.6, 0.4, 0.7]} color={PALETTE.dark} />
    <mesh ref={scanner} position={[-1.1, 1.2, 0]} visible={false}><boxGeometry args={[0.025, 1.3, 0.8]} /><meshBasicMaterial color={PALETTE.cyan} transparent opacity={game.extra.reduced ? 0.1 : 0.3} depthWrite={false} /></mesh>
    <Billboard position={[-1.3, 2.6, 0]}><mesh><planeGeometry args={[1.25, 0.3]} /><meshBasicMaterial map={sign} /></mesh></Billboard>
    <CircularProgress position={[-1, 2, 0]} color={PALETTE.yellow} fraction={() => { const d = runtime.game?.extra.docks[index]; return d?.phase === 'boarding' ? d.left / d.window : 0; }} />
    <group ref={confetti} visible={false} position={[-0.7, 1.7, 0]}><Sparkles count={25} scale={[2, 1.5, 1]} speed={1.5} size={5} color={PALETTE.cyan} /></group>
    {modal === 'ferroviario' && <>{[-0.5, 0.5].map(z => <BoxPart key={z} position={[3.4, 0.025, z]} size={[7, 0.05, 0.08]} color={PALETTE.dark} />)}{Array.from({ length: 12 }, (_, i) => <BoxPart key={i} position={[0.2 + i * 0.6, 0.01, 0]} size={[0.13, 0.03, 1.4]} color={PALETTE.metal} />)}</>}
    <group ref={root}>
      {modal === 'rodoviario' ? <primitive object={truck} rotation-y={Math.PI / 2} /> : modal === 'ferroviario' ? <>
        <BoxPart position={[0.3, 1, 0]} size={[3.5, 1.5, 1.1]} color={index % 2 ? PALETTE.cyan : PALETTE.yellow} />
        {[-1, 1.4].flatMap(x => [-0.5, 0.5].map(z => <mesh key={`${x},${z}`} position={[x, 0.3, z]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.25, 0.25, 0.12, 12]} /><meshStandardMaterial color={PALETTE.dark} /></mesh>))}
        <BoxPart position={[0.3, 1.85, 0]} size={[3.6, 0.15, 1.2]} color={PALETTE.dark} />
      </> : <>
        <mesh position={[0.7, 1, 0]} rotation-z={Math.PI / 2}><capsuleGeometry args={[0.42, 2.7, 5, 16]} /><meshStandardMaterial color={PALETTE.white} roughness={0.35} /></mesh>
        <BoxPart position={[0.5, 0.9, 0]} size={[1, 0.08, 3.5]} color={PALETTE.metal} />
        <BoxPart position={[-0.8, 1.45, 0]} size={[0.7, 0.8, 0.1]} color={PALETTE.cyan} />
        <BoxPart position={[-0.8, 1, 0]} size={[0.7, 0.08, 1.5]} color={PALETTE.cyan} />
        {[-1.1, 1.1].map(z => <mesh key={z} position={[0.7, 0.65, z]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.15, 0.15, 0.7, 12]} /><meshStandardMaterial color={PALETTE.dark} /></mesh>)}
        <BoxPart position={[1.75, 1.15, 0]} size={[0.2, 0.18, 0.5]} color={PALETTE.dark} />
      </>}
      <mesh position={[1.4, 0.7, 0.48]}><sphereGeometry args={[0.055, 8, 8]} /><meshStandardMaterial color={PALETTE.yellow} emissive={PALETTE.yellow} emissiveIntensity={2} /></mesh>
      <pointLight position={[1.4, 0.65, 0]} intensity={1} color={PALETTE.yellow} distance={2} />
    </group>
  </group>;
}
function FloatingNotice({ index }: { index: number }) {
  const root = useRef<THREE.Group>(null); const text = useRef<HTMLSpanElement>(null);
  useFrame(() => {
    const n = runtime.game?.extra.notices[index];
    if (!root.current) return;
    root.current.visible = Boolean(n);
    if (!n) return;
    root.current.position.set(n.x, 2.2 + (2.5 - n.t) * 0.25 + index * 0.16, n.z);
    if (text.current) { text.current.textContent = n.text; text.current.className = `whitespace-nowrap rounded bg-background/90 px-2 py-1 text-xs font-bold ${n.good ? 'text-success' : 'text-destructive'}`; }
  });
  return <group ref={root} visible={false}><Html center style={{ pointerEvents: 'none' }}><span ref={text} /></Html></group>;
}
void FloatingNotice;
export function EvolutionScene({ game }: { game: Game }) {
  const showLabels = useUI(s => !s.paused && s.screen === 'game');
  return <group>
    {game.extra.zones.map(zone => <Luminaire key={zone.id} zone={zone} />)}
    {(!game.level.mode || game.level.mode === 'production') && game.tiles.filter(t => ['press', 'weld', 'assembly', 'packer', 'labeler'].includes(t.kind)).map(t => <StationJuice key={`${t.x},${t.z}`} tile={t} />)}
    {(!game.level.mode || game.level.mode === 'production') && game.extra.docks.map((d, i) => <Vehicle key={d.tile} game={game} dock={d} index={i} />)}
    {game.tiles.filter(t => t.kind === 'cabinet' || t.kind === 'panel').map(t => <group key={`${t.x},${t.z}`} position={[t.x, 0, t.z]}><BoxPart position={[0, 0.7, 0]} size={[0.7, 1.4, 0.5]} color={t.kind === 'cabinet' ? PALETTE.cyan : PALETTE.metal} />{showLabels && <Html position={[0, 1.6, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}><span className="whitespace-nowrap rounded bg-background/80 px-1 text-xs font-bold text-primary">{t.kind === 'cabinet' ? 'EPIs' : 'Quadro elétrico'}</span></Html>}</group>)}
  </group>;
}