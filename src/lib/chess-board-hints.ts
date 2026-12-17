import { Chess, type Square } from "chess.js";

/** Returns legal destination squares for the side to move, or an empty list for invalid input. */
export function legalTargetsForSquare(fen: string, square: string): string[] {
  try {
    const game = new Chess(fen);
    return game.moves({ square: square as Square, verbose: true }).map((move) => move.to);
  } catch {
    return [];
  }
}
