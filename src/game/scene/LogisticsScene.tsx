import { Billboard, Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useUI } from "../store";
import { MODAL_COLORS, MODAL_LABEL, type LogisticsCargo, type PalletJack } from "../sim/logistics";
import type { Game } from "../sim/game";
import type { TransportModal } from "../sim/types";
import { concreteTexture, grainTexture, signTexture } from "./textures";
import { MODELS, useFitted } from "./models";
import { WarehouseWorld } from "./WarehouseWorld";
import { runtime } from "./runtime";

const STEEL = "#34434a";
const ORANGE = "#e8871a";
const WOOD = "#9a6840";
const BOX = "#c98a4b";
const FLOOR = "#4d5b60";

function BoxPart({ position, size, color = STEEL, roughness = 0.65 }: { position: [number, number, number]; size: [number, number, number]; color?: string; roughness?: number }) {
  return <mesh position={position} castShadow receiveShadow><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={roughness} metalness={color === STEEL ? 0.45 : 0.05} /></mesh>;
}

function AreaSign({ text, color, position, width = 3 }: { text: string; color: string; position: [number, number, number]; width?: number }) {
  const texture = useMemo(() => signTexture(text, "#263035", color), [text, color]);
  return <Billboard position={position}><mesh><planeGeometry args={[width, width * 0.25]} /><meshBasicMaterial map={texture} transparent /></mesh></Billboard>;
}

function Rack({ x, z }: { x: number; z: number }) {
  return <group position={[x, 0, z]}>
    {[-0.45, 0.45].flatMap(px => [-0.44, 0.44].map(pz => <BoxPart key={`${px},${pz}`} position={[px, 1.05, pz]} size={[0.07, 2.1, 0.07]} color={STEEL} />))}
    {[0.22, 1.08, 1.92].map(y => <BoxPart key={y} position={[0, y, 0]} size={[1, 0.09, 1]} color={ORANGE} />)}
    <BoxPart position={[0, 0.09, 0]} size={[0.92, 0.12, 0.92]} color="#6c4b32" />
  </group>;
}

function WarehouseShell({ game }: { game: Game }) {
  const floor = useMemo(() => concreteTexture(), []);
  const grain = useMemo(() => grainTexture([8, 6]), []);
  const racks = game.tiles.filter(t => t.kind === "counter" && t.z < 10);
  return <group>
    <mesh rotation-x={-Math.PI / 2} position={[9.5, -0.02, 6.5]} receiveShadow><planeGeometry args={[20, 14]} /><meshStandardMaterial map={floor} color="#9aa7a8" roughnessMap={grain} roughness={0.95} /></mesh>
    <WarehouseWorld />
    <BoxPart position={[9.5, 0.7, 0]} size={[20, 1.4, 0.25]} />
    <BoxPart position={[9.5, 0.7, 13]} size={[20, 1.4, 0.25]} />
    <BoxPart position={[0, 0.7, 6.5]} size={[0.25, 1.4, 13]} />
    <BoxPart position={[19, 0.7, 3.2]} size={[0.25, 1.4, 6.4]} />

    {racks.map(s => <Rack key={`${s.x},${s.z}`} x={s.x} z={s.z} />)}
    <mesh rotation-x={-Math.PI / 2} position={[2.6, 0.015, 6]}><planeGeometry args={[3.2, 8]} /><meshStandardMaterial color="#3d8bfd" transparent opacity={0.2} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[17.7, 0.015, 10]}><planeGeometry args={[2.5, 2.4]} /><meshStandardMaterial color="#f2c230" transparent opacity={0.28} /></mesh>
    <AreaSign text="RECEBIMENTO · PRODUÇÃO FASE 1" color="#75a7ff" position={[2.5, 2.6, 2]} width={4.2} />
    <AreaSign text="ESTOQUE" color="#f2c230" position={[8, 2.8, 5.4]} />
    <AreaSign text="EXPEDIÇÃO" color="#f2c230" position={[17.5, 2.6, 9.2]} />
    {Array.from({ length: 9 }, (_, i) => <BoxPart key={i} position={[20.2 + i * 1.2, 0.015, 10]} size={[0.65, 0.03, 0.09]} color="#f2c230" />)}
  </group>;
}

