import { afterEach, describe, expect, it, vi } from "vitest";
import { Chess } from "chess.js";
import {
  analyzeLegendGame,
  classifyReviewCategories,
  classifyReviewMove,
  pliesToUndoLastPlayerTurn,
} from "@/lib/legend-review";
import { createEngine } from "@/lib/engine";

vi.mock("@/lib/engine", async (original) => ({
  ...(await original<typeof import("@/lib/engine")>()),
  createEngine: vi.fn(),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("review move classifications", () => {
  it("undoes a complete player turn, including an in-flight bot reply", () => {
    expect(pliesToUndoLastPlayerTurn(0)).toBe(0);
    expect(pliesToUndoLastPlayerTurn(1)).toBe(1);
    expect(pliesToUndoLastPlayerTurn(2)).toBe(2);
    expect(pliesToUndoLastPlayerTurn(5)).toBe(1);
    expect(pliesToUndoLastPlayerTurn(6)).toBe(2);
  });

  it("groups opening, tactical, strategic, and endgame moves for the phase summary", () => {
    const openingFen = new Chess().fen();
    const endgameFen = "4k3/8/8/8/8/8/8/4K3 w - - 0 1";
    const base = {
      beforeFen: openingFen,
      afterFen: openingFen,
      cpBefore: 0,
      cpAfter: 0,
    };
    expect(classifyReviewCategories({ ...base, ply: 4, san: "Nf3" })).toEqual(["opening"]);
    expect(
      classifyReviewCategories({
        ...base,
        ply: 24,
        san: "Bxh7+",
        captured: "p",
      }),
    ).toEqual(["tactics"]);
    expect(classifyReviewCategories({ ...base, ply: 24, san: "a3" })).toEqual(["strategy"]);
    expect(
      classifyReviewCategories({
        ply: 24,
        san: "Kf2",
        beforeFen: endgameFen,
        afterFen: endgameFen,
        cpBefore: 0,
        cpAfter: 0,
      }),
    ).toEqual(["endgame"]);
  });

  it("measures centipawn loss from the side-to-move perspective", () => {
    expect(classifyReviewMove(50, 10, "w")).toEqual({ lossCp: 40, quality: "good" });
    expect(classifyReviewMove(50, 10, "b")).toEqual({ lossCp: 0, quality: "excellent" });
    expect(classifyReviewMove(-80, 120, "b")).toEqual({ lossCp: 200, quality: "mistake" });
  });

  it("marks the engine's best move separately when it remains close to best", () => {
    expect(classifyReviewMove(80, 70, "w", true)).toEqual({ lossCp: 10, quality: "best" });
    expect(classifyReviewMove(80, -300, "w", true).quality).toBe("blunder");
  });
});

describe("on-demand PGN review", () => {
  it("uses one worker to evaluate each position and returns move-by-move summaries", async () => {
    let emit: (line: string) => void = () => {};
    const postMessage = vi.fn();
    const terminate = vi.fn();
    vi.mocked(createEngine).mockImplementation(async (_variant, onLine) => {
      emit = onLine;
      return { worker: { postMessage, terminate } as unknown as Worker, version: "19" };
    });

    const progress: Array<[number, number]> = [];
    const controller = new AbortController();
    const pending = analyzeLegendGame("1. e4 e5 *", controller.signal, (done, total) => {
      progress.push([done, total]);
    });
    await Promise.resolve();
    emit("uciok");
    emit("readyok");
    emit("info depth 8 score cp 10 pv e2e4");
    emit("bestmove e2e4");
    emit("info depth 8 score cp 20 pv g1f3");
    emit("bestmove g1f3");
    emit("info depth 8 score cp 10 pv b8c6");
    emit("bestmove b8c6");

    const review = await pending;
    expect(review.positions).toHaveLength(3);
    expect(review.moves.map((move) => move.san)).toEqual(["e4", "e5"]);
    expect(review.white.moves).toBe(1);
    expect(review.black.moves).toBe(1);
    expect(progress).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
    expect(postMessage).toHaveBeenCalledWith("setoption name MultiPV value 1");
    expect(postMessage).toHaveBeenCalledTimes(8);
    expect(terminate).toHaveBeenCalledOnce();
  });

  it("marks a checkmate result without asking Stockfish to search the terminal board", async () => {
    let emit: (line: string) => void = () => {};
    const postMessage = vi.fn();
    vi.mocked(createEngine).mockImplementation(async (_variant, onLine) => {
      emit = onLine;
      return {
        worker: { postMessage, terminate: vi.fn() } as unknown as Worker,
        version: "19",
      };
    });
    const pending = analyzeLegendGame("1. f3 e5 2. g4 Qh4# 0-1", new AbortController().signal);
    await Promise.resolve();
    emit("uciok");
    emit("readyok");
    for (let index = 0; index < 4; index++) {
      emit("info depth 8 score cp 0 pv a2a3");
      emit("bestmove a2a3");
    }
    const review = await pending;
    expect(review.positions).toHaveLength(5);
    expect(review.positions[4]).toMatchObject({ cp: -10000, mate: true });
    expect(
      postMessage.mock.calls.filter(([message]) => String(message).startsWith("position fen")),
    ).toHaveLength(4);
  });

  it("stops the engine and rejects when the review is cancelled", async () => {
    const terminate = vi.fn();
    vi.mocked(createEngine).mockResolvedValue({
      worker: { postMessage: vi.fn(), terminate } as unknown as Worker,
      version: "19",
    });
    const controller = new AbortController();
    const pending = analyzeLegendGame("1. e4 *", controller.signal);
    await Promise.resolve();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(terminate).toHaveBeenCalledOnce();
  });
});
