import { networkFrame, broadcastGame } from "../network";
import { evolutionSummary } from "../sim/evolution";
import { EvolutionScene } from "./EvolutionScene";
import { LogisticsScene } from "./LogisticsScene";
import { Environment, Lightformer, PerformanceMonitor, Sparkles } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { playEvents } from "../audio";
import { clearPressed, readInputs } from "../input";
import { guideDestination } from "../sim/warehouse";
import { tileAt } from "../sim/game";
import { comboMultiplier } from "../sim/scoring";
import { nextHints } from "../sim/hints";
import { PRODUCT_LABEL } from "../sim/items";
import { type Game, drainEvents, starsOf, step, timeLeft } from "../sim/game";
import type { GameEvent } from "../sim/types";
import { useUI } from "../store";
import { ForkliftView } from "./ForkliftView";
import { Fx } from "./Fx";
import { ItemsView, itemKeysOf } from "./ItemsView";
import { LevelStatic, StationModels } from "./Level";
import { PlayersView } from "./PlayersView";
import { PostFx } from "./PostFx";
import { runtime } from "./runtime";

const PITCH = (58 * Math.PI) / 180;
/** Camera feel: slow handheld drift + a short dolly-in when the shift opens. */
const SWAY_X = 0.05;
const SWAY_Y = 0.03;
const INTRO_PULLBACK = 0.12;
const INTRO_SECONDS = 2.2;

function CameraRig({ game }: { game: Game }) {
  const { camera, size } = useThree();
  const base = useRef(new THREE.Vector3());
  const target = useRef(new THREE.Vector3());
  const t0 = useRef<number | null>(null);
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const cx = (game.w + 3) / 2;
    const cz = (game.h - 1) / 2 + 0.3;
    const vfov = (cam.fov * Math.PI) / 180;
    const aspect = size.width / Math.max(1, size.height);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const needW = (game.w + 7) / 2 + 1.2;
    const needH = game.h / 2 + 0.6;
    const dist = Math.max(needW / Math.tan(hfov / 2), needH / Math.tan(vfov / 2) / Math.sin(PITCH) * 0.95);
    base.current.set(cx, Math.sin(PITCH) * dist, cz + Math.cos(PITCH) * dist);
    target.current.set(cx, 0, cz);
    cam.position.copy(base.current);
    cam.lookAt(target.current);
    cam.updateProjectionMatrix();
  }, [camera, size, game]);
  useFrame((state, delta) => {
    const cam = camera as THREE.PerspectiveCamera;
    if (game.level.mode === "warehouse") {
      const s = game.logistics;
      const vehicle = s.truck.driver >= 0 ? s.truck : s.forklift.driver >= 0 ? s.forklift : null;
      const focus = vehicle ? game.players[vehicle.driver] : game.players[0];
      const w = focus ? s.workers[focus.id] : undefined;
      const yaw = vehicle ? vehicle.heading : w?.yaw ?? 0;
      const pitch = vehicle ? 0 : w?.pitch ?? 0;
      const px = vehicle ? vehicle.x : focus?.pos.x ?? 0;
      const pz = vehicle ? vehicle.z : focus?.pos.z ?? 0;
      const fx = Math.sin(yaw); const fz = vehicle ? Math.cos(yaw) : -Math.cos(yaw);
      let distance = vehicle ? (vehicle === s.truck ? 4.2 : 3) : focus?.cleaning ? 2 : 0;
      if (distance > 0) {
        for (let d = 0.35; d < distance; d += 0.15) {
          const t = tileAt(game, Math.round(px - fx * d), Math.round(pz - fz * d));
          if (!t || t.kind === "wall" || t.kind === "counter") { distance = Math.max(0.3, d - 0.2); break; }
        }
      }
      base.current.set(px - fx * distance, vehicle ? 2.65 : focus?.cleaning ? 2.2 : 1.42, pz - fz * distance);
      cam.position.lerp(base.current, 1 - Math.exp(-12 * Math.min(delta, 0.05)));
      target.current.set(px + fx * Math.cos(pitch) * 5, (vehicle ? 1.1 : 1.42) + Math.sin(pitch) * 5, pz + fz * Math.cos(pitch) * 5);
      cam.lookAt(target.current);
      if (cam.fov !== 68) { cam.fov = 68; cam.near = 0.08; cam.updateProjectionMatrix(); }
      return;
    }
    if (cam.fov !== 34) { cam.fov = 34; cam.near = 0.5; cam.updateProjectionMatrix(); }
    const t = state.clock.elapsedTime;
    if (t0.current === null) t0.current = t;
    const k = Math.min(1, (t - t0.current) / INTRO_SECONDS);
    const ease = 1 - Math.pow(1 - k, 3);
    const pull = 1 + INTRO_PULLBACK * (1 - ease);
    const b = base.current;
    const tg = target.current;
    camera.position.set(
      tg.x + (b.x - tg.x) * pull + (game.extra.reduced ? 0 : Math.sin(t * 0.23) * SWAY_X + Math.sin(t * 80) * game.extra.pressShake * 0.15),
      tg.y + (b.y - tg.y) * pull + (game.extra.reduced ? 0 : Math.sin(t * 0.31 + 1.3) * SWAY_Y),
      tg.z + (b.z - tg.z) * pull,
    );
    camera.lookAt(tg);
  });
  return null;
}

