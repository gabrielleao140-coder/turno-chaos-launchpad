// Shared world geometry: the drawing and collision system use the same bounds.
import type { LabelColor } from './types';

export const WORLD_WIDTH = 34;
export const WORLD_HEIGHT = 26;
export const AGV_CONTROL = { x: 1, z: 12 };
export const DISPATCH = { x: 17, z: 10 };
export const DELIVERY_COLORS: Record<LabelColor, string> = { azul: '#3B82F6', laranja: '#F97316' };
export const HOUSES = [
  { color: 'azul' as const, x: 29, z: 6, w: 5, d: 6, doorX: 24.5, doorZ: 6 },
  { color: 'laranja' as const, x: 7.5, z: 23, w: 6, d: 3, doorX: 7.5, doorZ: 19.5 },
  { color: 'azul' as const, x: 28.5, z: 23, w: 5, d: 3, doorX: 28.5, doorZ: 19.5 },
] as const;
export const AGV_ROUTES = [
  [{ x: 2, z: 5.8 }, { x: 6, z: 5.8 }, { x: 6, z: 6.2 }, { x: 2, z: 6.2 }],
  [{ x: 8, z: 6.2 }, { x: 16, z: 6.2 }, { x: 17, z: 10 }, { x: 16, z: 6.2 }],
] as const;

export function warehouseGrid(): string[] {
  const rows = Array.from({ length: WORLD_HEIGHT }, () => Array<string>(WORLD_WIDTH).fill('.'));
  const set = (x: number, z: number, ch: string) => { const r = rows[z]; if (r) r[x] = ch; };
  for (let x = 0; x < WORLD_WIDTH; x++) { set(x, 0, '#'); set(x, WORLD_HEIGHT - 1, '#'); }
  for (let z = 0; z < WORLD_HEIGHT; z++) { set(0, z, '#'); set(WORLD_WIDTH - 1, z, '#'); }
  for (let x = 1; x <= 19; x++) set(x, 13, '#');
  for (let z = 1; z < 13; z++) if (z < 9 || z > 12) set(19, z, '#');
  for (const z of [3, 4, 7, 8]) for (const x of [3, 4, 7, 8, 11, 12]) set(x, z, 'C');
  for (const house of HOUSES) {
    for (let z = Math.ceil(house.z - house.d / 2); z <= Math.floor(house.z + house.d / 2); z++)
      for (let x = Math.ceil(house.x - house.w / 2); x <= Math.floor(house.x + house.w / 2); x++) set(x, z, '#');
  }
  set(1, 1, 'Q'); set(18, 1, 'R'); set(AGV_CONTROL.x, AGV_CONTROL.z, 'C');
  return rows.map(r => r.join(''));
}

export function outdoorTruckPosition(x: number, z: number, radius = 1.5): boolean {
  if (x < radius + 0.5 || z < radius + 0.5 || x > WORLD_WIDTH - 1.5 - radius || z > WORLD_HEIGHT - 1.5 - radius) return false;
  // The vehicle must keep its entire footprint outside the warehouse.
  if (x < 19.5 + radius && z < 13.5 + radius) return false;
  for (const h of HOUSES) if (Math.abs(x - h.x) < h.w / 2 + radius && Math.abs(z - h.z) < h.d / 2 + radius) return false;
  return true;
}

export const interactionKey = (player: number) => player === 0 ? 'E' : player === 1 ? 'ENTER' : 'X';
export const truckKey = (player: number) => player === 0 ? 'F' : player === 1 ? 'CTRL DIREITO' : 'Y';