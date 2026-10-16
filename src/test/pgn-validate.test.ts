import { describe, it, expect } from "vitest";
import { validatePgn } from "@/lib/pgn-validate";

const game = (fen: string, moves: string) =>
  `[Event "?"]\n[Site "?"]\n[Date "?"]\n[Round "?"]\n[White "?"]\n[Black "?"]\n[Result "1-0"]\n[SetUp "1"]\n[FEN "${fen}"]\n\n${moves} 1-0`;

describe("validatePgn", () => {
  it("accepts the correct back-rank mate", () => {
    expect(validatePgn(game("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", "1. Rd8#"))).toEqual([]);
  });
  it("flags a claimed mate that is only check (king misplaced on f8)", () => {
    expect(validatePgn(game("5k2/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", "1. Rd8#")).length).toBe(1);
  });
  it("flags an illegal move", () => {
    expect(validatePgn(game("5k2/5ppp/8/8/8/5PPP/2R2K2/8 w - - 0 1", "1. Rd7")).length).toBe(1);
  });
});
