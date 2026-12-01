import { describe, expect, it } from "vitest";
import { referenceExample, validateExample, type HandwritingExample } from "@/lib/handwriting-examples";
import { playUntilError } from "@/lib/pgn-repair";

const reference = `1. e4 c5 2. Nc3 Nc6 3. f4 e6 4. Bc4 a6 5. a4 Nge7 6. Nf3 d5 7. Ba2 d4 8. Ne2 b5 9. d3 g6 10. O-O Bg7 11. Qe1 O-O 12. Qh4 Kh8 13. Ng5 h6 14. g4 Kg8 15. Nf3 f6 16. axb5 axb5 17. Bd2 Kh7 18. g5 h5 19. Ng3 Qe8 20. gxf6 Bxf6 21. Ng5+ Kh8 22. e5 Bxg5 23. Qxg5 Nf5 24. Ne4 Qe7 25. Qxe7 Nfxe7 26. Nxc5 g5 27. Bxe6 Rxa1 28. Rxa1 gxf4 29. Bxc8 Rxc8 30. Bxf4 Ng6 31. Bg5 Ngxe5 32. Bf6+ Kh7 33. Ne4 Ng4 34. Bg5 Nb4 35. Ra7+ Kg6 36. c3 dxc3 37. bxc3 Nxd3 38. Ra6+ Kg7 39. h3 Re8 40. Ra7+ Kg6 41. Be7 Nge5 42. Nd6 Rg8 43. Nxb5 Kf7+ 44. Bg5+ Kg6 45. Be3 Kf5+ 46. Kf1 Ke4 47. Bd4 Rb8 48. Ra5 Nc6 *`;

describe("ejemplos de planillas", () => {
  it("acepta la partida de referencia completa", () => {
    expect(validateExample(reference)).toBeNull();
    expect(playUntilError(reference).sans).toHaveLength(96);
  });
  it("detecta la primera jugada ilegal del ejemplo, sin descartar lecturas legales erróneas", () => {
    const r = playUntilError(reference.replace('9. d3 g6', '9. d3 a6'));
    expect(r.errorIndex).toBe(17);
    expect(r.written).toBe('a6');
    expect(validateExample(reference.replace('9. d3 g6', '9. d3 a6'))).not.toBeNull();
  });
  it("no usa ejemplos reservados para pruebas ni de otros perfiles", () => {
    const e = (id: string, profileId: string, createdAt: number, useAsReference: boolean): HandwritingExample => ({ id, profileId, createdAt, useAsReference, pgn: reference, image: 'data:image/png;base64,AAA' });
    const examples = [e('old', 'a', 1, true), e('holdout', 'a', 3, false), e('other', 'b', 4, true), e('new', 'a', 2, true)];
    expect(referenceExample(examples, 'a')?.id).toBe('new');
    expect(referenceExample(examples, 'c')).toBeUndefined();
  });
  it("rechaza vacíos, partidas sin jugadas y errores", () => {
    expect(validateExample('')).not.toBeNull();
    expect(validateExample('*')).not.toBeNull();
    expect(validateExample('1. e4 e5 2. e4 *')).not.toBeNull();
  });
});
