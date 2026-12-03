import { EPI_SLOTS, type Equipment, type Modules, type ModuleKey, type EpiSlot, EPI_PRICES, MODULES } from './epi';
export const PROGRESS_KEY = 'turno-caotico:progresso';
export interface Progress { coins: number; purchased: Equipment; modules: Modules; unlocked: number; names: string[]; reduced: boolean; stock: number; }
export function defaultProgress(): Progress { return { coins: 0, purchased: { luvas: 1, mascara: 1, botas: 1 }, modules: { turbo: 0, bateria: 0, drone: 0 }, unlocked: 1, names: ['Lumi', 'Beni', 'Lumi 2', 'Beni 2'], reduced: false, stock: 8 }; }
export function normalizeNames(names: string[]) {
  const defaults = ['Lumi', 'Beni', 'Lumi 2', 'Beni 2'];
  const used = new Set<string>();
  return defaults.map((fallback, index) => {
    const base = (names[index] ?? '').trim().slice(0, 12) || fallback;
    let name = base; let suffix = 2;
    while (used.has(name.toLocaleLowerCase())) name = `${base.slice(0, 8)} (${suffix++})`;
    used.add(name.toLocaleLowerCase());
    return name;
  });
}
export function readProgress(): Progress {
  const fallback = defaultProgress();
  try {
    const data = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null');
    if (!data || typeof data !== 'object') return fallback;
    const level = (v: unknown, min = 0) => typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(3, Math.floor(v))) : min;
    for (const slot of EPI_SLOTS) fallback.purchased[slot] = level(data.purchased?.[slot], 1);
    for (const key of Object.keys(MODULES) as ModuleKey[]) fallback.modules[key] = level(data.modules?.[key]);
    fallback.coins = typeof data.coins === 'number' && Number.isFinite(data.coins) ? Math.max(0, Math.floor(data.coins)) : 0;
    fallback.unlocked = level(data.unlocked, 1); fallback.reduced = data.reduced === true;
    fallback.stock = typeof data.stock === 'number' && Number.isFinite(data.stock) ? Math.max(0, Math.min(99, Math.floor(data.stock))) : fallback.stock;
    fallback.names = normalizeNames(Array.isArray(data.names) ? data.names.map((n: unknown) => typeof n === 'string' ? n : '') : fallback.names);
    return fallback;
  } catch { return fallback; }
}
export function saveProgress(progress: Progress) { try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)); } catch { /* Storage may be disabled or full; play remains available. */ } }
export function purchase(progress: Progress, key: EpiSlot | ModuleKey): Progress {
  const epi = EPI_SLOTS.includes(key as EpiSlot);
  const current = epi ? progress.purchased[key as EpiSlot] : progress.modules[key as ModuleKey];
  if (current >= 3) return progress;
  const price = epi ? EPI_PRICES[current + 1] ?? Infinity : MODULES[key as ModuleKey].price * (current + 1);
  if (progress.coins < price) return progress;
  return { ...progress, coins: progress.coins - price,
    purchased: epi ? { ...progress.purchased, [key]: current + 1 } : progress.purchased,
    modules: epi ? progress.modules : { ...progress.modules, [key]: current + 1 } };
}