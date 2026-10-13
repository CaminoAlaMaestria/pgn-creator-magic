import { Chess } from "chess.js";
import { normalizePgnAnnotations } from "@/lib/pgn-annotations";

const NAG_GLYPH: Record<string, string> = {
  "1": "!", "2": "?", "3": "!!", "4": "??", "5": "!?", "6": "?!",
  "10": "=", "13": "∞", "14": "⩲", "15": "⩱", "16": "±", "17": "∓", "18": "+−", "19": "−+",
};

export type MoveNode = {
  id: string;
  san: string;
  glyph: string;
  fen: string;
  moveNumber: number;
  white: boolean;
  time?: string;
  clock?: string;
  variations: MoveNode[][];
};

/** "0:01:25" -> "1:25", "0:00:45" -> "45s". */
export function formatTime(t: string): string {
  const parts = t.split(":").map((p) => p.trim());
  while (parts.length > 1 && /^0+$/.test(parts[0]!)) parts.shift();
  if (parts.length === 1) return `${Number(parts[0]).toString()}s`;
  parts[0] = String(Number(parts[0]));
  return parts.join(":");
}

function readTimes(comment: string) {
  const emt = /\[%emt\s+([\d:.]+)\s*\]/.exec(comment)?.[1];
  const clk = /\[%clk\s+([\d:.]+)\s*\]/.exec(comment)?.[1];
  return { emt, clk };
}

/** Parses main line and nested variations of one game into a navigable tree. */
export function parseMoveTree(pgn: string, startFen?: string): MoveNode[] {
  const body = normalizePgnAnnotations(pgn).replace(/^\s*\[[^\]]*\]\s*$/gm, " ");
  const tokens = body.match(/\{[^}]*\}|;[^\n]*|[()]|\$\d+|[^\s(){};]+/g) ?? [];
  let i = 0;
  let counter = 0;

  function line(fen: string): MoveNode[] {
    const out: MoveNode[] = [];
    const chess = new Chess(fen);
    let before = fen;
    while (i < tokens.length) {
      const t = tokens[i++]!;
      const last = out[out.length - 1];
      if (t === ")") return out;
      if (t === "(") {
        const v = line(last ? before : fen);
        if (last) last.variations.push(v);
        continue;
      }
      if (t.startsWith("{") || t.startsWith(";")) {
        const { emt, clk } = readTimes(t);
        if (last) { if (emt) last.time = emt; if (clk) last.clock = clk; }
        continue;
      }
      if (t.startsWith("$")) {
        const g = NAG_GLYPH[t.slice(1)];
        if (g && last) last.glyph += (last.glyph && !/^[!?]/.test(g) ? " " : "") + g;
        continue;
      }
      if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)) continue;
      const m = /^(?:\d+\.+)?(.*?)([!?]{1,2})?$/.exec(t);
      const san = m?.[1];
      if (!san) continue;
      const white = chess.turn() === "w";
      const moveNumber = chess.moveNumber();
      const fenBefore = chess.fen();
      const mv = chess.move(san.replace(/0/g, "O"));
      before = fenBefore;
      out.push({ id: `n${counter++}`, san: mv.san, glyph: m?.[2] ?? "", fen: chess.fen(), moveNumber, white, variations: [] });
    }
    return out;
  }

  return line(startFen ?? new Chess().fen());
}
