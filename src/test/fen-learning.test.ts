import { describe, it, expect, beforeEach } from "vitest";
import { fenDiff, recordCorrection, correctionsPrompt } from "@/lib/fen-learning";

describe("fen learning", () => {
  beforeEach(() => localStorage.clear());
  it("detects moved king f8 -> g8", () => {
    const d = fenDiff("5k2/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1");
    expect(d).toEqual(["f8: la IA leyó rey negro, era vacía", "g8: la IA leyó vacía, era rey negro"]);
  });
  it("does not record identical FEN", () => {
    expect(recordCorrection("x", "8/8/8/8/8/8/8/K6k w - - 0 1", "8/8/8/8/8/8/8/K6k w - - 0 1")).toBe(0);
    expect(correctionsPrompt("x")).toBe("");
  });
  it("same-source corrections come first", () => {
    recordCorrection("libro:A", "k7/8/8/8/8/8/8/K7 w - - 0 1", "1k6/8/8/8/8/8/8/K7 w - - 0 1");
    recordCorrection("otro", "k7/8/8/8/8/8/8/K7 w - - 0 1", "k7/8/8/8/8/8/8/1K6 w - - 0 1");
    expect(correctionsPrompt("libro:A").split("\n")[1]).toContain("(misma fuente)");
  });
});
