import { describe, it, expect } from "vitest";
import { LEGENDS, applyResult, engineSettings } from "@/lib/legends";

describe("legends", () => {
  it("has 40 rivals, 10 per era, ordered as agreed", () => {
    expect(LEGENDS).toHaveLength(40);
    expect(LEGENDS.filter((l) => l.era === 4)).toHaveLength(10);
    const at = (n: number) => LEGENDS[n - 1]!.name;
    expect(at(1)).toBe("Leonardo da Vinci");
    expect(at(24)).toBe("Wilhelm Steinitz");
    expect(at(25)).toBe("Paul Morphy");
    expect(at(30)).toBe("Mikhail Botvinnik");
    expect(at(35)).toBe("Alexander Alekhine");
    expect(at(36)).toBe("José Raúl Capablanca");
    expect(at(37)).toBe("Anatoly Karpov");
    expect(at(38)).toBe("Bobby Fischer");
    expect(at(39)).toBe("Garry Kasparov");
    expect(at(40)).toBe("Magnus Carlsen");
  });
  it("win unlocks next, draw does not", () => {
    const p = { unlocked: 1, record: {} };
    expect(applyResult(p, 1, "d").unlocked).toBe(1);
    expect(applyResult(p, 1, "w").unlocked).toBe(2);
  });
  it("Carlsen plays full strength", () => {
    expect(engineSettings(3200)).toMatchObject({ skill: 20, limitElo: null, randomPct: 0 });
  });
});
