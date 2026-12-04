import { Chess } from "chess.js";
import { normalizeMove } from "./beam-search";

export type MoveTok = { san: string; start: number; end: number };
export type Suggestion = { san: string; pct: number };

/** Main-line move tokens of one game's text with their positions (comments/variations skipped). */
export function mainMoveTokens(text: string): MoveTok[] {
  const out: MoveTok[] = [];
  let depth = 0, i = 0;
  while (i < text.length) {
    const c = text[i]!;
    if (c === "[" && depth === 0) { const j = text.indexOf("]", i); i = j < 0 ? text.length : j + 1; continue; }
    if (c === "{") { const j = text.indexOf("}", i); i = j < 0 ? text.length : j + 1; continue; }
    if (c === ";") { const j = text.indexOf("\n", i); i = j < 0 ? text.length : j + 1; continue; }
    if (c === "(") { depth++; i++; continue; }
    if (c === ")") { depth--; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    let j = i;
    while (j < text.length && !/[\s{}();\[]/.test(text[j]!)) j++;
    const word = text.slice(i, j);
    if (depth === 0 && !word.startsWith("$") && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(word)) {
      const pre = /^\d+\.+/.exec(word)?.[0] ?? "";
      const raw = word.slice(pre.length);
      const san = raw.replace(/[!?]+$/, "");
      if (san) out.push({ san, start: i + pre.length, end: i + pre.length + san.length });
    }
    i = j;
  }
  return out;
}

function dist(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length]![b.length]!;
}

const norm = (s: string) => s.replace(/[+#]/g, "").replace(/0/g, "O");

/** How many following written moves stay legal after playing `san`. */
function lookahead(fen: string, san: string, rest: string[]): number {
  const c = new Chess(fen);
  try { c.move(san); } catch { return 0; }
  let n = 0;
  for (const r of rest.slice(0, 6)) { try { c.move(norm(r)); n++; } catch { break; } }
  return n;
}

/** Ranks legal moves as likely readings of an illegal written move, with percentages summing ~100. */
export function suggestMoves(fen: string, written: string, rest: string[] = [], max = 4): Suggestion[] {
  const c = new Chess(fen);
  const w = norm(written);
  const scored = c.moves().map((san) => {
    const s = norm(san);
    const target = w.slice(-2), sq = s.replace(/=.*/, "").slice(-2);
    let score = Math.exp(-dist(w, s) * 0.9);
    if (target === sq) score *= 3;
    if (w[0] === s[0]) score *= 1.5;
    score *= 1 + lookahead(fen, san, rest) * 1.2;
    return { san, score };
  }).sort((a, b) => b.score - a.score).slice(0, max);
  const total = scored.reduce((t, x) => t + x.score, 0) || 1;
  return scored.map((x) => ({ san: x.san, pct: Math.round((x.score / total) * 100) }));
}

/** Plays the main line until the first illegal move. */
export function playUntilError(text: string, startFen?: string) {
  const toks = mainMoveTokens(text);
  const c = new Chess(startFen);
  const fens = [c.fen()];
  const sans: string[] = [];
  for (let k = 0; k < toks.length; k++) {
    try { sans.push(c.move(norm(toks[k]!.san)).san); fens.push(c.fen()); }
    catch {
      const fen = c.fen();
      return { fens, sans, errorIndex: k, written: toks[k]!.san, token: toks[k]!, suggestions: suggestMoves(fen, toks[k]!.san, toks.slice(k + 1).map((t) => t.san)) };
    }
  }
  return { fens, sans };
}

/**
 * Convierte lo escrito por el usuario (español o inglés, con o sin captura ni
 * desambiguación) en la jugada SAN legal en esa posición.
 * Ej.: «Cg5»→Ng5, «gxf6»→gxf6, «Axe6»→Bxe6, «C a e7»→Ne7.
 */
export function resolveManual(fen: string, input: string): { san: string } | { error: string } {
  const raw = input.trim();
  if (!raw) return { error: "Escribe una jugada." };
  let legals: string[] = [];
  try { legals = new Chess(fen).moves(); } catch { return { error: "La posición no es válida." }; }
  const strip = (t: string) => t.replace(/[+#]$/, "");
  const cands = normalizeMove(raw, "auto").map(strip);
  // Formas extra: sin la «x» (Cxe5 → Ce5) y con «x» insertada en la casilla de destino (e4 → exe4).
  const extra: string[] = [];
  for (const c of cands) {
    if (c.includes("x")) extra.push(c.replace("x", ""));
    const m = /^([KQRBN]?[a-h1-8]?)([a-h][1-8])$/.exec(c);
    if (m) extra.push(`${m[1]!}x${m[2]!}`);
  }
  const all = [...cands, ...extra];
  // 1) coincidencia directa (sin distinguir mayúsculas en jugadas de peón)
  for (const cand of all) {
    const hit = legals.find((m) => { const k = strip(m); return k === cand || (/^[a-h]/.test(cand) && k.toLowerCase() === cand.toLowerCase()); });
    if (hit) return { san: hit };
  }
  // 2) misma pieza y misma casilla de destino (la planilla suele omitir la desambiguación)
  const pd = (t: string) => { const m = /^([KQRBN])[a-h1-8]?([a-h][1-8])/.exec(t); return m ? m[1]! + m[2]! : null; };
  for (const cand of all) {
    const k = pd(cand);
    if (!k) continue;
    const hit = legals.find((m) => pd(strip(m)) === k);
    if (hit) return { san: hit };
  }
  // 3) peón: solo casilla de destino, con o sin captura
  for (const cand of all) {
    const m = /^([a-h]?x?)([a-h][1-8])$/.exec(cand);
    if (!m) continue;
    const dest = m[2]!;
    const sameFile = legals.filter((x) => strip(x).endsWith(dest));
    if (sameFile.length === 1) return { san: sameFile[0]! };
    if (sameFile.length > 1) return { error: `«${raw}» es ambigua: ${sameFile.map(strip).join(", ")}.` };
  }
  return { error: `«${raw}» no es una jugada legal aquí (${legals.length} jugadas posibles).` };
}
