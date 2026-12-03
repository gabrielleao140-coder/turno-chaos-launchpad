import { EvolutionHud } from "./EvolutionHud";
import { LogisticsHud } from "./LogisticsHud";
import { Coins, Pause, TriangleAlert, Volume2, VolumeX, Zap } from "lucide-react";
import { PLAYER_COLORS } from "../colors";
import { useUI } from "../store";
import { ITEM_LABEL, PRODUCT_LABEL, RECIPES } from "../sim/items";
import { comboMultiplier } from "../sim/scoring";
import type { Order } from "../sim/types";

function fmt(s: number) {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  return `${m}:${ss.toString().padStart(2, "0")}`;
}

function OrderCard({ o }: { o: Order }) {
  const frac = Math.max(0, o.timeLeft / o.total);
  const urgent = frac < 0.25;
  const dock = o.color === "azul" ? "bg-dock-azul" : "bg-dock-laranja";
  return (
    <div
      className={`plate w-40 overflow-hidden rounded-md animate-toast-in ${o.vip ? "ring-2 ring-vip" : ""} ${urgent ? "animate-danger" : ""}`}
    >
      <div className={`flex items-center justify-between px-2 py-0.5 ${dock}`}>
        <span className="font-display text-sm font-extrabold uppercase tracking-wider text-primary-foreground">
          Doca {o.color}
        </span>
        {o.vip && (
          <span className="flex items-center gap-0.5 rounded bg-vip px-1 font-display text-xs font-black text-primary-foreground">
            <Zap className="h-3 w-3" /> VIP
          </span>
        )}
      </div>
      <div className="px-2 pt-1">
        <div className="font-display text-2xl font-black uppercase leading-none">{PRODUCT_LABEL[o.product]}</div>
        <div className="mt-1 flex flex-wrap gap-1">
          {RECIPES[o.product].map((c) => (
            <span key={c} className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
              {ITEM_LABEL[c]}
            </span>
          ))}
        </div>
      </div>
      <div className="mx-2 mb-2 mt-1.5 h-1.5 overflow-hidden rounded bg-background">
        <div
          className={`h-full transition-[width] duration-100 ${urgent ? "bg-destructive" : frac < 0.5 ? "bg-accent" : "bg-success"}`}
          style={{ width: `${frac * 100}%` }}
        />
      </div>
    </div>
  );
}

const TONE: Record<string, string> = {
  good: "bg-success text-primary-foreground",
  bad: "bg-destructive text-destructive-foreground",
  warn: "bg-primary text-primary-foreground",
  info: "bg-secondary text-secondary-foreground",
  vip: "bg-vip text-primary-foreground",
};