function ModalVehicle({ modal, x, z }: { modal: TransportModal; x: number; z: number }) {
  if (modal === "rodoviario") return <group position={[x + 1.3, 0, z]}><BoxPart position={[0, 0.65, 0]} size={[1.7, 1, 1]} color="#e8e3d7" /><BoxPart position={[0, 0.45, 0.85]} size={[1.1, 0.75, 0.8]} color={MODAL_COLORS[modal]} /></group>;
  if (modal === "ferroviario") return <group position={[x + 1.2, 0, z]}><BoxPart position={[0, 0.7, 0]} size={[1.3, 1.1, 2.5]} color={MODAL_COLORS[modal]} />{[-0.65, 0.65].map(px => <BoxPart key={px} position={[px, 0.03, 0]} size={[0.08, 0.06, 4]} color="#20272b" />)}</group>;
  if (modal === "aeroviario") return <group position={[x + 1.1, 0.8, z]}><mesh rotation-x={Math.PI / 2}><capsuleGeometry args={[0.35, 1.8, 4, 12]} /><meshStandardMaterial color="#e8f0ef" roughness={0.35} /></mesh><BoxPart position={[0, 0, 0]} size={[2.8, 0.08, 0.65]} color={MODAL_COLORS[modal]} /></group>;
  return <group position={[x, 0.15, z + 1]}><mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.55, 0.8, 2.6, 4]} /><meshStandardMaterial color={MODAL_COLORS[modal]} roughness={0.55} /></mesh><BoxPart position={[0, 0.75, 0]} size={[1, 0.65, 1]} color="#e8e3d7" /></group>;
}

function DistributionShell({ game }: { game: Game }) {
  const floor = useMemo(() => concreteTexture(), []);
  return <group>
    <mesh rotation-x={-Math.PI / 2} position={[11.5, -0.02, 7.5]} receiveShadow><planeGeometry args={[24, 16]} /><meshStandardMaterial map={floor} color="#93a0a4" roughness={0.95} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[12, -0.04, 8]}><planeGeometry args={[70, 60]} /><meshStandardMaterial color="#30383b" roughness={1} /></mesh>
    <BoxPart position={[11.5, 0.65, 0]} size={[24, 1.3, 0.25]} />
    <BoxPart position={[11.5, 0.18, 15]} size={[24, 0.36, 0.25]} />
    <BoxPart position={[0, 0.65, 7.5]} size={[0.25, 1.3, 15]} />
    <mesh rotation-x={-Math.PI / 2} position={[2.8, 0.015, 6]}><planeGeometry args={[3.6, 9]} /><meshStandardMaterial color="#879da4" /></mesh>
    {Array.from({ length: 10 }, (_, i) => <BoxPart key={i} position={[2.8, 0.12, 2.2 + i * 0.82]} size={[2.4, 0.12, 0.08]} color="#263035" />)}
    <AreaSign text="CHEGADA · ETIQUETAS" color="#effbff" position={[3, 2.5, 1.8]} width={3.5} />
    {game.logistics.zones.map(zone => <group key={zone.modal}>
      <mesh rotation-x={-Math.PI / 2} position={[zone.x, 0.02, zone.z]}><planeGeometry args={[3.6, 3.1]} /><meshStandardMaterial color={MODAL_COLORS[zone.modal]} transparent opacity={0.38} /></mesh>
      <AreaSign text={`${zone.modal === 'rodoviario' ? '🚚' : zone.modal === 'ferroviario' ? '🚆' : zone.modal === 'aeroviario' ? '✈' : '⚓'} ${MODAL_LABEL[zone.modal].toUpperCase()}`} color={MODAL_COLORS[zone.modal]} position={[zone.x, 2.7, zone.z]} width={3.2} />
      {zone.modal !== "rodoviario" && <ModalVehicle modal={zone.modal} x={zone.x} z={zone.z} />}
    </group>)}
  </group>;
}

function CargoView({ cargo, index }: { cargo: LogisticsCargo; index: number }) {
  const root = useRef<THREE.Group>(null); const tag = useRef<THREE.Group>(null); const text = useRef<HTMLSpanElement>(null);
  const color = MODAL_COLORS[cargo.modal];
  const show = useUI(s => s.screen === "game" && !s.paused && !s.tutorial);
  useFrame(() => {
    const g = runtime.game; const c = g?.logistics.cargo[index]; const o = root.current;
    if (!g || !c || !o) return;
    o.visible = c.status !== "expedido" || g.logistics.stage === "armazenagem";
    o.position.set(c.x, c.y, c.z);
    if (tag.current) tag.current.visible = g.players.some(p => Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 5) && c.status !== "distribuido";
    if (text.current) { text.current.style.display = g.players.some(p => Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 4) && c.status !== "distribuido" && !c.holder ? "" : "none"; text.current.textContent = `${c.size === "palete" ? "PALETE" : "CAIXA"} · ${MODAL_LABEL[c.modal]}${c.storedOnce && c.status !== "distribuido" ? " · EXPEDIR" : ""}`; }
  });
  return <group ref={root}>
    {cargo.size === "palete" && <><BoxPart position={[0, -0.11, 0]} size={[0.9, 0.14, 0.8]} color={WOOD} />{[-0.3, 0, 0.3].map(x => <BoxPart key={x} position={[x, -0.2, 0]} size={[0.14, 0.12, 0.75]} color="#6c4b32" />)}</>}
    <BoxPart position={[0, cargo.size === "palete" ? 0.25 : 0, 0]} size={cargo.size === "palete" ? [0.76, 0.62, 0.66] : [0.55, 0.5, 0.55]} color={BOX} />
    <BoxPart position={[0, cargo.size === "palete" ? 0.25 : 0, 0.34]} size={[0.38, 0.22, 0.015]} color={color} />
    <group ref={tag}>{show && <Html position={[0, 1.15, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}><span ref={text} className="whitespace-nowrap rounded border bg-background/85 px-1.5 py-0.5 text-[10px] font-bold" style={{ borderColor: color, color }} /></Html>}</group>
  </group>;
}

function JackView({ jack, index }: { jack: PalletJack; index: number }) {
  const root = useRef<THREE.Group>(null);
  useFrame(() => { const j = runtime.game?.logistics.jacks[index]; if (root.current && j) { root.current.position.set(j.x, 0, j.z); root.current.rotation.y = j.heading; } });
  return <group ref={root}>
    {[-0.25, 0.25].map(x => <BoxPart key={x} position={[x, 0.12, 0.45]} size={[0.13, 0.09, 1.25]} color={ORANGE} />)}
    <BoxPart position={[0, 0.28, -0.15]} size={[0.65, 0.35, 0.35]} color={ORANGE} />
    <BoxPart position={[0, 0.85, -0.35]} size={[0.07, 1.25, 0.07]} color={STEEL} />
    <BoxPart position={[0, 1.43, -0.35]} size={[0.55, 0.08, 0.08]} color="#20272b" />
    {[-0.3, 0.3].map(x => <mesh key={x} position={[x, 0.18, -0.25]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.13, 0.13, 0.09, 10]} /><meshStandardMaterial color="#171b1d" /></mesh>)}
  </group>;
}

