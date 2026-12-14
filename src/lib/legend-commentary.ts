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

export type DuelCommentStamp = { ply: number; at: number };

// Praise needs both five player moves and half a minute of quiet.
// Even urgent reactions have a pause, so checks cannot chatter continuously.
export function shouldAnnounceDuelComment(event: DuelEvent, ply: number, now: number, last: DuelCommentStamp): boolean {
  const praise = event === "good" || event === "excellent";
  return ply - last.ply >= (praise ? 10 : 2) && now - last.at >= (praise ? 30000 : 8000);
}

// Authored, friendly jokes inspired by the character; not historical quotations.
export function duelComment(rival: Legend, event: DuelEvent, turn = 0): string {
  if (rival.n === 1 && event === "excellent") return "¡Excelente! Tu tablero es un lienzo de genialidades.";
  const messages: Record<DuelEvent, readonly string[]> = {
    blunder: ["¡Ups! Esa pieza necesita un guardaespaldas.", "¡Cuidado! Tu ventaja se fue de paseo.", "¡Ay! Revisa las piezas: alguna pide auxilio."],
    good: ["¡Buena! Me has despeinado las ideas.", "¡Bien jugado! Mi plan pide vacaciones.", "¡Buena! Ese caballo merece una zanahoria."],
    excellent: ["¡Excelente! Mi corona está temblando.", "¡Jugadón! Me has dejado de piedra.", "¡Brillante! Necesito gafas de sol."],
    threat: ["¡Ojo! Se acerca un lío con patas.", "¡Alerta! Tus piezas necesitan paraguas.", "¡Cuidado! Hay trampa, y no es de ratones."],
    check: ["¡Jaque! Tu rey busca escondite.", "¡Jaque! La corona necesita casco.", "¡Jaque! El rey no puede hacerse el dormido."],
  };
  const lines = messages[event];
  return lines[Math.abs(rival.n + turn) % lines.length]!;
}

export function defeatComment(rival: Legend): string {
  return `¡Me has ganado! ${rival.quote} Hoy lo has llevado al tablero: tus piezas han trabajado juntas hasta la victoria. ¡Bien jugado!`;
}