import { describe, expect, it } from "vitest";
import { makeRewardCode, strengthFor } from "@/lib/diagonal-code";

describe("Diagonal reward code", () => {
  it("uses app interclubs26 and APP_NIVEL_CODIGO id", () => {
    const c = makeRewardCode(5, () => "ABC123");
    expect(c.app).toBe("interclubs26");
    expect(c.id).toBe("APP_05_ABC123");
  });
  it("includes calculo and resistencia", () => {
    const tipos = makeRewardCode(3).mejoras.map((m) => m.tipo);
    expect(tipos).toContain("calculo");
    expect(tipos).toContain("resistencia");
  });
  it("higher level gives more strength", () => {
    expect(strengthFor(1)).toBe(1);
    expect(strengthFor(40)).toBe(10);
    expect(makeRewardCode(40).mejoras[0]!.fuerza).toBeGreaterThan(makeRewardCode(1).mejoras[0]!.fuerza);
  });
});
