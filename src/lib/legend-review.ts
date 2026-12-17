import { Chess } from "chess.js";
import { createEngine, parseInfo, type EngineLine } from "./engine";

export const REVIEW_DEPTH = 8;

export type ReviewQuality = "best" | "excellent" | "good" | "inaccuracy" | "mistake" | "blunder";
export type ReviewCategory = "opening" | "tactics" | "strategy" | "endgame";
export type ReviewPosition = {
  cp: number;
  score: string;
  bestMove: string;
  mate: boolean;
};
export type ReviewMove = {
  ply: number;
  color: "w" | "b";
  san: string;
  uci: string;
  cpBefore: number;
  cpAfter: number;
  lossCp: number;
  quality: ReviewQuality;
  categories: ReviewCategory[];
};
export type ReviewSideSummary = {
  counts: Record<ReviewQuality, number>;
  averageLossCp: number;
  moves: number;
};
export type LegendGameReview = {
  depth: number;
  positions: ReviewPosition[];
  moves: ReviewMove[];
  white: ReviewSideSummary;
  black: ReviewSideSummary;
};

const QUALITY_ORDER: ReviewQuality[] = [
  "best",
  "excellent",
  "good",
  "inaccuracy",
  "mistake",
  "blunder",
];

function emptyCounts(): Record<ReviewQuality, number> {
  return { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
}

function evaluationValue(position: ReviewPosition): number {
  const mate = position.score.match(/^M(-?\d+)$/);
  if (!mate) return position.cp;
  const distance = Number(mate[1]);
  return Math.sign(distance) * (10000 - Math.abs(distance) * 50);
}

export function pliesToUndoLastPlayerTurn(plyCount: number) {
  if (!Number.isInteger(plyCount) || plyCount <= 0) return 0;
  // A pending bot reply means the player's move is the only ply to retract.
  // After a bot reply, retract both that reply and the player's move.
  return plyCount % 2 === 1 ? 1 : Math.min(2, plyCount);
}

function isEndgamePosition(fen: string) {
  const pieces = new Chess(fen)
    .board()
    .flat()
    .filter((piece) => piece !== null);
  const queens = pieces.filter((piece) => piece.type === "q").length;
  return queens === 0 || pieces.length <= 10;
}

export function classifyReviewCategories({
  ply,
  san,
  captured,
  promotion,
  beforeFen,
  afterFen,
  cpBefore,
  cpAfter,
}: {
  ply: number;
  san: string;
  captured?: string | undefined;
  promotion?: string | undefined;
  beforeFen: string;
  afterFen: string;
  cpBefore: number;
  cpAfter: number;
}): ReviewCategory[] {
  const endgame = isEndgamePosition(beforeFen) || isEndgamePosition(afterFen);
  const opening = !endgame && Math.ceil(ply / 2) <= 10;
  const tactics =
    Boolean(captured || promotion) || /[+#]$/.test(san) || Math.abs(cpAfter - cpBefore) >= 100;
  const categories: ReviewCategory[] = [];
  if (opening) categories.push("opening");
  if (tactics) categories.push("tactics");
  if (endgame) categories.push("endgame");
  if (!opening && !endgame && !tactics) categories.push("strategy");
  return categories;
}

export function classifyReviewMove(
  cpBefore: number,
  cpAfter: number,
  color: "w" | "b",
  playedBestMove = false,
): { lossCp: number; quality: ReviewQuality } {
  const rawLoss = color === "w" ? cpBefore - cpAfter : cpAfter - cpBefore;
  const lossCp = Math.max(0, Math.round(rawLoss));
  if (playedBestMove && lossCp <= 35) return { lossCp, quality: "best" };
  if (lossCp <= 15) return { lossCp, quality: "excellent" };
  if (lossCp <= 40) return { lossCp, quality: "good" };
  if (lossCp <= 90) return { lossCp, quality: "inaccuracy" };
  if (lossCp <= 250) return { lossCp, quality: "mistake" };
  return { lossCp, quality: "blunder" };
}

function summarize(moves: ReviewMove[], color: "w" | "b"): ReviewSideSummary {
  const ownMoves = moves.filter((move) => move.color === color);
  const counts = emptyCounts();
  for (const move of ownMoves) counts[move.quality] += 1;
  const totalLoss = ownMoves.reduce((sum, move) => sum + move.lossCp, 0);
  return {
    counts,
    averageLossCp: ownMoves.length ? Math.round(totalLoss / ownMoves.length) : 0,
    moves: ownMoves.length,
  };
}

function abortError() {
  return new DOMException("Análisis cancelado", "AbortError");
}

async function evaluatePositions(
  fens: string[],
  signal: AbortSignal,
  onProgress: (completed: number, total: number) => void,
  depth: number,
  progressTotal = fens.length,
): Promise<ReviewPosition[]> {
  if (signal.aborted) throw abortError();

  return new Promise((resolve, reject) => {
    let worker: Worker | undefined;
    let done = false;
    let index = -1;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let latestInfo: EngineLine | null = null;
    const queuedLines: string[] = [];
    const positions: ReviewPosition[] = [];

    const finish = (error?: Error) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      worker?.terminate();
      if (error) reject(error);
      else resolve(positions);
    };
    const abort = () => finish(abortError());

    const startPosition = (nextIndex: number) => {
      if (done || !worker) return;
      index = nextIndex;
      latestInfo = null;
      const fen = fens[index];
      if (!fen) {
        finish(new Error("No se pudo reconstruir una posición de la partida."));
        return;
      }
      worker.postMessage(`position fen ${fen}`);
      worker.postMessage(`go depth ${depth}`);
      timer = setTimeout(
        () =>
          finish(
            new Error("El análisis tardó demasiado en esta posición. Puedes intentarlo de nuevo."),
          ),
        20000,
      );
    };

    const handleLine = (line: string) => {
      if (done || !worker) return;
      if (line === "uciok") {
        worker.postMessage("setoption name MultiPV value 1");
        worker.postMessage("isready");
        return;
      }
      if (line === "readyok") {
        if (index < 0) startPosition(0);
        return;
      }
      if (index < 0) return;

      const info = parseInfo(line, fens[index]!);
      if (info) latestInfo = info;

      if (line.startsWith("bestmove ")) {
        if (timer) clearTimeout(timer);
        timer = undefined;
        if (!latestInfo) {
          finish(new Error("El motor no devolvió una valoración para una posición."));
          return;
        }
        const bestMove = line.split(/\s+/)[1] ?? "";
        positions.push({
          cp: latestInfo.cp,
          score: latestInfo.score,
          bestMove: bestMove === "(none)" ? "" : bestMove,
          mate: latestInfo.score.startsWith("M"),
        });
        try {
          onProgress(positions.length, progressTotal);
        } catch {
          // A UI progress callback must not interrupt the engine worker.
        }
        if (positions.length === fens.length) finish();
        else startPosition(positions.length);
      }
    };

    const onLine = (line: string) => {
      if (!worker) {
        queuedLines.push(line);
        return;
      }
      handleLine(line);
    };

    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) {
      abort();
      return;
    }

    void createEngine("lite-single", onLine)
      .then(({ worker: engineWorker }) => {
        if (done) {
          engineWorker.terminate();
          return;
        }
        worker = engineWorker;
        worker.onerror = () =>
          finish(new Error("No se pudo ejecutar Stockfish para analizar la partida."));
        const pending = queuedLines.splice(0);
        for (const line of pending) handleLine(line);
      })
      .catch(() =>
        finish(
          new Error("No se pudo cargar Stockfish. Comprueba la conexión e inténtalo de nuevo."),
        ),
      );
  });
}

