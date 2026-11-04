import { describe, it, expect } from "vitest";
import { marksAt, setMarksAt } from "@/lib/engine-pgn";
const g = '[Event "x"]\n\n1. e4 e5 2. Nf3 Nc6 *';
describe("marcas en PGN", () => {
  it("guarda flechas tras la jugada sin borrar la partida", () => {
    const out = setMarksAt(g, 2, "[%cal Gd1h5][%csl Re5]");
    expect(out).toContain("1. e4 e5 {[%cal Gd1h5][%csl Re5]} 2. Nf3 Nc6 *");
    expect(marksAt(out, 2)).toEqual({ marks: { e5: "R" }, arrows: [{ color: "G", from: "d1", to: "h5" }] });
    expect(marksAt(out, 3).arrows).toEqual([]);
  });
  it("reemplaza marcas existentes", () => {
    const out = setMarksAt(setMarksAt(g, 4, "[%cal Gd1h5]"), 4, "[%cal Rb1c3]");
    expect(marksAt(out, 4).arrows).toEqual([{ color: "R", from: "b1", to: "c3" }]);
    expect(out).toContain("Nc6 {[%cal Rb1c3]} *");
  });
});
