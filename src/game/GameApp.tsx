import { useEffect, useMemo } from "react";
import { attachKeyboard } from "./input";
import { setMuted as setAudioMuted } from "./audio";
import { GameCanvas } from "./scene/GameCanvas";
import { createGame } from "./sim/game";
import { LEVELS } from "./levels";
import { configureRun } from "./sim/evolution";
import { configureWarehouseStock } from "./sim/logistics";
import { Workshop } from "./ui/Workshop";
import { useUI } from "./store";
import { Hud, PauseOverlay } from "./ui/Hud";
import { HowTo } from "./ui/HowTo";
import { LogisticsHowTo } from "./ui/LogisticsHowTo";
import { Menu } from "./ui/Menu";
import { Results } from "./ui/Results";

function Run() {
  const runId = useUI((s) => s.runId);
  const players = useUI((s) => s.players);
  const screen = useUI((s) => s.screen);
  const selectedLevel = useUI((s) => s.selectedLevel);
  const paused = useUI((s) => s.paused);
  const game = useMemo(() => {
    const level = LEVELS[selectedLevel] ?? LEVELS[0];
    if (!level) throw new Error("Fase indisponível");
    const g = createGame(level, players, level.seed + runId);
    const progress = useUI.getState().progress;
    configureRun(g, { names: progress.names, purchased: progress.purchased, modules: progress.modules, reduced: progress.reduced });
    configureWarehouseStock(g, progress.stock);
    return g;
  }, [runId]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="fixed inset-0 overflow-hidden bg-background">
      <GameCanvas key={runId} game={game} />
      {screen === "game" && <div className="pointer-events-none absolute inset-0 z-10"><Hud /></div>}
      {paused && <div className="absolute inset-0 z-30"><PauseOverlay /></div>}
      {screen === "results" && <div className="absolute inset-0 z-30"><Results /></div>}
    </div>
  );
}

export function GameApp() {
  const screen = useUI((s) => s.screen);
  const muted = useUI((s) => s.muted);
  const tutorial = useUI((s) => s.tutorial);
  const selectedLevel = useUI((s) => s.selectedLevel);

  useEffect(() => { useUI.getState().hydrateProgress(); return attachKeyboard(); }, []);
  useEffect(() => {
    // Dev deep link: /?play&players=2 skips the menu.
    if (!import.meta.env.DEV) return;
    const q = new URLSearchParams(location.search);
    if (q.has("play")) {
      if (q.has("level")) useUI.setState({ selectedLevel: Math.max(0, Math.min(2, Number(q.get("level") ?? 1) - 1)) });
      useUI.getState().setPlayers(Math.max(1, Math.min(4, Number(q.get("players") ?? 2))));
      useUI.getState().start();
    }
  }, []);
  useEffect(() => setAudioMuted(muted), [muted]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useUI.getState();
      if (e.code === "Escape" && s.screen === "game") s.setPaused(!s.paused);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      {screen === "menu" ? <Menu /> : screen === "workshop" ? <Workshop /> : <Run />}
      {tutorial && (selectedLevel === 0 ? <HowTo /> : <LogisticsHowTo level={selectedLevel} />)}
    </>
  );
}
