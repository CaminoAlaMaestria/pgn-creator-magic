import { Chess, validateFen } from "chess.js";

/** Splits a multi-game PGN into games (each starting at its tag section). */
function splitGames(pgn: string): string[] {
  return pgn
    .split(/\n\s*\n(?=\s*\[)/)
    .map((g) => g.trim())
    .filter(Boolean);
}

function mainLineTokens(movetext: string): string[] {
  let s = movetext.replace(/\{[^}]*\}/g, " ").replace(/;[^\n]*/g, " ");
  let prev = "";
  while (prev !== s) {
    prev = s;
    s = s.replace(/\([^()]*\)/g, " ");
  }
  return s
    .split(/\s+/)
    .map((t) => t.replace(/^\d+\.(\.\.)?/, ""))
    .filter((t) => /^([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?|O-O(-O)?)[+#]?[!?]*$/.test(t));
}

/** Returns a list of problems (in Spanish) found in the PGN; empty = OK. */
export function validatePgn(pgn: string): string[] {
  const problems: string[] = [];
  splitGames(pgn).forEach((game, gi) => {
    const n = gi + 1;
    const fen = /\[FEN\s+"([^"]+)"\]/.exec(game)?.[1];
    if (fen) {
      const v = validateFen(fen);
      if (!v.ok) problems.push(`Partida ${n}: FEN inválido "${fen}" (${v.error}).`);
      const board = fen.split(" ")[0] ?? "";
      const k = (board.match(/K/g) || []).length;
      const bk = (board.match(/k/g) || []).length;
      if (k !== 1 || bk !== 1) problems.push(`Partida ${n}: posición ilegal (no hay exactamente un rey de cada color); se mantiene tal cual.`);
      if (!v.ok || k !== 1 || bk !== 1) return;
    }
    const chess = new Chess();
    try {
      chess.loadPgn(game);
    } catch (e) {
      problems.push(`Partida ${n}: ${(e as Error).message}. Revisa la posición del FEN y las jugadas.`);
      return;
    }
    const movetext = game.replace(/\[[^\]]*\]/g, " ");
    const tokens = mainLineTokens(movetext);
    const hist = chess.history();
    tokens.forEach((t, i) => {
      const real = hist[i];
      if (!real) return;
      const claimsMate = t.replace(/[!?]+$/, "").endsWith("#");
      const isMate = real.endsWith("#");
      if (claimsMate && !isMate)
        problems.push(
          `Partida ${n}: la jugada ${t} se indica como mate pero en la posición del FEN solo es ${real}. Probablemente una pieza (a menudo el rey) está en la columna o fila equivocada: vuelve a leer el diagrama casilla por casilla.`,
        );
    });
  });
  return problems;
}
