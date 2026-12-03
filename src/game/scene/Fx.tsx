import { Billboard } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { T } from "../sim/constants";
import { type Game, manualTime } from "../sim/game";
import type { Tile } from "../sim/types";
import { runtime } from "./runtime";
import { iconTexture, oilTexture } from "./textures";

const MACHINES = new Set(["press", "weld", "assembly", "packer", "labeler"]);

function MachineFx({ tile }: { tile: Tile }) {
  const bar = useRef<THREE.Group>(null);
  const fill = useRef<THREE.Mesh>(null);
  const fillMat = useRef<THREE.MeshBasicMaterial>(null);
  const icon = useRef<THREE.Sprite>(null);
  const spark = useRef<THREE.PointLight>(null);
  const warnTex = useMemo(() => iconTexture("warn"), []);
  const jamTex = useMemo(() => iconTexture("jam"), []);
  const iconMat = useRef<THREE.SpriteMaterial>(null);

  useFrame((state) => {
    const g = runtime.game;
    if (!g || !bar.current || !fill.current || !fillMat.current) return;
    const t = state.clock.elapsedTime;
    let frac = -1;
    let color = "#f2c230";
    if (tile.kind === "press" && tile.item?.kind === "chapa") frac = tile.progress / T.PRESS_TIME;
    else if (tile.kind === "press" && tile.item?.kind === "carcaca") {
      frac = 1 - tile.overtime / T.PRESS_OVERTIME;
      color = tile.overtime > T.PRESS_WARN ? (g.extra.reduced || Math.sin(t * 16) > 0 ? "#e5483b" : "#ff9c8f") : "#3ecf8e";
    } else if (tile.kind === "labeler" && tile.item && !tile.item.label) frac = tile.progress / T.LABEL_TIME;
    else if (tile.kind !== "press" && tile.kind !== "labeler" && tile.progress > 0) frac = tile.progress / manualTime(tile);
    bar.current.visible = frac >= 0 && frac <= 1.001;
    if (bar.current.visible) {
      const f = Math.max(0.001, Math.min(1, frac));
      fill.current.scale.x = f;
      fill.current.position.x = -0.32 * (1 - f);
      fillMat.current.color.set(color);
    }
    if (icon.current && iconMat.current) {
      const warn = tile.kind === "press" && tile.item?.kind === "carcaca" && tile.overtime > T.PRESS_WARN;
      const jam = tile.state === "jammed" && tile.item?.kind === "sucata";
      icon.current.visible = warn || jam;
      iconMat.current.map = jam ? jamTex : warnTex;
      icon.current.position.y = 1.75 + Math.sin(t * 6) * 0.06;
      icon.current.scale.setScalar(0.42 + (warn ? Math.sin(t * 16) * 0.04 : 0));
    }
    if (spark.current) {
      const on = tile.kind === "weld" && tile.state === "working";
      spark.current.intensity = on && !g.extra.reduced ? 1.5 + Math.random() * 3 : 0;
    }
  });

  return (
    <group position={[tile.x, 0, tile.z]}>
      <Billboard position={[0, 1.45, 0]}>
        <group ref={bar}>
          <mesh>
            <planeGeometry args={[0.72, 0.14]} />
            <meshBasicMaterial color="#15181b" />
          </mesh>
          <mesh ref={fill} position={[0, 0, 0.001]}>
            <planeGeometry args={[0.64, 0.08]} />
            <meshBasicMaterial ref={fillMat} color="#f2c230" />
          </mesh>
        </group>
      </Billboard>
      <sprite ref={icon} position={[0, 1.75, 0]} visible={false}>
        <spriteMaterial ref={iconMat} map={warnTex} depthTest={false} />
      </sprite>
      {tile.kind === "weld" && <pointLight ref={spark} position={[0, 1.15, 0]} color="#9fd8ff" distance={2.5} intensity={0} />}
    </group>
  );
}

function OilFx() {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const tex = useMemo(() => oilTexture(), []);
  useFrame(() => {
    const g = runtime.game;
    if (!g) return;
    for (let i = 0; i < 3; i++) {
      const m = refs.current[i];
      if (!m) continue;
      const o = g.oil[i];
      m.visible = !!o;
      if (o) {
        m.position.set(o.x, 0.012, o.z);
        m.scale.setScalar(Math.max(0.02, 1 - (o.cleanProgress ?? 0) * 0.95));
        (m.material as THREE.MeshStandardMaterial).opacity = Math.min(1, o.t / 2);
      }
    }
  });
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => (refs.current[i] = m)} rotation={[-Math.PI / 2, 0, i]} visible={false} renderOrder={2}>
          <planeGeometry args={[1.25, 1.25]} />
          <meshStandardMaterial map={tex} transparent roughness={0.05} metalness={0.6} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function OutageFx({ game }: { game: Game }) {
  const zone = game.level.outages[0];
  const shade = useRef<THREE.MeshBasicMaterial>(null);
  const siren = useRef<THREE.PointLight>(null);
  const amount = useRef(0);
  useFrame((state, delta) => {
    const g = runtime.game;
    if (!g) return;
    amount.current += ((g.outage ? 1 : 0) - amount.current) * (1 - Math.exp(-6 * Math.min(delta, 0.05)));
    if (shade.current) shade.current.opacity = amount.current * 0.55;
    if (siren.current) {
      siren.current.intensity = amount.current * 6;
      const a = state.clock.elapsedTime * 5;
      siren.current.position.set(3.5 + Math.cos(a) * 2, 2.2, 4.5 + Math.sin(a) * 2);
    }
  });
  if (!zone) return null;
  const cx = (zone.x0 + zone.x1 - 1) / 2;
  const wdt = zone.x1 - zone.x0;
  return (
    <group>
      <mesh position={[cx, 1.6, (game.h - 1) / 2]} renderOrder={10}>
        <boxGeometry args={[wdt, 0.02, game.h]} />
        <meshBasicMaterial ref={shade} color="#05070a" transparent opacity={0} depthWrite={false} />
      </mesh>
      <pointLight ref={siren} color="#ff3a2a" distance={9} intensity={0} />
    </group>
  );
}

export function Fx({ game }: { game: Game }) {
  return (
    <group>
      {game.tiles.filter((t) => MACHINES.has(t.kind)).map((t) => (
        <MachineFx key={t.x + "," + t.z} tile={t} />
      ))}
      <OilFx />
      <OutageFx game={game} />
    </group>
  );
}
