import { defaultProgress, normalizeNames, purchase, readProgress, saveProgress, type Progress } from "./progress";
import { sendRoom } from "./network";
import type { EpiSlot, ModuleKey } from "./epi";
import type { evolutionSummary } from "./sim/evolution";
import { create } from "zustand";
import type { Hint } from "./sim/hints";
import type { GameStats } from "./sim/game";
import type { Order } from "./sim/types";

export type Screen = "menu" | "game" | "results" | "workshop";
export type ToastTone = "good" | "bad" | "warn" | "info" | "vip";

export interface Toast {
  id: number;
  text: string;
  tone: ToastTone;
}

export interface Hud {
  evolution?: ReturnType<typeof evolutionSummary>;
  docks?: { name: string; phase: string; left: number; active: boolean }[];
  logistics?: { mode: "warehouse" | "distribution"; stage: string; stored: number; expedited: number; distributed: number; routeProgress: number; firstPerson: boolean; pointerLocked: boolean; blue: number; orange: number; forkHeight: number | null; guide: { x: number; z: number; color: "azul" | "laranja"; distance: number } | null } | undefined;
  timeLeft: number;
  score: number;
  combo: number;
  phase: "countdown" | "playing" | "ended";
  countdown: number;
  orders: Order[];
  outage: boolean;
  doorOpen: boolean;
  /** Teaching lines from sim/hints: at most one team warning + one step per player. */
  hints: Hint[];
}

export interface Results {
  evolution?: ReturnType<typeof evolutionSummary>;
  score: number;
  stars: number;
  thresholds: [number, number, number];
  stats: GameStats;
  levelName: string;
}

export const TEST_MODE_KEY = "turno-caotico:modo-teste";
interface UIState {
  testMode: boolean;
  setTestMode: (on: boolean) => void;
  progress: Progress;
  bankedCoins: number;
  bankCoins: (coins: number) => void;
  selectedLevel: number;
  onlineRole: "host" | "guest" | null;
  onlineStatus: string;
  onlineCode: string;
  onlineConnected: boolean;
  hydrateProgress: () => void;
  setPlayerName: (index: number, name: string) => void;
  setReduced: (value: boolean) => void;
  buy: (key: EpiSlot | ModuleKey) => void;
  screen: Screen;
  players: number;
  runId: number;
  paused: boolean;
  muted: boolean;
  hud: Hud;
  toasts: Toast[];
  results: Results | null;
  itemKeys: string[];
  /** "Como jogar" overlay: shown before the first shift and from the pause menu. */
  tutorial: boolean;
  seenTutorial: boolean;
  setPlayers: (n: number) => void;
  start: () => void;
  toMenu: () => void;
  finish: (r: Results) => void;
  setPaused: (p: boolean) => void;
  setMuted: (m: boolean) => void;
  openTutorial: () => void;
  closeTutorial: () => void;
  pushToast: (text: string, tone: ToastTone) => void;
}

let toastId = 1;

export const EMPTY_HUD: Hud = {
  timeLeft: 0,
  score: 0,
  combo: 0,
  phase: "countdown",
  countdown: 3,
  orders: [],
  outage: false,
  doorOpen: true,
  hints: [],
};

export const useUI = create<UIState>((set) => ({
  bankedCoins: 0,
  testMode: false,
  setTestMode: (testMode) => set(s => { try { if (testMode) localStorage.setItem(TEST_MODE_KEY, "1"); else localStorage.removeItem(TEST_MODE_KEY); } catch { /* opcional */ } return { testMode, selectedLevel: testMode || s.selectedLevel < s.progress.unlocked ? s.selectedLevel : 0 }; }),
  bankCoins: (coins) => set(s => { if (s.testMode) return {}; const earned = Math.max(0, coins - s.bankedCoins); if (!earned) return {}; const progress = { ...s.progress, coins: s.progress.coins + earned }; saveProgress(progress); return { progress, bankedCoins: coins }; }),
  progress: defaultProgress(), selectedLevel: 0, onlineRole: null, onlineStatus: "", onlineCode: "", onlineConnected: false,
  hydrateProgress: () => { let testMode = false; try { const q = new URLSearchParams(window.location.search).get("teste"); if (q === "1") localStorage.setItem(TEST_MODE_KEY, "1"); if (q === "0") localStorage.removeItem(TEST_MODE_KEY); testMode = localStorage.getItem(TEST_MODE_KEY) === "1"; } catch { /* opcional */ } set({ progress: readProgress(), testMode }); },
  setPlayerName: (index, name) => set(s => { const names = [...s.progress.names]; names[index] = name.slice(0, 12); const progress = { ...s.progress, names }; saveProgress(progress); return { progress }; }),
  setReduced: (reduced) => set(s => { const progress = { ...s.progress, reduced }; saveProgress(progress); return { progress }; }),
  buy: (key) => set(s => { const progress = purchase(s.progress, key); saveProgress(progress); return { progress }; }),
  screen: "menu",
  players: 1,
  runId: 0,
  paused: false,
  muted: false,
  hud: EMPTY_HUD,
  toasts: [],
  results: null,
  itemKeys: [],
  tutorial: false,
  seenTutorial: false,
  setPlayers: (players) => set({ players: Math.max(1, Math.min(4, players)) }),
  start: () =>
    set((s) => {
      if (s.onlineRole === "guest" && s.screen !== "menu") { sendRoom("restart"); return {}; }
      const progress = { ...s.progress, names: normalizeNames(s.progress.names) }; saveProgress(progress);
      if (s.onlineRole === "host") sendRoom("start", { level: s.selectedLevel });
      return {
      progress, bankedCoins: 0,
      screen: "game",
      runId: s.runId + 1,
      paused: false,
      results: null,
      toasts: [],
      hud: EMPTY_HUD,
      itemKeys: [],
      tutorial: false,
      seenTutorial: true,
    }; }),
  toMenu: () => { sendRoom("menu"); set({ screen: "menu", paused: false, toasts: [], tutorial: false }); },
  finish: (results) => set(s => {
    if (s.testMode) return { screen: "results", results };
    const e = results.evolution;
    const progress = e ? { ...s.progress, coins: s.progress.coins + e.coins - s.bankedCoins + e.rewards, unlocked: e.completed ? Math.max(s.progress.unlocked, Math.min(3, e.level + 1)) : s.progress.unlocked, stock: e.level === 1 ? Math.max(8, e.shipped) : s.progress.stock } : s.progress;
    saveProgress(progress); return { screen: "results", results, progress };
  }),
  setPaused: (paused) => { sendRoom("pause", { paused }); set({ paused }); },
  setMuted: (muted) => set({ muted }),
  openTutorial: () => set({ tutorial: true }),
  closeTutorial: () => set({ tutorial: false }),
  pushToast: (text, tone) => {
    const id = toastId++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, tone }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 2200);
  },
}));
