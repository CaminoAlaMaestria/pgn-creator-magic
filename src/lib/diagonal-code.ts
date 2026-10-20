// Reward code exported to the Diagonal app ("interclubs26") each time a legend is beaten.
export type Mejora = { tipo: string; fuerza: number };
export type RewardCode = { app: "interclubs26"; id: string; mejoras: Mejora[] };

const PIECES = ["peon", "caballo", "alfil", "torre", "dama", "rey"];

function randomCode(len = 6): string {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

/** Strength grows with the level: level 1 → 1, level 40 → 10. */
export function strengthFor(level: number): number {
  const l = Math.min(40, Math.max(1, Math.round(level)));
  return Math.max(1, Math.ceil(l / 4));
}

export function makeRewardCode(level: number, rand: () => string = randomCode): RewardCode {
  const l = Math.min(40, Math.max(1, Math.round(level)));
  const f = strengthFor(l);
  return {
    app: "interclubs26",
    id: `APP_${String(l).padStart(2, "0")}_${rand()}`,
    mejoras: [
      { tipo: "calculo", fuerza: f },
      { tipo: "resistencia", fuerza: Math.max(1, f - 1) },
      { tipo: PIECES[(l - 1) % PIECES.length]!, fuerza: Math.max(1, Math.ceil(f / 2)) },
    ],
  };
}
