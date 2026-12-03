import type { LevelDef } from './types';
import { warehouseGrid } from './warehouseWorld';

/** Fase 2 — o estoque recebido da produção é armazenado, expedido e entregue. */
export const LEVEL_2: LevelDef = {
  id: '1-2', world: 1, name: 'Rota do Almoxarifado', subtitle: 'Armazenagem e Entrega', seed: 2026,
  duration: 300, stars: [144, 372, 660], mode: 'warehouse',
  grid: warehouseGrid(),
  products: ['lanterna', 'radio', 'controle'], spawnSequence: [],
  playerSpawns: [{ x: 3, z: 11 }, { x: 4, z: 11 }, { x: 5, z: 10 }, { x: 6, z: 10 }],
  forkliftRoute: [{ x: 10, z: 11 }, { x: 12, z: 11 }], outages: [],
  logistics: { modal: 'rodoviario', coinMultiplier: 1.25, window: 8, transfer: 4, orderInterval: 30, oilInterval: 40 },
};
