import type { DataConnection, Peer } from 'peerjs';
import type { Game } from './sim/game';
import { EMPTY_INPUT, type PlayerInput } from './sim/types';
import { useUI } from './store';

let peer: Peer | undefined;
let connection: DataConnection | undefined;
let remote: PlayerInput = { ...EMPTY_INPUT };
let snapshot: Record<string, unknown> | undefined;
let remoteAt = 0;
let lastSend = 0;
let pendingEvents: Game["events"] = [];
let role: 'host' | 'guest' | undefined;
let generation = 0;
const CODE_PREFIX = 'turno-caotico-';
const setStatus = (status: string, connected = false) => useUI.setState({ onlineStatus: status, onlineConnected: connected });
export function disconnectRoom() {
  generation++; connection?.close(); peer?.destroy(); peer = undefined; connection = undefined; role = undefined;
  snapshot = undefined; remote = { ...EMPTY_INPUT }; pendingEvents = [];
  useUI.setState({ onlineRole: null, onlineCode: '', onlineConnected: false, onlineStatus: '' });
}
function bind(c: DataConnection, side: 'host' | 'guest') {
  connection = c; role = side;
  const timer = setTimeout(() => { if (!c.open) { c.close(); setStatus('Não foi possível conectar. Confira o código e tente novamente.'); } }, 15000);
  c.on('open', () => {
    clearTimeout(timer); setStatus('Lumi e Beni conectados', true);
    c.send({ type: 'name', name: useUI.getState().progress.names[side === 'host' ? 0 : 1] });
    useUI.getState().setPlayers(2);
  });
  c.on('data', (raw) => {
    if (!raw || typeof raw !== 'object') return;
    const msg = raw as Record<string, unknown>;
    if (msg['type'] === 'input' && side === 'host' && msg['input'] && typeof msg['input'] === 'object') {
      const i = msg['input'] as PlayerInput;
      const clamp = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0;
      remote = { moveX: clamp(i.moveX), moveZ: clamp(i.moveZ), pick: remote.pick || i.pick === true, dash: remote.dash || i.dash === true, interact: i.interact === true, interactPressed: remote.interactPressed || i.interactPressed === true, lookX: clamp(i.lookX), lookY: clamp(i.lookY), forkUp: i.forkUp === true, forkDown: i.forkDown === true, contextPressed: remote.contextPressed || i.contextPressed === true, truckPressed: remote.truckPressed || i.truckPressed === true }; remoteAt = performance.now();
    }
    if (msg['type'] === 'snapshot' && side === 'guest' && msg['game'] && typeof msg['game'] === 'object') snapshot = msg['game'] as Record<string, unknown>;
    if (msg['type'] === 'name' && typeof msg['name'] === 'string') useUI.getState().setPlayerName(side === 'host' ? 1 : 0, msg['name']);
    if (msg['type'] === 'start' && side === 'guest' && typeof msg['level'] === 'number') {
      useUI.setState({ selectedLevel: Math.max(0, Math.min(2, msg['level'])) }); useUI.getState().start();
    }
    if (msg['type'] === 'pause' && typeof msg['paused'] === 'boolean') useUI.setState({ paused: msg['paused'] });
    if (msg['type'] === 'restart' && side === 'host') useUI.getState().start();
    if (msg['type'] === 'name-update' && typeof msg['name'] === 'string') useUI.getState().setPlayerName(side === 'host' ? 1 : 0, msg['name']);
    if (msg['type'] === 'menu') useUI.setState({ screen: 'menu', paused: false, tutorial: false });
  });
  c.on('close', () => { clearTimeout(timer); remote = { ...EMPTY_INPUT }; setStatus('Conexão encerrada. Volte ao menu para jogar localmente.'); useUI.setState({ paused: true }); });
  c.on('error', () => setStatus('Falha na conexão da sala.'));
}
export async function openRoom(joinCode?: string) {
  disconnectRoom(); const ticket = generation;
  setStatus(joinCode ? 'Entrando na sala…' : 'Criando sala…');
  try {
    const { default: PeerClass } = await import('peerjs');
    if (ticket !== generation) return;
    role = joinCode ? 'guest' : 'host';
    const code = joinCode ? joinCode.trim().toUpperCase() : Array.from(crypto.getRandomValues(new Uint8Array(5)), n => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('');
    if (!/^[A-Z2-9]{5}$/.test(code)) { setStatus('Digite um código de 5 caracteres.'); return; }
    peer = joinCode ? new PeerClass() : new PeerClass(CODE_PREFIX + code);
    useUI.setState({ onlineRole: role, onlineCode: code });
    peer.on('open', () => {
      if (joinCode && peer) bind(peer.connect(CODE_PREFIX + code, { reliable: true }), 'guest');
      else setStatus('Aguardando Beni entrar…');
    });
    peer.on('connection', c => { if (connection) { c.close(); return; } bind(c, 'host'); });
    peer.on('error', () => setStatus('Sala indisponível. Confira sua conexão e tente novamente.'));
  } catch { setStatus('Não foi possível abrir a sala online. O modo local continua disponível.'); }
}
export function sendRoom(type: string, data: Record<string, unknown> = {}) { if (connection?.open) connection.send({ type, ...data }); }
export function networkFrame(game: Game, inputs: PlayerInput[], dt: number): boolean {
  if (!role || !connection?.open) return false;
  if (role === 'guest') {
    sendRoom('input', { input: inputs[0] ?? EMPTY_INPUT });
    if (snapshot) {
      const { items, events, tiles, extra, ...state } = snapshot;
      Object.assign(game, state);
      if (Array.isArray(tiles)) tiles.forEach((t, i) => { const old = game.tiles[i]; if (old) Object.assign(old, t); });
      if (extra && typeof extra === "object") {
        const next = extra as Game["extra"];
        next.zones.forEach((z, i) => { const old = game.extra.zones[i]; if (old) Object.assign(old, z); });
        next.docks.forEach((d, i) => { const old = game.extra.docks[i]; if (old) Object.assign(old, d); });
        Object.assign(game.extra, { ...next, zones: game.extra.zones, docks: game.extra.docks });
      }
      if (Array.isArray(items)) game.items = new Map(items);
      if (Array.isArray(events)) game.events.push(...events);
      snapshot = undefined;
    }
    return true;
  }
  if (performance.now() - remoteAt > 500) remote = { ...EMPTY_INPUT };
  inputs[1] = { ...remote }; remote.pick = false; remote.dash = false; remote.interactPressed = false; remote.contextPressed = false; remote.truckPressed = false;
  lastSend += dt;
  return false;
}
export function broadcastGame(game: Game) {
  if (role !== 'host' || !connection?.open) return;
  pendingEvents.push(...game.events);
  if (lastSend < 0.05) return;
  lastSend = 0;
  const { rng, ...state } = game;
  void rng;
  sendRoom('snapshot', { game: { ...state, items: [...game.items.entries()], events: pendingEvents } });
  pendingEvents = [];
}