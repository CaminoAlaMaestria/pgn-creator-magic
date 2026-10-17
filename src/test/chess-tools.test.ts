import { describe, expect, it } from "vitest";
import { performance, ratingChange, pawnStructure, playLine } from "@/lib/chess-tools";
import { Chess } from "chess.js";
describe("chess tools", () => {
  it("win against equal opponent with K=20 gives +10", () => { expect(ratingChange(1800, 20, [{ opp: 1800, score: 1 }])).toBeCloseTo(10); });
  it("perfect score gives +800 performance", () => { expect(performance([{ opp: 2000, score: 1 }])).toBe(2800); });
  it("detects isolated d-pawn", () => { expect(pawnStructure("4k3/pp3ppp/8/8/3P4/8/PP3PPP/4K3 w - - 0 1").names[0]?.name).toContain("aislado"); });
  it("plays Spanish notation lines", () => { expect(playLine("1.e4 e5 2.Cf3 Cc6 3.Ab5", new Chess().fen())).toHaveLength(5); });
});