/** Floating dust in the hall light — kept dim so it never reaches the bloom threshold. */
function Dust({ game }: { game: Game }) {
  return (
    <Sparkles
      count={game.extra.reduced ? 16 : 70}
      position={[(game.w - 1) / 2, 1.3, (game.h - 1) / 2]}
      scale={[game.w, 2.2, game.h]}
      size={2.2}
      speed={0.18}
      opacity={0.35}
      noise={0.6}
      color="#ffe3b8"
    />
  );
}

function toast(e: GameEvent, push: (t: string, tone: "good" | "bad" | "warn" | "info" | "vip") => void, state: { lastReject: number }) {
  switch (e.type) {
    case "deliver": {
      const m = comboMultiplier(e.combo);
      push(`+${e.points} ${PRODUCT_LABEL[e.product]}${m > 1 ? ` · combo ×${m}` : ""}`, e.vip ? "vip" : "good");
      break;
    }
    case "expire":
      push(`Pedido de ${PRODUCT_LABEL[e.product]} perdido · −10`, "bad");
      break;
    case "wrong":
      push(`${e.reason} · −5`, "bad");
      break;
    case "jam":
      push("Prensa travou! Leve a sucata à lixeira", "warn");
      break;
    case "warn":
      push("Carcaça pronta — tire da prensa!", "warn");
      break;
    case "oil":
      push("Vazamento de óleo! Piso escorregadio", "warn");
      break;
    case "outage":
      push(e.on ? "Queda de energia no recebimento!" : "Energia restabelecida", e.on ? "warn" : "info");
      break;
    case "order":
      if (e.vip) push("Pedido VIP! Prazo curtíssimo", "vip");
      break;
    case "trash":
      push("Desperdício na lixeira · −5", "bad");
      break;
    case "hit":
      push(`${useUI.getState().progress.names[e.player]} atropelado pela empilhadeira!`, "warn");
      break;
    case "reject": {
      const now = performance.now();
      if (now - state.lastReject > 1500) {
        state.lastReject = now;
        push(e.reason, "info");
      }
      break;
    }
    case "start":
      push("Turno iniciado!", "info");
      break;
  }
}

function Stepper({ game }: { game: Game }) {
  const hudT = useRef(0);
  const ver = useRef(-1);
  const cargoVer = useRef(-1);
  const st = useRef({ lastReject: 0 });
  const finished = useRef(false);
  useFrame((_, delta) => {
    const ui = useUI.getState();
    if (ui.paused || ui.tutorial || ui.screen !== "game") {
      if (document.pointerLockElement) document.exitPointerLock();
      clearPressed();
      return;
    }
    const dt = Math.min(delta, 0.05);
    const inputs = readInputs(game.players.length);
    if (!networkFrame(game, inputs, dt)) step(game, dt, inputs);
    broadcastGame(game);
    const events = drainEvents(game);
    if (events.length) {
      playEvents(events);
      for (const e of events) toast(e, ui.pushToast, st.current);
    }
    if (game.itemsVersion !== ver.current || game.logistics.cargo.length !== cargoVer.current) {
      ver.current = game.itemsVersion;
      cargoVer.current = game.logistics.cargo.length;
      useUI.setState({ itemKeys: productionItemKeys(game) });
    }
    hudT.current -= dt;
    if (hudT.current <= 0 || game.phase === "ended") {
      hudT.current = 0.1;
      if (game.level.mode !== "warehouse") ui.bankCoins(game.extra.coins);
      useUI.setState({
        hud: {
          evolution: evolutionSummary(game),
          docks: game.extra.docks.map(d => ({ name: d.name, phase: d.phase, left: Math.max(0, d.left), active: d.active })),
          logistics: game.level.mode && game.level.mode !== "production" ? {
            mode: game.logistics.mode, stage: game.logistics.stage, stored: game.logistics.stored,
            expedited: game.logistics.expedited, distributed: game.logistics.distributed,
            routeProgress: game.logistics.routeProgress, firstPerson: game.level.mode === "warehouse" && game.logistics.truck.driver < 0 && game.logistics.forklift.driver < 0,
            blue: game.logistics.delivery.truckCargo.filter(id => game.logistics.delivery.orders[id]?.color === "azul").length,
            orange: game.logistics.delivery.truckCargo.filter(id => game.logistics.delivery.orders[id]?.color === "laranja").length,
            forkHeight: game.logistics.forklift.driver >= 0 ? game.logistics.forklift.forkHeight : null,
            guide: guideDestination(game, game.logistics.truck.driver >= 0 ? game.logistics.truck.driver : 0),
            pointerLocked: Boolean(document.pointerLockElement),
          } : undefined,
          timeLeft: timeLeft(game),
          score: game.score,
          combo: game.combo,
          phase: game.phase,
          countdown: game.countdown,
          orders: game.orders.map((o) => ({ ...o })),
          outage: game.outage,
          doorOpen: game.door.open,
          hints: nextHints(game),
        },
      });
    }
    if (game.phase === "ended" && !finished.current) {
      finished.current = true;
      setTimeout(
        () =>
          ui.finish({
            evolution: evolutionSummary(game),
            score: game.score,
            stars: starsOf(game),
            thresholds: game.level.stars,
            stats: { ...game.stats },
            levelName: `${game.level.id} · ${game.level.name}`,
          }),
        900,
      );
    }
  }, -1);
  return null;
}

