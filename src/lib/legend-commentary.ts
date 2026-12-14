import { Chess } from "chess.js";
import { createEngine, parseInfo, type EngineLine } from "./engine";
import type { Legend } from "./legends";

export type DuelAssessment = { cp: number; bestMove: string; gap: number; mate: boolean };
export type DuelEvent = "blunder" | "good" | "excellent" | "threat" | "check";

// Finite, cancellable analysis independent of the opponent's strength-limited worker.
export async function assessDuelPosition(fen: string, signal: AbortSignal): Promise<DuelAssessment | null> {
  if (signal.aborted) return null;
  return new Promise((resolve) => {
    let worker: Worker | undefined;
    let done = false;
    const lines = new Map<number, EngineLine>();
    const finish = (value: DuelAssessment | null) => {
      if (done) return;
      done = true; clearTimeout(timer); signal.removeEventListener("abort", abort);
      worker?.terminate(); resolve(value);
    };
    const abort = () => finish(null);
    const timer = setTimeout(() => finish(null), 10000);
    signal.addEventListener("abort", abort, { once: true });
    createEngine("lite-single", (line) => {
      if (!worker || done) return;
      if (line === "uciok") worker.postMessage("isready");
      if (line === "readyok") {
        worker.postMessage("setoption name MultiPV value 2");
        worker.postMessage(`position fen ${fen}`);
        worker.postMessage("go depth 8");
      }
      const info = parseInfo(line, fen);
      if (info) lines.set(info.multipv, info);
      if (line.startsWith("bestmove")) {
        const first = lines.get(1), second = lines.get(2);
        finish(first ? { cp: first.cp, bestMove: line.split(/\s+/)[1] ?? "", gap: second ? Math.abs(first.cp - second.cp) : 0, mate: first.score.startsWith("M") } : null);
      }
    }).then((engine) => {
      if (done || signal.aborted) { engine.worker.terminate(); finish(null); return; }
      worker = engine.worker; worker.onerror = () => finish(null);
    }).catch(() => finish(null));
  });
}

export function classifyDuelMove(before: DuelAssessment, after: DuelAssessment, uci: string): DuelEvent | null {
  const loss = before.cp - after.cp; // Player always plays White.
  if (loss >= 250) return "blunder";
  if (uci === before.bestMove && loss <= 20 && before.gap >= 100) return "excellent";
  if (loss <= 30) return "good";
  return null;
}

export function imminentThreat(fen: string, assessment: DuelAssessment): boolean {
  const game = new Chess(fen);
  if (game.turn() !== "b") return false;
  if (assessment.mate && assessment.cp < 0) return true;
  try {
    const move = game.move({ from: assessment.bestMove.slice(0, 2), to: assessment.bestMove.slice(2, 4), promotion: assessment.bestMove[4] ?? "q" });
    return !!move && (move.san.includes("#") || (["q", "r"].includes(move.captured ?? "") && assessment.cp < -150));
  } catch { return false; }
}

// Authored character-inspired dialogue, not presented as historical quotations.
export function duelComment(rival: Legend, event: DuelEvent): string {
  const flavor: Record<number, string> = {
    1: "El tablero es un lienzo: cada pieza cuenta.", 2: "No confundas molinos con gigantes: mira bien las amenazas.",
    3: "En el tablero también hay fuerzas invisibles.", 4: "Tus piezas deben tocar en armonía.",
    5: "Antes de avanzar, protege a tu ejército.", 6: "Busca el ritmo de tus piezas.",
    7: "Adapta tu plan a la posición.", 8: "Observa, comprueba y descubre la mejor jugada.",
    9: "Conecta tus piezas para encender el ataque.", 10: "Imagina posibilidades, pero comprueba cada una.",
  };
  const message: Record<DuelEvent, string> = {
    blunder: "¡Cuidado! Esa jugada pierde una ventaja importante. Revisa qué piezas quedan sin defender.",
    good: "¡Buena jugada! Has elegido una de las mejores continuaciones.",
    excellent: "¡Excelente jugada! Encontraste una continuación mucho más fuerte que las alternativas.",
    threat: "¡Atención! Tengo una amenaza seria. Comprueba tu rey y tus piezas más valiosas.",
    check: "¡Jaque! Tu rey necesita protección.",
  };
  return `${message[event]} ${flavor[rival.n] ?? `Mi especialidad es ${rival.style.toLowerCase()}: piensa cómo aplicarla aquí.`}`;
}

export function defeatComment(rival: Legend): string {
  return `¡Me has ganado! ${rival.quote} Hoy lo has llevado al tablero: tus piezas han trabajado juntas hasta la victoria. ¡Bien jugado!`;
}