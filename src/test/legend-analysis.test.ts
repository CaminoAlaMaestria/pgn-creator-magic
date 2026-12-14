import { afterEach, describe, expect, it, vi } from "vitest";
import { assessDuelPosition } from "@/lib/legend-commentary";
import { createEngine } from "@/lib/engine";
vi.mock("@/lib/engine", async (original) => ({ ...await original<typeof import("@/lib/engine")>(), createEngine: vi.fn() }));
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });
const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
describe("bounded duel analysis", () => {
  it("uses depth 8 and stops the worker after returning both candidate scores", async () => {
    let emit: (line: string) => void = () => {};
    const postMessage = vi.fn(); const terminate = vi.fn();
    vi.mocked(createEngine).mockImplementation(async (_, onLine) => {
      emit = onLine; return { worker: { postMessage, terminate } as unknown as Worker, version: "19" };
    });
    const pending = assessDuelPosition(fen, new AbortController().signal);
    await Promise.resolve(); emit("uciok"); emit("readyok");
    expect(postMessage).toHaveBeenCalledWith("setoption name MultiPV value 2");
    expect(postMessage).toHaveBeenCalledWith("go depth 8");
    emit("info depth 8 multipv 1 score cp 30 pv e2e4");
    emit("info depth 8 multipv 2 score cp 10 pv d2d4");
    emit("bestmove e2e4");
    await expect(pending).resolves.toEqual({ cp: 30, bestMove: "e2e4", gap: 20, mate: false });
    expect(terminate).toHaveBeenCalledOnce();
  });
  it("does not hang when the worker stops responding", async () => {
    vi.useFakeTimers(); const terminate = vi.fn();
    vi.mocked(createEngine).mockResolvedValue({ worker: { terminate } as unknown as Worker, version: "19" });
    const pending = assessDuelPosition(fen, new AbortController().signal);
    await vi.advanceTimersByTimeAsync(10000);
    await expect(pending).resolves.toBeNull(); expect(terminate).toHaveBeenCalledOnce();
  });
  it("cancels analysis when the position changes", async () => {
    const terminate = vi.fn(); const controller = new AbortController();
    vi.mocked(createEngine).mockResolvedValue({ worker: { terminate } as unknown as Worker, version: "19" });
    const pending = assessDuelPosition(fen, controller.signal);
    await Promise.resolve(); controller.abort();
    await expect(pending).resolves.toBeNull(); expect(terminate).toHaveBeenCalledOnce();
  });
  it("handles load failures without stopping the duel", async () => {
    vi.mocked(createEngine).mockRejectedValue(new Error("offline"));
    await expect(assessDuelPosition(fen, new AbortController().signal)).resolves.toBeNull();
  });
});
