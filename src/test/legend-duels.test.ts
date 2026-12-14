import { describe, expect, it, afterEach, vi } from "vitest";
import { Chess } from "chess.js";
import { LEGENDS, applyResult, isLegendUnlocked, loadProgress, saveProgress } from "@/lib/legends";
import { appendGameToDatabase, loadDatabases, saveDatabases } from "@/lib/pgn-databases";
import { classifyDuelMove, defeatComment, duelComment, imminentThreat, shouldAnnounceDuelComment, type DuelAssessment } from "@/lib/legend-commentary";

const baseline: DuelAssessment = { cp: 100, bestMove: "e2e4", gap: 150, mate: false };
afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
describe("era progression", () => {
  it("opens exactly the first rival of every era", () => {
    const p = { unlocked: 1, record: {} };
    expect(LEGENDS.filter((l) => isLegendUnlocked(p, l.n)).map((l) => l.n)).toEqual([1, 11, 21, 31]);
  });
  it.each([1, 11, 21, 31])("winning level %i opens only the next rival", (n) => {
    const p = applyResult({ unlocked: 1, record: {} }, n, "w");
    expect(isLegendUnlocked(p, n + 1)).toBe(true);
    expect(isLegendUnlocked(p, n + 2)).toBe(false);
    expect(isLegendUnlocked(p, 9)).toBe(false);
  });
  it.each(["l", "d"] as const)("a %s does not advance", (res) => {
    expect(isLegendUnlocked(applyResult({ unlocked: 1, record: {} }, 31, res), 32)).toBe(false);
  });
  it("keeps legacy progress and wins through reloads", () => {
    saveProgress(applyResult({ unlocked: 17, record: {} }, 31, "w"));
    const p = loadProgress();
    expect(isLegendUnlocked(p, 17)).toBe(true);
    expect(isLegendUnlocked(p, 32)).toBe(true);
    expect(isLegendUnlocked(p, 33)).toBe(false);
  });
  it("finishing an era does not globally skip other rivals", () => {
    const p = applyResult({ unlocked: 10, record: {} }, 10, "w");
    expect(p.unlocked).toBe(10);
    expect(isLegendUnlocked(p, 11)).toBe(true);
    expect(isLegendUnlocked(p, 12)).toBe(false);
    expect(isLegendUnlocked(p, 41)).toBe(false);
  });
});
describe("duel PGN saves", () => {
  it("appends a playable game without replacing the original or another base", () => {
    const original = new Chess(); original.move("d4");
    const duel = new Chess(); duel.header("Event", "Duelo de leyendas", "Black", "Boris Spassky"); duel.move("e4"); duel.move("e5");
    const dbs = [{ id: "a", name: "Mis partidas", pgn: original.pgn(), updated: 1 }, { id: "b", name: "Otra", pgn: "", updated: 1 }];
    saveDatabases(appendGameToDatabase(dbs, "a", duel.pgn()));
    const loaded = loadDatabases();
    expect(loaded[0]?.pgn).toBe(original.pgn() + "\n\n" + duel.pgn());
    expect(loaded[1]).toEqual(dbs[1]);
    const replay = new Chess(); replay.loadPgn(duel.pgn());
    expect(replay.history()).toEqual(["e4", "e5"]);
  });
  it("allows saving to an empty new base", () => {
    const pgn = new Chess().pgn();
    expect(appendGameToDatabase([{ id: "a", name: "Nueva", pgn: "", updated: 1 }], "a", pgn)[0]?.pgn).toBe(pgn.trim());
  });
  it("rejects missing destinations and empty games", () => {
    expect(() => appendGameToDatabase([], "missing", "1. e4 *")).toThrow("ya no existe");
    expect(() => appendGameToDatabase([], "missing", " ")).toThrow("vacía");
  });
  it("surfaces storage failures rather than reporting a save", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("QuotaExceededError"); });
    expect(() => saveDatabases([])).toThrow("No queda espacio");
  });
});
describe("spoken move reactions", () => {
  it.each(["good", "excellent"] as const)("spaces %s praise by five player moves and thirty seconds", (event) => {
    const last = { ply: 3, at: 1000 };
    expect(shouldAnnounceDuelComment(event, 12, 31000, last)).toBe(false);
    expect(shouldAnnounceDuelComment(event, 13, 30999, last)).toBe(false);
    expect(shouldAnnounceDuelComment(event, 13, 31000, last)).toBe(true);
  });
  it.each(["blunder", "threat", "check"] as const)("keeps %s warnings from repeating continuously", (event) => {
    const last = { ply: 3, at: 1000 };
    expect(shouldAnnounceDuelComment(event, 4, 9000, last)).toBe(false);
    expect(shouldAnnounceDuelComment(event, 5, 8999, last)).toBe(false);
    expect(shouldAnnounceDuelComment(event, 5, 9000, last)).toBe(true);
  });
  it("identifies a serious loss of 2.5 pawns", () => {
    expect(classifyDuelMove(baseline, { ...baseline, cp: -150 }, "e2e4")).toBe("blunder");
  });
  it("distinguishes an excellent best move from a good best move", () => {
    expect(classifyDuelMove(baseline, { ...baseline, cp: 90 }, "e2e4")).toBe("excellent");
    expect(classifyDuelMove({ ...baseline, gap: 10 }, { ...baseline, cp: 80 }, "e2e4")).toBe("good");
    expect(classifyDuelMove(baseline, { ...baseline, cp: 80 }, "d2d4")).toBe("good");
    expect(classifyDuelMove(baseline, { ...baseline, cp: 50 }, "a2a3")).toBeNull();
  });
  it("warns about imminent black mate but not a white attack", () => {
    const g = new Chess(); ["f3", "e5", "g4"].forEach((m) => g.move(m));
    expect(imminentThreat(g.fen(), { cp: -10000, bestMove: "d8h4", mate: true, gap: 0 })).toBe(true);
    expect(imminentThreat(new Chess().fen(), { ...baseline, mate: true })).toBe(false);
  });
  it("warns about a major piece capture but not a routine pawn capture", () => {
    const fen = "4k3/8/8/8/8/q7/R7/4K3 b - - 0 1";
    expect(imminentThreat(fen, { ...baseline, cp: -500, bestMove: "a3a2" })).toBe(true);
    expect(imminentThreat(fen.replace("R7", "P7"), { ...baseline, cp: -500, bestMove: "a3a2" })).toBe(false);
  });
  it("relates the defeated character's own phrase to the game", () => {
    const rival = LEGENDS[0]!;
    expect(defeatComment(rival)).toContain(rival.quote);
    expect(defeatComment(rival)).toContain("tablero");
    expect(duelComment(rival, "excellent")).toContain("lienzo");
  });
});
