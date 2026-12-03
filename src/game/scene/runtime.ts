import type { Game } from "../sim/game";

/** The live game for the current run. Scene components read it inside useFrame. */
export const runtime: { game: Game | null } = { game: null };

export { DOCK_COLORS, PLAYER_COLORS } from "../colors";