export async function analyzeLegendGame(
  pgn: string,
  signal: AbortSignal,
  onProgress: (completed: number, total: number) => void = () => {},
  depth = REVIEW_DEPTH,
): Promise<LegendGameReview> {
  if (!pgn.trim()) throw new Error("La partida no contiene un PGN válido.");
  const parsed = new Chess();
  try {
    parsed.loadPgn(pgn);
  } catch {
    throw new Error("No se pudo leer el PGN de esta partida.");
  }

  const historicalMoves = parsed.history({ verbose: true });
  const initialFen = historicalMoves[0]?.before ?? new Chess().fen();
  const fens = [initialFen, ...historicalMoves.map((move) => move.after)];
  const terminalMate = parsed.isCheckmate();
  const terminalDraw = !terminalMate && parsed.isDraw();
  const engineFens = terminalMate || terminalDraw ? fens.slice(0, -1) : fens;
  const positions = engineFens.length
    ? await evaluatePositions(engineFens, signal, onProgress, depth, fens.length)
    : [];
  if (signal.aborted) throw abortError();
  if (terminalMate) {
    const whiteWins = parsed.turn() === "b";
    positions.push({
      cp: whiteWins ? 10000 : -10000,
      score: whiteWins ? "M1" : "M-1",
      bestMove: "",
      mate: true,
    });
    onProgress(positions.length, fens.length);
  } else if (terminalDraw) {
    positions.push({ cp: 0, score: "0.00", bestMove: "", mate: false });
    onProgress(positions.length, fens.length);
  }

  const moves: ReviewMove[] = historicalMoves.map((move, index) => {
    const before = positions[index]!;
    const after = positions[index + 1]!;
    const uci = `${move.from}${move.to}${move.promotion ?? ""}`;
    const beforeValue = evaluationValue(before);
    const afterValue = evaluationValue(after);
    const classification = classifyReviewMove(
      beforeValue,
      afterValue,
      move.color,
      before.bestMove === uci,
    );
    return {
      ply: index + 1,
      color: move.color,
      san: move.san,
      uci,
      cpBefore: before.cp,
      cpAfter: after.cp,
      ...classification,
      categories: classifyReviewCategories({
        ply: index + 1,
        san: move.san,
        captured: move.captured,
        promotion: move.promotion,
        beforeFen: move.before,
        afterFen: move.after,
        cpBefore: beforeValue,
        cpAfter: afterValue,
      }),
    };
  });

  // Keep the order explicit so the UI can render a stable legend and totals.
  const white = summarize(moves, "w");
  const black = summarize(moves, "b");
  for (const quality of QUALITY_ORDER) {
    white.counts[quality] = white.counts[quality] ?? 0;
    black.counts[quality] = black.counts[quality] ?? 0;
  }
  return { depth, positions, moves, white, black };
}