export function Hud() {
  const hud = useUI((s) => s.hud);
  const toasts = useUI((s) => s.toasts);
  const players = useUI((s) => s.players);
  const muted = useUI((s) => s.muted);
  const setMuted = useUI((s) => s.setMuted);
  const setPaused = useUI((s) => s.setPaused);
  const names = useUI(s => s.progress.names);
  const mult = comboMultiplier(hud.combo);
  const lowTime = hud.timeLeft <= 15 && hud.phase === "playing";
  const shared = hud.hints.find((h) => h.player === null) ?? null;
  const steps = hud.hints.filter((h) => h.player !== null);

  return (
    <div className="pointer-events-none absolute inset-0 select-none">
      <EvolutionHud />
      <LogisticsHud />
      {/* Orders */}
      <div className="absolute left-3 top-3 flex max-w-[calc(100%-15rem)] flex-wrap gap-2">
        {hud.orders.map((o) => (
          <OrderCard key={o.id} o={o} />
        ))}
      </div>

      {/* Clock + score */}
      <div className="absolute right-3 top-3 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex gap-1.5">
          <button aria-label={muted ? "Ativar som" : "Silenciar"} className="btn-steel px-2.5 py-1.5" onClick={() => setMuted(!muted)}>
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button aria-label="Pausar" className="btn-steel px-2.5 py-1.5" onClick={() => setPaused(true)}>
            <Pause className="h-4 w-4" />
          </button>
        </div>
        <div className={`plate rounded-md px-4 py-1.5 text-right ${lowTime ? "animate-danger" : ""}`}>
          <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Turno</div>
          <div className={`tabular text-3xl font-bold leading-none ${lowTime ? "text-destructive" : ""}`}>{fmt(hud.timeLeft)}</div>
        </div>
        <div className="plate rounded-md px-4 py-1.5 text-right">
          <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Pontos</div>
          <div className="tabular text-3xl font-bold leading-none text-primary">{hud.score}</div>
          {hud.combo > 1 && (
            <div className="mt-1 rounded bg-accent px-1.5 font-display text-sm font-black uppercase text-accent-foreground">
              Combo {hud.combo} · ×{mult}
            </div>
          )}
        </div>
      </div>

      {/* Toasts */}
      <div className="absolute left-1/2 top-24 flex -translate-x-1/2 flex-col items-center gap-1.5">
        {(hud.evolution?.notices ?? []).slice(-3).map((n) => (
          <div key={`n${n.id}`} className={`animate-toast-in flex items-center gap-1.5 rounded-md px-3 py-1.5 font-display font-extrabold uppercase tracking-wide shadow-lg ${n.good ? "bg-success text-sm text-primary-foreground" : "bg-destructive text-lg text-destructive-foreground"}`}>
            {n.good ? <Coins className="h-4 w-4" /> : <TriangleAlert className="h-5 w-5" />} {n.text}
          </div>
        ))}
        {toasts.slice(-2).map((t) => (
          <div key={t.id} className={`animate-toast-in rounded-md px-3 py-1.5 font-display text-lg font-extrabold uppercase tracking-wide shadow-lg ${TONE[t.tone]}`}>
            {t.text}
          </div>
        ))}
      </div>

      {/* Teaching line: one team warning + each player's next step */}
      <div className="absolute bottom-36 left-1/2 flex w-[min(56rem,92vw)] sm:bottom-28 xl:bottom-16 -translate-x-1/2 flex-col items-center gap-1.5">
        {shared && (
          <div
            className={`plate rounded-md px-3 py-1.5 text-center font-display text-lg font-extrabold uppercase tracking-wide ${
              shared.tone === "warn" ? "animate-danger ring-2 ring-destructive" : ""
            }`}
          >
            {shared.text}
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-1.5">
          {steps.map((h) => (
            <div key={h.player} className="plate flex items-center gap-1.5 rounded-md px-2 py-1 text-xs">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: PLAYER_COLORS[h.player ?? 0] }} />
              <span
                className="font-display text-sm font-black uppercase"
                style={{ color: PLAYER_COLORS[h.player ?? 0] }}
              >
                {names[h.player ?? 0]}
              </span>
              <span className="text-muted-foreground">{h.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Countdown */}
      {hud.phase === "countdown" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="font-display text-2xl font-extrabold uppercase tracking-[0.3em] text-primary">Prepare-se</div>
          <div className="font-display text-[9rem] font-black leading-none drop-shadow-2xl">{Math.max(1, Math.ceil(hud.countdown))}</div>
        </div>
      )}
      {hud.phase === "ended" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="hazard-stripes rounded-md p-1.5">
            <div className="bg-background px-8 py-3 font-display text-6xl font-black uppercase">Fim do turno!</div>
          </div>
        </div>
      )}

      {/* Controls hint */}
      {!hud.logistics && <div className="absolute bottom-3 left-3 hidden gap-3 text-xs text-muted-foreground md:flex">
        <div className="plate flex items-center gap-1.5 rounded-md px-2 py-1">
          <span className="font-display text-sm font-black text-primary">{names[0]}</span>
          <span className="keycap">WASD</span>
          <span className="keycap">Espaço</span> pegar
          <span className="keycap">E</span> operar
          <span className="keycap">Shift</span> dash/arremessar
        </div>
        {players >= 2 && (
          <div className="plate flex items-center gap-1.5 rounded-md px-2 py-1">
            <span className="font-display text-sm font-black text-dock-azul">{names[1]}</span>
            <span className="keycap">Setas</span>
            <span className="keycap">K</span> pegar
            <span className="keycap">L</span> operar
            <span className="keycap">J</span> dash
          </div>
        )}
      </div>}
    </div>
  );
}

export function PauseOverlay() {
  const paused = useUI((s) => s.paused);
  const setPaused = useUI((s) => s.setPaused);
  const start = useUI((s) => s.start);
  const toMenu = useUI((s) => s.toMenu);
  const openTutorial = useUI((s) => s.openTutorial);
  if (!paused) return null;
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-background/70 backdrop-blur-sm">
      <div className="plate w-80 rounded-lg p-6 text-center">
        <div className="font-display text-5xl font-black uppercase">Pausa</div>
        <div className="mt-6 flex flex-col gap-2">
          <button className="btn-industrial" onClick={() => setPaused(false)}>Continuar</button>
          <button className="btn-steel" onClick={start}>Reiniciar fase</button>
          <button className="btn-steel" onClick={openTutorial}>Como jogar</button>
          <button className="btn-steel" onClick={toMenu}>Menu principal</button>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">Esc pausa e retoma</p>
      </div>
    </div>
  );
}