function DeliveryTruck({ game }: { game: Game }) {
  const fitted = useFitted(MODELS.truck, { footprint: 2.8 }); const object = useMemo(() => fitted.object.clone(true), [fitted]);
  const root = useRef<THREE.Group>(null);
  useFrame(() => {
    const t = runtime.game?.logistics.truck; if (!root.current || !t) return;
    root.current.position.set(t.x, 0, t.z); root.current.rotation.y = t.heading;
  });
  const delivery = true;
  return <group ref={root} position={[23, 0, 11]}><primitive object={object} />{delivery && <pointLight position={[0, 0.8, 1.8]} color="#fff2bf" intensity={2} distance={8} />}</group>;
}

function DeliveryRoute({ game }: { game: Game }) {
  const root = useRef<THREE.Group>(null);
  useFrame(() => { const stage = runtime.game?.logistics.stage; if (root.current) root.current.visible = stage === "entrega" || stage === "concluida"; });
  return <group ref={root} visible={false}>
    <mesh rotation-x={-Math.PI / 2} position={[8, 0.01, 38]} receiveShadow><planeGeometry args={[6, 42]} /><meshStandardMaterial color="#3b4245" roughness={1} /></mesh>
    {Array.from({ length: 18 }, (_, i) => <BoxPart key={i} position={[8, 0.035, 20 + i * 2.1]} size={[0.13, 0.025, 1.1]} color="#f2c230" />)}
    {[5.25, 10.75].map(x => <BoxPart key={x} position={[x, 0.06, 38]} size={[0.16, 0.12, 42]} color="#e8e3d7" />)}
    <BoxPart position={[0, 2.5, 34]} size={[8, 5, 16]} color="#4a5a61" />
    <BoxPart position={[17, 3, 43]} size={[8, 6, 20]} color="#536168" />
    <mesh rotation-x={-Math.PI / 2} position={[8, 0.04, 56]}><planeGeometry args={[5.2, 3]} /><meshStandardMaterial color="#3ecf8e" emissive="#3ecf8e" emissiveIntensity={0.4} /></mesh>
    <AreaSign text="DESTINO · ENTREGA" color="#3ecf8e" position={[8, 3.5, 56]} width={4} />
    <AreaSign text="↑ SIGA A ROTA" color="#f2c230" position={[8, 2.6, 27]} width={3} />
  </group>;
}

void DeliveryRoute;
export function LogisticsScene({ game }: { game: Game }) {
  const cargoKeys = useUI(s => s.itemKeys);
  return <group>
    <ambientLight intensity={0.35} />
    {game.level.mode === "warehouse" ? <WarehouseShell game={game} /> : <DistributionShell game={game} />}

    {cargoKeys.map(key => { const index = game.logistics.cargo.findIndex(c => String(c.id) === key); const cargo = game.logistics.cargo[index]; return cargo ? <CargoView key={key} cargo={cargo} index={index} /> : null; })}
    {game.logistics.jacks.map((jack, i) => <JackView key={i} jack={jack} index={i} />)}
    {game.level.mode === "warehouse" && <DeliveryTruck game={game} />}
    <AreaSign text={game.logistics.stage === "entrega" ? "ROTA EXTERNA" : "PALETEIRA · E"} color="#e8871a" position={game.logistics.stage === "entrega" ? [8, 2, 19] : [5, 1.9, game.level.mode === "warehouse" ? 11 : 13]} width={2.4} />
  </group>;
}
