import { mainMoveTokens } from "./pgn-repair";
import type { PlyCandidates } from "./beam-search";

/** Media jugadas con al menos una lectura no vacía devuelta por la IA para la planilla. */
export function readablePlies(plies: PlyCandidates[]): number {
  return (plies ?? []).filter((p) => Array.isArray(p) && p.some((c) => String(c ?? "").trim())).length;
}

/**
 * Cruza el PGN transcrito con el número de casillas leídas de la planilla:
 * - más casillas legibles que jugadas transcritas → partida incompleta (no se terminó de leer);
 * - más jugadas transcritas que lecturas → algunas jugadas podrían estar inventadas.
 * En modo fusión (PGN existente + contenido nuevo) los plies solo cubren lo nuevo,
 * así que la comparación no aplica: el llamador debe omitirla.
 */
export function consistencyWarnings(pgn: string, plies: PlyCandidates[]): string[] {
  const out: string[] = [];
  const read = readablePlies(plies);
  const moves = mainMoveTokens(pgn ?? "").length;
  if (read > moves + 1) out.push(`La partida parece incompleta: se leyeron ${read} casillas de la planilla pero el PGN solo transcribe ${moves} jugadas. Faltan filas por transcribir; compárala con la planilla.`);
  if (moves > read + 2) out.push(`El PGN transcribe ${moves} jugadas pero la planilla solo aportó ${read} lecturas: algunas jugadas podrían no estar escritas (posible invención). Compáralas con la planilla.`);
  return out;
}