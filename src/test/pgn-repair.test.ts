import { describe, it, expect } from "vitest";
import { playUntilError } from "@/lib/pgn-repair";

describe("playUntilError", () => {
  it("reproduce hasta la jugada anterior al error y sugiere arreglos", () => {
    const r = playUntilError("1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 11. Nbd2 Bb7 12. Bc2 Re8 13. Nf1 Bf8 14. Ng3 g6 15. Bg5 h6 16. Bd2 Bg7 17. a4 c5 18. d5 c4 19. b4 cxb3 20. Bxb3 Nc5 21. c4 bxc4 22. Bxc4 Qb6 23. Bc3 Bc8 24. Qe2 Bd7 25. Nh2 h5 26. Nf3 Kh7 27. Ra3 Nh6");
    expect(r.errorIndex).toBe(53);
    expect(r.fens.length).toBe(54);
    expect(r.suggestions!.length).toBeGreaterThan(0);
    const sum = r.suggestions!.reduce((t, s) => t + s.pct, 0);
    expect(sum).toBeGreaterThan(95);
  });
  it("prefiere la jugada que deja legales las siguientes", () => {
    // 2. Nf6 imposible; Nf3 es la lectura que encaja con 2... Nc6 3. Bb5
    const r = playUntilError("1. e4 e5 2. Nf6 Nc6 3. Bb5 a6");
    expect(r.errorIndex).toBe(2);
    expect(r.suggestions![0]!.san).toBe("Nf3");
  });
  it("sin errores no hay sugerencias", () => {
    expect(playUntilError("1. e4 e5 2. Nf3").errorIndex).toBeUndefined();
  });
});