function DebugScene() {
  const { scene } = useThree();
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __scene: THREE.Scene }).__scene = scene;
  }, [scene]);
  return null;
}

function ReadySignal({ wrapper }: { wrapper: React.RefObject<HTMLDivElement | null> }) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current || !wrapper.current) return;
    done.current = true;
    requestAnimationFrame(() => wrapper.current && (wrapper.current.dataset["sceneReady"] = "1"));
  });
  return null;
}

function SunLight() {
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useRef<THREE.Object3D>(null);
  useLayoutEffect(() => {
    if (light.current && target.current) light.current.target = target.current;
  }, []);
  return (
    <>
      <object3D ref={target} position={[7.5, 0, 4.5]} />
      <directionalLight
        ref={light}
        position={[11.5, 16, 14.5]}
        intensity={1.7}
        color="#ffe9c9"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={1}
        shadow-camera-far={50}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
    </>
  );
}

function productionItemKeys(game: Game) {
  return game.level.mode && game.level.mode !== "production" ? game.logistics.cargo.map(c => String(c.id)) : itemKeysOf();
}

function installDebug(game: Game) {
  if (!import.meta.env.DEV) return;
  (window as unknown as { __game: unknown }).__game = {
    get game() {
      return game;
    },
    get state() {
      return {
        phase: game.phase,
        time: game.time,
        score: game.score,
        combo: game.combo,
        orders: game.orders,
        players: game.players.map((p) => ({ pos: p.pos, held: p.held?.kind ?? null })),
        stats: game.stats,
      };
    },
    sim(seconds: number) {
      const dt = 1 / 60;
      for (let t = 0; t < seconds; t += dt) step(game, dt, []);
    },
  };
}

export function GameCanvas({ game }: { game: Game }) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [dpr, setDpr] = useState(1.5);
  const production = !game.level.mode || game.level.mode === "production";
  runtime.game = game;
  useEffect(() => {
    runtime.game = game;
    installDebug(game);
    return () => {
      if (runtime.game === game) runtime.game = null;
    };
  }, [game]);
  return (
    <div ref={wrapper} className="absolute inset-0 isolate z-0" onClick={(event) => {
      if (game.level.mode === "warehouse" && event.target instanceof HTMLCanvasElement && !useUI.getState().paused) void event.target.requestPointerLock();
    }}>
      <Canvas
        shadows
        dpr={dpr}
        camera={{ fov: 34, near: 0.5, far: 350 }}
        gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
      >
        <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(1.5)} flipflops={3} onFallback={() => setDpr(1)} />
        <color attach="background" args={["#1d2329"]} />
        <fog attach="fog" args={["#1d2329", game.level.mode === "warehouse" ? 42 : 180, game.level.mode === "warehouse" ? 90 : 320]} />
        <CameraRig game={game} />
        <hemisphereLight args={["#dfe9f5", "#4a4033", 0.45]} />
        <SunLight />
        <Environment resolution={256}>
          <Lightformer intensity={0.9} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 12, 1]} />
          {/* overhead fluorescent tubes: long reflections on metal benches and the forklift */}
          {[-3, 0, 3].map((x) => (
            <Lightformer key={x} form="rect" intensity={2.2} color="#f4f8ff" position={[x, 5, 0]} rotation-x={Math.PI / 2} scale={[0.5, 10, 1]} />
          ))}
          <Lightformer intensity={0.7} color="#9cc7ff" position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[20, 2, 1]} />
          <Lightformer intensity={0.6} color="#ffc78a" position={[6, 2, -2]} rotation-y={-Math.PI / 2} scale={[20, 2, 1]} />
        </Environment>
        {production ? <LevelStatic game={game} /> : <Suspense fallback={null}><LogisticsScene game={game} /></Suspense>}
        <ForkliftView />
        <Fx game={game} />
        {production && <ItemsView />}
        <Dust game={game} />
        <Suspense fallback={null}>
          {production && <StationModels game={game} />}
          <EvolutionScene game={game} />
          <PlayersView count={game.players.length} />
          <ReadySignal wrapper={wrapper} />
        </Suspense>
        <Stepper game={game} />
        <DebugScene />
        <PostFx />
      </Canvas>
    </div>
  );
}
