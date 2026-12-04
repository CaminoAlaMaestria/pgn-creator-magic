import { describe, expect, it } from "vitest";
import { beamSearch, lineToMovetext, normalizeMove, matchPoints } from "@/lib/beam-search";

describe("normalizeMove", () => {
  it("maps Spanish piece letters to English", () => {
    expect(normalizeMove("Cf3", "es")).toEqual(["Nf3"]);
    expect(normalizeMove("Axc4", "es")).toEqual(["Bc4"]);
    expect(normalizeMove("Td1", "es")).toEqual(["Rd1"]);
    expect(normalizeMove("Dh5+", "es")).toEqual(["Qh5"]);
    expect(normalizeMove("Re2", "es")).toEqual(["Ke2"]);
  });
  it("keeps lowercase a as a pawn file, not Alfil", () => {
    expect(normalizeMove("axb5", "es")).toEqual(["ab5"]);
  });
  it("tries both Rey and Torre for R when language is unknown", () => {
    expect(normalizeMove("Re1", "auto").sort()).toEqual(["Ke1", "Re1"]);
  });
});

describe("matchPoints", () => {
  it("gives 100/75/50 for exact candidate 1/2/3", () => {
    expect(matchPoints("Nf3", ["Cf3"], "es").points).toBe(100);
    expect(matchPoints("Nf3", ["Cg3", "Cf3"], "es").points).toBe(75);
    expect(matchPoints("Nf3", ["x", "y", "Cf3"], "es").points).toBe(50);
  });
  it("gives 20-40 for a visual confusion (Gf3 written for Cf3)", () => {
    const p = matchPoints("Nf3", ["Gf3"], "es").points;
    expect(p).toBeGreaterThanOrEqual(20);
    expect(p).toBeLessThanOrEqual(40);
  });
  it("in strict mode (0.9) a non-confusable substitution scores nothing but a confusion still matches", () => {
    // h6 leído como f6 no debe puntuar: no es una confusión manuscrita conocida.
    expect(matchPoints("f6", ["h6"], "es", 0.9).points).toBe(0);
    // c/e sí son confusión tipográfica manuscrita: debe puntuar.
    expect(matchPoints("c3", ["e3"], "es", 0.9).points).toBeGreaterThan(0);
  });
});

describe("beamSearch", () => {
  it("recovers from a legal-but-wrong early reading that blocks later moves", async () => {
    // Real game: 1.e4 e5 2.Nf3 Nc6 3.Bb5 a6 4.Ba4. OCR candidate 1 at ply 3 is "Cc3" (legal) instead of Cf3;
    // with Nc3 the later "Ab5" is still legal but 4.Aa4 after a6 stays legal too, so we break it with Ce5 later:
    const plies = [["e4"], ["e5"], ["Cc3", "Cf3"], ["Cc6"], ["Ab5"], ["a6"], ["Axc6"], ["dxc6"], ["Cxe5"]];
    const [best] = await beamSearch(plies, { lang: "es" });
    expect(best!.moves.map((m) => m.san)).toEqual(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Bxc6", "dxc6", "Nxe5"]);
    expect(best!.moves[2]!.corrected).toBe(true);
  });
  it("penalises a reading that hangs material by more than 2.5 pawns when the engine says so", async () => {
    // "Dg5" is not legal: fuzzy reads Qh5 or Qg4 equally. Qh5 hangs material per the engine, so Qg4 wins.
    const plies = [["e4"], ["e5"], ["Dg5"]];
    const evaluate = async (fen: string) => (fen.split(" ")[0]!.includes("4p2Q") ? -400 : 0);
    expect((await beamSearch(plies, { lang: "es", evaluate }))[0]!.moves[2]!.san).toBe("Qg4");
  });
  it("stops at an unreadable cell instead of shifting colors and inventing moves", async () => {
    const plies = [["e4"], ["e5"], [], ["Cc6"]];
    const [best] = await beamSearch(plies, { lang: "es" });
    expect(best!.moves.map((m) => m.san)).toEqual(["e4", "e5"]);
  });
  it("never lets the engine override an exact candidate match (fidelity first)", async () => {
    // "Cf3" es la 3ª lectura exacta (50 pts) aunque el motor la marque como blunder:
    // el engine solo desempata entre lecturas difusas, nunca contradice lo escrito.
    const plies = [["e4"], ["e5"], ["Cg3", "Ce3", "Cf3"]];
    const evaluate = async (fen: string) => (fen.split(" ")[0]!.includes("5N2") ? -400 : 0);
    const [best] = await beamSearch(plies, { lang: "es", evaluate });
    expect(best!.moves[2]!.san).toBe("Nf3");
    expect(best!.moves[2]!.corrected).toBe(true);
  });
  it("marks corrected moves with {corregido}", () => {
    const txt = lineToMovetext({ score: 0, fen: "", moves: [{ san: "e4", corrected: false, read: "e4" }, { san: "e5", corrected: true, read: "c5" }] });
    expect(txt).toBe("1. e4 e5 {corregido: leído «c5»} *");
  });
});
