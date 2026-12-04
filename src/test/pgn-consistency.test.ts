import { describe, expect, it } from "vitest";
import { consistencyWarnings, readablePlies } from "@/lib/pgn-consistency";

const wrap = (movetext: string) => `[Event "T"]\n[Site "?"]\n[Date "????.??.??"]\n[Round "?"]\n[White "?"]\n[Black "?"]\n[Result "*"]\n\n${movetext}\n`;

describe("readablePlies", () => {
  it("counts only entries with at least one non-empty reading", () => {
    expect(readablePlies([["e4"], [], ["c5"], ["  "], ["", "d5"]])).toBe(3);
  });
});

describe("consistencyWarnings", () => {
  it("flags an incomplete game when more cells were read than transcribed", () => {
    const w = consistencyWarnings(wrap("1. e4 e5 2. Nf3 *"), [["e4"], ["e5"], ["Nf3"], ["Nc6"], ["Bb5"]]);
    expect(w.some((x) => x.includes("incompleta"))).toBe(true);
  });
  it("flags possible invention when the PGN has more moves than readings", () => {
    const w = consistencyWarnings(wrap("1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 *"), [["e4"], ["e5"], ["Nf3"], ["Nc6"]]);
    expect(w.some((x) => x.includes("invención"))).toBe(true);
  });
  it("returns no warnings when the counts match", () => {
    expect(consistencyWarnings(wrap("1. e4 e5 *"), [["e4"], ["e5"]])).toEqual([]);
  });
  it("tolerates one extra readable cell (header smudges) without crying incomplete", () => {
    expect(consistencyWarnings(wrap("1. e4 e5 *"), [["e4"], ["e5"], ["?"]])).toEqual([]);
  });
});