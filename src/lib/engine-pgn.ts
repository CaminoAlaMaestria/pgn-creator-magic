import { Chess } from "chess.js";

export type AnalysisLine = { score: string; sans: string[] };

/** Numbered SAN text for a line starting at `fen`, e.g. "16... Nf6 17. Bc4". */
export function lineText(fen: string, sans: string[]): string {
  const parts = fen.split(" ");
  let white = parts[1] !== "b";
  let num = Number(parts[5]) || 1;
  const out: string[] = [];
  sans.forEach((s, i) => {
    if (white) out.push(`${num}. ${s}`);
    else out.push(i === 0 ? `${num}... ${s}` : s);
    if (!white) num++;
    white = !white;
  });
  return out.join(" ");
}

function clean(s: string) { return s.replace(/[{}]/g, ""); }

/** Plain-text summary for the clipboard. */
export function analysisText(fen: string, lines: AnalysisLine[]) {
  return lines.map((l, i) => `${i + 1}) ${l.score}  ${lineText(fen, l.sans)}`).join("\n");
}

type Tok = { start: number; end: number; kind: "move" | "result" };

function mainTokens(movetext: string): Tok[] {
  const toks: Tok[] = [];
  let depth = 0;
  let i = 0;
  while (i < movetext.length) {
    const c = movetext[i]!;
    if (c === "{") { const j = movetext.indexOf("}", i); i = j < 0 ? movetext.length : j + 1; continue; }
    if (c === ";") { const j = movetext.indexOf("\n", i); i = j < 0 ? movetext.length : j + 1; continue; }
    if (c === "(") { depth++; i++; continue; }
    if (c === ")") { depth--; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    let j = i;
    while (j < movetext.length && !/[\s{}();]/.test(movetext[j]!)) j++;
    const word = movetext.slice(i, j);
    if (depth === 0) {
      if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(word)) toks.push({ start: i, end: j, kind: "result" });
      else if (!word.startsWith("$")) {
        const m = /^\d+\.+/.exec(word);
        const rest = m ? word.slice(m[0].length) : word;
        if (rest) toks.push({ start: i + (m ? m[0].length : 0), end: j, kind: "move" });
      }
    }
    i = j;
  }
  return toks;
}

/**
 * Insert engine analysis into one game's PGN text at the position after `ply` main-line moves.
 * Lines become variations of the next move; at the end of the game the best line continues the
 * main line and the other lines become alternatives to its first move.
 */
export function insertAnalysis(gameText: string, ply: number, fen: string, lines: AnalysisLine[]): string {
  const valid = lines.filter((l) => l.sans.length);
  if (!valid.length) return gameText;
  const head = /^(\s*\[[^\]]*\]\s*)*/.exec(gameText)?.[0].length ?? 0;
  const body = gameText.slice(head);
  const toks = mainTokens(body);
  const moves = toks.filter((t) => t.kind === "move");
  const variation = (l: AnalysisLine) => `(${lineText(fen, l.sans)} { ${clean(l.score)} })`;

  if (ply < moves.length) {
    const at = moves[ply]!.end;
    const ins = " " + valid.map(variation).join(" ");
    return gameText.slice(0, head + at) + ins + gameText.slice(head + at);
  }
  const [best, ...alts] = valid;
  const after = new Chess(fen);
  after.move(best!.sans[0]!);
  const rest = best!.sans.slice(1);
  let txt = `{ Análisis ${clean(best!.score)} } ${lineText(fen, [best!.sans[0]!])}`;
  if (alts.length) txt += " " + alts.map(variation).join(" ");
  if (rest.length) {
    const restTxt = lineText(after.fen(), rest);
    // After a variation a black move needs its own number; lineText already adds "N..." for black.
    txt += " " + restTxt;
  }
  const result = toks.find((t) => t.kind === "result");
  if (result) {
    const at = head + result.start;
    return gameText.slice(0, at).replace(/\s*$/, " ") + txt + " " + gameText.slice(at);
  }
  return gameText.trimEnd() + " " + txt + " *";
}
