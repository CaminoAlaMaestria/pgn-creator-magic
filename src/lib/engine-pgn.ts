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

function segment(body: string, ply: number) {
  const moves = mainTokens(body).filter((t) => t.kind === "move");
  const toks = mainTokens(body);
  const start = ply > 0 ? moves[ply - 1]?.end ?? body.length : 0;
  const nextTok = toks.find((t) => t.start >= start);
  return { start, end: nextTok ? nextTok.start : body.length };
}

/** Square marks / arrows ([%csl]/[%cal]) stored after `ply` main-line moves. */
export function marksAt(gameText: string, ply: number): { marks: Record<string, string>; arrows: { from: string; to: string; color: string }[] } {
  const head = /^(\s*\[[^\]]*\]\s*)*/.exec(gameText)?.[0].length ?? 0;
  const body = gameText.slice(head);
  const { start, end } = segment(body, ply);
  let seg = body.slice(start, end);
  while (/\([^()]*\)/.test(seg)) seg = seg.replace(/\([^()]*\)/g, " ");
  const marks: Record<string, string> = {};
  const arrows: { from: string; to: string; color: string }[] = [];
  for (const m of seg.matchAll(/\[%csl\s+([^\]]*)\]/g)) for (const x of m[1]!.split(",")) { const v = /^([GRYB])([a-h][1-8])$/.exec(x.trim()); if (v) marks[v[2]!] = v[1]!; }
  for (const m of seg.matchAll(/\[%cal\s+([^\]]*)\]/g)) for (const x of m[1]!.split(",")) { const v = /^([GRYB])([a-h][1-8])([a-h][1-8])$/.exec(x.trim()); if (v) arrows.push({ color: v[1]!, from: v[2]!, to: v[3]! }); }
  return { marks, arrows };
}

/** Replace the marks/arrows stored after `ply` main-line moves with `annotation` (may be empty). */
export function setMarksAt(gameText: string, ply: number, annotation: string): string {
  const head = /^(\s*\[[^\]]*\]\s*)*/.exec(gameText)?.[0].length ?? 0;
  const body = gameText.slice(head);
  const { start, end } = segment(body, ply);
  let seg = body.slice(start, end).replace(/\{\s*((?:\[%c[sa]l[^\]]*\]\s*)+)\}/g, " ").replace(/\[%c[sa]l[^\]]*\]/g, "");
  seg = seg.replace(/\{\s*\}/g, " ");
  const ins = annotation ? ` {${annotation}} ` : " ";
  const merged = (ins + seg.trim() + " ").replace(/\s+/g, " ");
  const out = body.slice(0, start).replace(/\s*$/, "") + (start ? merged : merged.trimStart()) + body.slice(end).replace(/^\s*/, "");
  return gameText.slice(0, head) + out;
}
