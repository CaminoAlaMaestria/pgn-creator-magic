import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { insertAnalysis, lineText } from "@/lib/engine-pgn";

const H = `[Event "?"]\n[White "A"]\n[Black "B"]\n[Result "*"]\n\n`;

function loads(pgn: string) { const c = new Chess(); c.loadPgn(pgn); return c; }

describe("engine analysis into PGN", () => {
  it("numbers lines starting with black", () => {
    const fen = new Chess().move("e4") && "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
    expect(lineText(fen, ["c5", "Nf3"])).toBe("1... c5 2. Nf3");
  });

  it("adds several lines as variations of the next move", () => {
    const c = new Chess(); c.move("e4");
    const out = insertAnalysis(H + "1. e4 e5 2. Nf3 *", 1, c.fen(), [
      { score: "+0.30", sans: ["c5", "Nf3"] },
      { score: "+0.40", sans: ["e6"] },
    ]);
    expect(out).toContain("1. e4 e5 (1... c5 2. Nf3 { +0.30 }) (1... e6 { +0.40 }) 2. Nf3 *");
    expect(loads(out).history()).toEqual(["e4", "e5", "Nf3"]);
  });

  it("continues the main line with the best line at the end of the game", () => {
    const c = new Chess(); c.move("e4"); c.move("e5");
    const out = insertAnalysis(H + "1. e4 e5 *", 2, c.fen(), [
      { score: "+0.30", sans: ["Nf3", "Nc6"] },
      { score: "+0.20", sans: ["Bc4"] },
    ]);
    expect(loads(out).history()).toEqual(["e4", "e5", "Nf3", "Nc6"]);
    expect(out).toContain("(2. Bc4 { +0.20 })");
  });
});
