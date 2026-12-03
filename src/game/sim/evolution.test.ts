import { describe, expect, it } from 'vitest';
import { createGame, makeItem, step } from './game';
import { LEVEL_1 } from './level1';
import { LEVEL_2 } from './level2';
import { LEVEL_3 } from './level3';
import { boardCargo, configureRun, infraction, protectStation } from './evolution';
import { normalizeNames, purchase, defaultProgress } from '../progress';
import { contractTarget, getMissions } from '../missions';
import { stepCleaning } from './cleaning';
import { warehouseWorker, stepWarehouseRun } from './warehouse';
import { EMPTY_INPUT } from './types';
import { outdoorTruckPosition } from './warehouseWorld';

describe('Turno Caótico', () => {
  it('limita a quatro jogadores locais', () => expect(createGame(LEVEL_1, 5).players).toHaveLength(4));
  it('nomes têm 12 caracteres, trim, padrões e sufixo de duplicação', () => {
    expect(normalizeNames([' ', ''])).toEqual(['Lumi', 'Beni', 'Lumi 2', 'Beni 2']);
    expect(normalizeNames([' Ana ', 'Ana'])).toEqual(['Ana', 'Ana (2)', 'Lumi 2', 'Beni 2']);
    expect(normalizeNames(['abcdefghijklmnop', 'Beni'])[0]).toBe('abcdefghijkl');
  });
  it('cada jogador tem três slots vazios até pegar EPIs', () => expect(createGame(LEVEL_1, 1).extra.workers[0]?.equipment).toEqual({ luvas: 0, mascara: 0, botas: 0 }));
  it('sem proteção conta infração sem bloquear movimento ou operação', () => {
    const g = createGame(LEVEL_1, 1); const t = g.tiles.find(t => t.kind === 'press'); if (!t) throw Error('prensa');
    protectStation(g, 0, t); expect(g.extra.infractions).toBe(1); expect(g.players[0]?.stunT).toBe(0);
  });
  it('três infrações apagam a zona e quatro provocam apagão breve', () => {
    const g = createGame(LEVEL_1, 1);
    for (let i = 0; i < 3; i++) infraction(g, 0, 1, 3, 'teste');
    expect(g.extra.zones.find(z => z.x === 1 && z.z === 3)?.state).toBe('apagada');
    infraction(g, 0, 1, 3, 'teste'); expect(g.extra.blackout).toBe(6);
  });
  it('bateria reserva reduz duração de apagão', () => {
    const g = createGame(LEVEL_1, 1); g.extra.modules.bateria = 2;
    for (let i = 0; i < 4; i++) infraction(g, 0, 1, 3, 'teste');
    expect(g.extra.blackout).toBe(4);
  });
  it('scanner abre janela de 8s e entrega só após transferência de 4s', () => {
    const g = createGame(LEVEL_1, 1); g.phase = 'playing';
    const dock = g.tiles.find(t => t.kind === 'dock' && t.color === 'azul'); if (!dock) throw Error('doca');
    g.orders = [{ id: 99, product: 'lanterna', color: 'azul', timeLeft: 80, total: 80, vip: false }];
    expect(boardCargo(g, dock, makeItem(g, 'caixa', { product: 'lanterna', label: 'azul' }), 0)).toBe(true);
    expect(g.extra.docks[0]?.left).toBe(8); expect(g.stats.delivered).toBe(0);
    for (let i = 0; i < 81; i++) step(g, 0.05, []);
    expect(g.stats.delivered).toBe(1); expect(g.extra.coins).toBe(12); expect(g.extra.workers[0]?.delivered).toBe(1);
  });
  it('carga atrasada retorna e conta infração atribuída', () => {
    const g = createGame(LEVEL_1, 1); g.phase = 'playing'; const dock = g.tiles.find(t => t.kind === 'dock'); if (!dock?.color) throw Error('doca');
    g.orders = [{ id: 99, product: 'lanterna', color: dock.color, timeLeft: 80, total: 80, vip: false }];
    const item = makeItem(g, 'caixa', { product: 'lanterna', label: dock.color }); boardCargo(g, dock, item, 0);
    const cargo = g.extra.docks[0]?.cargo[0]; if (!cargo) throw Error('carga'); cargo.remaining = 20;
    for (let i = 0; i < 161; i++) step(g, 0.05, []);
    expect(g.extra.missed).toBe(1); expect(dock.item?.id).toBe(item.id); expect(g.extra.workers[0]?.infractions).toBeGreaterThanOrEqual(1);
  });
  it('fases têm modalidades e multiplicadores crescentes', () => {
    expect([LEVEL_1, LEVEL_2, LEVEL_3].map(l => l.mode)).toEqual(['production', 'warehouse', 'distribution']);
    expect([LEVEL_1, LEVEL_2, LEVEL_3].map(l => l.logistics?.coinMultiplier)).toEqual([1, 1.25, 1.5]);
  });
  it('dois jogadores dobram a meta e cada turno tem três missões', () => {
    expect(contractTarget(1, 1)).toBe(4); expect(contractTarget(1, 2)).toBe(8);
    expect(getMissions({ delivered: 0, maxCombo: 0, infractions: 1, early: 0, lightsOff: 0, allLightsOn: true }, 1, 1)).toHaveLength(3);
  });
  it('compra só desconta saldo suficiente e preserva teto de três níveis', () => {
    const p = defaultProgress(); expect(purchase(p, 'luvas')).toEqual(p);
    p.coins = 100; expect(purchase(p, 'luvas').coins).toBe(20); expect(purchase(p, 'luvas').purchased.luvas).toBe(2);
  });
  it('equipamentos comprados são configurados sem equipar automaticamente', () => {
    const g = createGame(LEVEL_1, 1); configureRun(g, { names: ['Teste'], purchased: { luvas: 3, mascara: 2, botas: 1 }, modules: { turbo: 1, bateria: 1, drone: 1 }, reduced: true });
    expect(g.extra.workers[0]?.name).toBe('Teste'); expect(g.extra.workers[0]?.equipment.luvas).toBe(0); expect(g.extra.purchased.luvas).toBe(3);
  });
  it('limpeza demora 1,5 s e dá 5 coins ao concluir', () => {
    const g = createGame(LEVEL_1, 1); const p = g.players[0]; if (!p) throw Error('jogador');
    g.oil.push({ x: p.pos.x, z: p.pos.z, t: 30 });
    stepCleaning(g, p, { ...EMPTY_INPUT, contextPressed: true }, 0.5);
    stepCleaning(g, p, EMPTY_INPUT, 0.5); expect(g.oil).toHaveLength(1); expect(g.extra.coins).toBe(0);
    stepCleaning(g, p, EMPTY_INPUT, 0.5); expect(g.oil).toHaveLength(0); expect(g.extra.coins).toBe(5);
  });
  it('movimento cancela limpeza sem retirar óleo nem dar bônus', () => {
    const g = createGame(LEVEL_1, 1); const p = g.players[0]; if (!p) throw Error('jogador');
    g.oil.push({ x: p.pos.x, z: p.pos.z, t: 30 });
    stepCleaning(g, p, { ...EMPTY_INPUT, interactPressed: true }, 0.5);
    stepCleaning(g, p, { ...EMPTY_INPUT, moveX: 1 }, 0.05);
    expect(p.cleaning).toBeNull(); expect(g.oil).toHaveLength(1); expect(g.oil[0]?.cleanProgress).toBe(0); expect(g.extra.coins).toBe(0);
  });
  it('cada poça admite um único jogador limpando', () => {
    const g = createGame(LEVEL_1, 2); const a = g.players[0]; const b = g.players[1]; if (!a || !b) throw Error('jogadores');
    b.pos = { ...a.pos }; g.oil.push({ x: a.pos.x, z: a.pos.z, t: 30 });
    stepCleaning(g, a, { ...EMPTY_INPUT, contextPressed: true }, 0.1);
    expect(stepCleaning(g, b, { ...EMPTY_INPUT, contextPressed: true }, 0.1)).toBe(false); expect(g.oil[0]?.cleaner).toBe(0);
  });
  it('caminhão não entra no almoxarifado nem nas casas', () => {
    expect(outdoorTruckPosition(12, 10)).toBe(false); expect(outdoorTruckPosition(29, 6)).toBe(false);
    expect(outdoorTruckPosition(23, 11)).toBe(true); expect(outdoorTruckPosition(7.5, 17)).toBe(true);
  });
  it('primeiro a entrar dirige, segundo vira carona e assume quando motorista sai', () => {
    const g = createGame(LEVEL_2, 2); const a = g.players[0]; const b = g.players[1]; if (!a || !b) throw Error('jogadores');
    a.pos = { x: 23, z: 12 }; b.pos = { x: 23, z: 12.5 };
    warehouseWorker(g, a, { ...EMPTY_INPUT, truckPressed: true }, 0.05);
    warehouseWorker(g, b, { ...EMPTY_INPUT, truckPressed: true }, 0.05);
    expect(g.logistics.truck.driver).toBe(0); expect(g.logistics.delivery.passenger).toBe(1);
    warehouseWorker(g, a, { ...EMPTY_INPUT, truckPressed: true }, 0.05);
    expect(g.logistics.truck.driver).toBe(1); expect(g.logistics.delivery.passenger).toBe(-1);
  });
  it('caçamba aceita seis caixas e bloqueia a sétima', () => {
    const g = createGame(LEVEL_2, 1); const p = g.players[0]; if (!p) throw Error('jogador');
    p.pos = { x: 23, z: 12.4 }; const d = g.logistics.delivery;
    for (let i = 0; i < 7; i++) {
      const o = d.orders[i]; if (!o) throw Error('caixa'); o.status = 'held'; o.owner = 0; d.held[0] = i;
      warehouseWorker(g, p, { ...EMPTY_INPUT, contextPressed: true }, 0.05);
    }
    expect(d.truckCargo).toHaveLength(6); expect(d.held[0]).toBe(6);
  });
  it('entrega na casa correta dá exatamente 50 TurnoCoins', () => {
    const g = createGame(LEVEL_2, 1); const p = g.players[0]; const o = g.logistics.delivery.orders[0]; if (!p || !o) throw Error('caixa');
    p.pos = { x: 24.5, z: 6 }; o.status = 'held'; o.color = 'azul'; o.deadline = 90; g.logistics.delivery.held[0] = 0;
    warehouseWorker(g, p, { ...EMPTY_INPUT, contextPressed: true }, 0.05);
    expect(g.extra.coins).toBe(50); expect(g.stats.delivered).toBe(1); expect(g.extra.workers[0]?.earnedCoins).toBe(50);
  });
  it('cor errada bloqueia entrega e respeita cooldown de três segundos', () => {
    const g = createGame(LEVEL_2, 1); const p = g.players[0]; const o = g.logistics.delivery.orders[0]; if (!p || !o) throw Error('caixa');
    p.pos = { x: 24.5, z: 6 }; o.status = 'held'; o.color = 'laranja'; g.logistics.delivery.held[0] = 0;
    warehouseWorker(g, p, { ...EMPTY_INPUT, contextPressed: true }, 0.05);
    g.time = 2.9; warehouseWorker(g, p, { ...EMPTY_INPUT, contextPressed: true }, 0.05);
    expect(g.extra.infractions).toBe(1); expect(o.status).toBe('held'); expect(g.extra.coins).toBe(0);
    g.time = 3; warehouseWorker(g, p, { ...EMPTY_INPUT, contextPressed: true }, 0.05); expect(g.extra.infractions).toBe(2);
  });
  it('AGV é liberado em 30% e as melhorias não passam para outra partida', () => {
    const g = createGame(LEVEL_2, 1); g.stats.delivered = 1; stepWarehouseRun(g, 0.05); expect(g.logistics.delivery.agvLevel).toBe(0);
    g.stats.delivered = 2; stepWarehouseRun(g, 0.05); expect(g.logistics.delivery.agvLevel).toBe(1);
    const p = g.players[0]; if (!p) throw Error('jogador'); p.pos = { x: 2, z: 12 }; g.extra.coins = 100;
    warehouseWorker(g, p, { ...EMPTY_INPUT, contextPressed: true }, 0.05); expect(g.logistics.delivery.agvLevel).toBe(2); expect(g.extra.coins).toBe(70);
    warehouseWorker(g, p, { ...EMPTY_INPUT, contextPressed: true }, 0.05); expect(g.logistics.delivery.agvLevel).toBe(3); expect(g.extra.coins).toBe(20);
    expect(createGame(LEVEL_2, 1).logistics.delivery.agvLevel).toBe(0);
  });
  it('AGV para diante de personagem sem empurrar e retoma após desobstrução', () => {
    const g = createGame(LEVEL_2, 1); const a = g.logistics.delivery.agvs[0]; const p = g.players[0]; if (!a || !p) throw Error('AGV');
    g.logistics.delivery.agvLevel = 1; a.waypoint = 1; p.pos = { x: 2.7, z: 5.8 };
    stepWarehouseRun(g, 0.05); expect(a.x).toBe(2); expect(a.stopped).toBe(true); expect(p.pos.x).toBe(2.7);
    p.pos = { x: 10, z: 11 }; stepWarehouseRun(g, 0.05); expect(a.x).toBeGreaterThan(2); expect(a.stopped).toBe(false);
  });
  it('fase 3 usa seis entregas por jogador e metas recalibradas sem empilhadeira', () => {
    expect(contractTarget(3, 1)).toBe(6); expect(contractTarget(3, 4)).toBe(24); expect(LEVEL_3.stars).toEqual([168, 420, 735]);
    const g = createGame(LEVEL_3, 1); g.phase = 'playing'; const p = g.players[0]; if (!p) throw Error('jogador');
    p.pos = { x: g.logistics.forklift.x, z: g.logistics.forklift.z }; step(g, 0.05, [{ ...EMPTY_INPUT, interactPressed: true }]);
    expect(g.logistics.workers[0]?.vehicle).toBeNull(); expect(g.logistics.forklift.driver).toBe(-1);
  });
  it('olhar para a direita aumenta yaw e olhar para baixo reduz pitch sem mudar sensibilidade', () => {
    const g = createGame(LEVEL_2, 1); g.phase = 'playing';
    step(g, 0.05, [{ ...EMPTY_INPUT, lookX: 100, lookY: 100 }]);
    expect(g.logistics.workers[0]?.yaw).toBe(0.25); expect(g.logistics.workers[0]?.pitch).toBe(-0.2);
  });
  it('AGV leva a carga, descarrega e dá 4 coins sem permitir repetir recompensa na mesma rota', () => {
    const g = createGame(LEVEL_2, 1); const p = g.players[0]; const c = g.logistics.cargo[0]; if (!p || !c) throw Error('carga');
    const d = g.logistics.delivery; d.agvLevel = 1; p.pos = { x: 2, z: 5.8 }; c.x = 2; c.z = 5.8;
    warehouseWorker(g, p, { ...EMPTY_INPUT, contextPressed: true }, 0.05);
    expect(c.holder?.type).toBe('agv'); p.pos = { x: 10, z: 11 };
    for (let i = 0; i < 160; i++) stepWarehouseRun(g, 0.05);
    expect(c.holder).toBeNull(); expect(c.agvCounted).toBe(1); expect(g.extra.coins).toBe(4); expect(g.stats.delivered).toBe(1);
    p.pos = { x: 2, z: 5.8 }; c.x = 2; c.z = 5.8;
    warehouseWorker(g, p, { ...EMPTY_INPUT, contextPressed: true }, 0.05); p.pos = { x: 10, z: 11 };
    for (let i = 0; i < 160; i++) stepWarehouseRun(g, 0.05);
    expect(g.extra.coins).toBe(4); expect(g.stats.delivered).toBe(1);
  });
});