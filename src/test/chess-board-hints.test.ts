import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { legalTargetsForSquare } from "@/lib/chess-board-hints";

describe("legal destination hints for shared chess boards", () => {
  it("returns every legal destination for the selected side-to-move piece", () => {
    expect(legalTargetsForSquare(new Chess().fen(), "e2").sort()).toEqual(["e3", "e4"]);
  });

  it("does not show destinations for an empty square or the opponent's piece", () => {
    const start = new Chess().fen();
    expect(legalTargetsForSquare(start, "e4")).toEqual([]);
    expect(legalTargetsForSquare(start, "e7")).toEqual([]);
  });

  it("returns no destinations for an invalid FEN or square instead of breaking the board", () => {
    expect(legalTargetsForSquare("not a fen", "e2")).toEqual([]);
    expect(legalTargetsForSquare(new Chess().fen(), "z9")).toEqual([]);
  });
});
