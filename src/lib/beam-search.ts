import { Chess } from "chess.js";

/** OCR reading of one half-move: up to 3 candidates, best first, as written on the scoresheet. */
export type PlyCandidates = string[];
export type Lang = "es" | "en" | "auto";
export type Evaluate = (fen: string) => Promise<number | null>; // centipawns, White's point of view
export type BeamMove = { san: string; corrected: boolean; read: string; reads?: PlyCandidates };
export type BeamLine = { moves: BeamMove[]; score: number; fen: string };
type State = { fen: string; history: BeamMove[]; score: number };

export const BEAM_WIDTH = 15;
const RANK_POINTS = [100, 75, 50];
const BLUNDER_CP = 250;
// Solo desempate entre lecturas difusas: lo bastante pequeño para que el motor
// nunca contradiga una lectura más fiel de lo escrito en la planilla.
const BLUNDER_PENALTY = 15;

/** Handwritten confusions (symmetric): files/ranks in lowercase, Spanish piece letters in uppercase. */
const CONFUSIONS: [string, string][] = [["a", "d"], ["b", "h"], ["c", "e"], ["1", "7"], ["3", "8"], ["6", "0"], ["C", "G"], ["C", "O"], ["T", "I"], ["T", "J"], ["A", "R"], ["D", "O"], ["D", "P"]];
const CONF = new Set(CONFUSIONS.flatMap(([x, y]) => [x + y, y + x]));

const ES_TO_EN: Record<string, string> = { C: "N", A: "B", T: "R", D: "Q", R: "K" };
const EN_TO_ES: Record<string, string> = { N: "C", B: "A", R: "T", Q: "D", K: "R" };

/** Strips syntax that must not count when comparing: check, mate, capture, '=', annotations. */
export function compareKey(s: string): string {
  // Nota: los separadores internos (guion, espacio, punto) se conservan aquí porque
  // distinguen la notación de destino «C a e7»; normalizeMove los trata aparte.
  return s.trim().replace(/[!?]+$/, "").replace(/0/g, "O").replace(/[+#x:=]/g, "").replace(/e\.?p\.?$/i, "").replace(/\s+/g, " ");
}

/**
 * English SAN keys a written move may mean. Uppercase first letter is a piece (lowercase a-h is a pawn file),
 * so "A" = Alfil but "axb5" = pawn. In Spanish "R" is Rey; with "auto" both Rey and Torre are tried.
 */
const DEST_SQUARE = /^[a-h][1-8]$/;

/**
 * Variantes de lo escrito tras la letra de pieza, para la notación española de destino:
 * "e7" (directo), "ge7"/"g-e7" (columna de salida + destino), "ae7"/"a-e7" (la "a" puede
 * ser la preposición «a» → solo destino), "1e7" (fila de salida + destino) y "e2e4"
 * (casilla de salida + destino). Devuelve los sufijos SAN candidatos.
 */
function destVariants(rest: string): string[] {
  const r = rest.replace(/[-.\s]/g, "");
  const out: string[] = [];
  const push = (v: string) => { if (v && !out.includes(v)) out.push(v); };
  // También se devuelve siempre la variante de destino puro: la planilla suele omitir
  // (o variar) la desambiguación y el destino es lo único fiable (Cg-e7 → Ne7).
  if (DEST_SQUARE.test(r)) { push(r); return out; }
  if (r.length === 3) {
    const a = r[0]!, sq = r.slice(1);
    if (!DEST_SQUARE.test(sq)) return out;
    push(sq);
    if (/[a-h]/.test(a)) push(a + sq);
    return out;
  }
  if (r.length === 4 && DEST_SQUARE.test(r.slice(0, 2)) && DEST_SQUARE.test(r.slice(2))) {
    push(r.slice(2));
    return out;
  }
  return out;
}

export function normalizeMove(raw: string, lang: Lang = "auto"): string[] {
  const k = compareKey(raw);
  if (!k) return [];
  if (/^O-?O(-?O)?$/i.test(k)) return [/O-?O-?O/i.test(k) ? "O-O-O" : "O-O"];
  const head = k[0]!, rest = k.slice(1).replace(/\s*-\s*/g, "-").replace(/\s+/g, " ");
  const promo = (s: string) => s.replace(/([a-h][18])([CATD])$/, (_, sq: string, pp: string) => sq + (ES_TO_EN[pp] ?? pp));
  if (!/[A-Z]/.test(head)) return [lang === "en" ? k : promo(k)];
  const heads: string[] = [];
  if (lang !== "en" && ES_TO_EN[head]) heads.push(ES_TO_EN[head]!);
  if (lang !== "es" && "KQRBN".includes(head)) heads.push(head);
  if (!heads.length) heads.push(head);
  const out = new Set<string>();
  for (const h of heads) for (const r of [rest, ...destVariants(rest)]) out.add(h + promo(r));
  return [...out];
}

/** Edit distance where typical handwriting confusions cost 0.4 instead of 1. */
export function visualDistance(a: string, b: string): number {
  const A = a, B = b; // case matters: "A" is Alfil, "a" a file
  const d: number[][] = Array.from({ length: A.length + 1 }, (_, i) => [i, ...Array<number>(B.length).fill(0)]);
  for (let j = 1; j <= B.length; j++) d[0]![j] = j;
  for (let i = 1; i <= A.length; i++)
    for (let j = 1; j <= B.length; j++) {
      const x = A[i - 1]!, y = B[j - 1]!;
      const sub = x === y ? 0 : CONF.has(x + y) ? 0.4 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + sub);
    }
  return d[A.length]![B.length]!;
}

/** Best OCR match points for a legal SAN against the candidates; 0 means no reasonable similarity. */
/** Pieza + casilla de destino, sin desambiguación: «Nge7» y «Ne7» → «Ne7». */
function pieceDest(s: string): string | null {
  const m = /^([KQRBN])(?:[a-h1-8])?([a-h][1-8])/.exec(s);
  return m ? m[1]! + m[2]! : null;
}

export function matchPoints(san: string, cands: PlyCandidates, lang: Lang, maxDist = 1.5): { points: number; exactRank: number } {
  const key = compareKey(san);
  const esKey = key.replace(/^[KQRBN]/, (p) => EN_TO_ES[p] ?? p);
  const pd = pieceDest(key);
  // Forma «colapsada» sin espacios/guiones/puntos: «a 6» y «a-6» son «a6».
  // Sin esto, un espacio del OCR hacía perder la coincidencia exacta y ganaba
  // por parecido otra casilla (caso real: 4...a6 leído «a 6» acababa en d6).
  const collapse = (t: string) => t.replace(/[\s.\-]/g, "");
  const keyC = collapse(key);
  let best = 0, exactRank = -1;
  cands.slice(0, 3).forEach((c, i) => {
    const norm = normalizeMove(c, lang);
    if (norm.includes(key) || norm.some((n) => collapse(n) === keyC)) { if (RANK_POINTS[i]! > best) { best = RANK_POINTS[i]!; exactRank = i; } return; }
    // Mayúscula/minúscula del OCR: «A6» para el peón a6 no es «Alfil 6».
    // Solo para jugadas de peón (la clave empieza por columna minúscula), nunca para piezas.
    if (/^[a-h]/.test(keyC) && norm.some((n) => collapse(n).toLowerCase() === keyC)) { if (RANK_POINTS[i]! > best) { best = RANK_POINTS[i]!; exactRank = i; } return; }
    // Misma pieza y misma casilla de destino: la planilla escribió la jugada sin (o con
    // otra) desambiguación, p. ej. «C a e7» = Nge7/Nce7. Se acepta como lectura fiel.
    if (pd && norm.some((n) => pieceDest(n) === pd)) { if (70 - i * 10 > best) { best = 70 - i * 10; exactRank = i; } return; }
    const raw = compareKey(c);
    const dist = Math.min(...norm.map((n) => visualDistance(n, key)), visualDistance(raw, esKey), visualDistance(raw, key));
    if (dist <= maxDist) best = Math.max(best, Math.round(40 - (dist / maxDist) * 20) - i * 2);
  });
  return { points: best, exactRank };
}

function expand(s: State, cands: PlyCandidates, lang: Lang, maxDist: number) {
  const c = new Chess(s.fen);
  const read = cands[0] ?? "";
  return c.moves().flatMap((san) => {
    const { points, exactRank } = matchPoints(san, cands, lang, maxDist);
    if (points <= 0) return [];
    // Si coincide con un candidato, se muestra ESE texto leído (no el primer candidato,
    // que puede ser la lectura errónea); si no coincide con ninguno, se marca corregido.
    const shown = exactRank >= 0 ? (cands[exactRank] ?? read) : read;
    const after = new Chess(s.fen); after.move(san);
    return [{ parent: s, state: { fen: after.fen(), history: [...s.history, { san, corrected: exactRank !== 0, read: shown, reads: cands }], score: s.score + points } as State, exact0: exactRank === 0, exact: exactRank >= 0 }];
  });
}

/** Beam search over OCR candidates; returns the best complete lines (highest score first). */
export async function beamSearch(plies: PlyCandidates[], opts: { startFen?: string; lang?: Lang; width?: number; evaluate?: Evaluate; keep?: number } = {}): Promise<BeamLine[]> {
  const width = opts.width ?? BEAM_WIDTH, lang = opts.lang ?? "auto";
  const evalCache = new Map<string, Promise<number | null>>();
  const ev = (fen: string) => { if (!opts.evaluate) return Promise.resolve(null); let p = evalCache.get(fen); if (!p) { p = opts.evaluate(fen).catch(() => null); evalCache.set(fen, p); } return p; };
  let beam: State[] = [{ fen: new Chess(opts.startFen).fen(), history: [], score: 0 }];
  for (const cands of plies) {
    // Casilla ilegible o en blanco: se detiene aquí en vez de desplazar el orden de
    // colores e inventar jugadas para las filas restantes.
    if (!cands.some((c) => c.trim())) break;
    // Estricto: solo diferencias del tamaño de las confusiones manuscritas (≤0.9).
    // Una sustitución no confundible (p. ej. h6 leído como f6) ya no puntúa: así el
    // haz no completa con jugadas "parecidas" lo que la planilla no dice.
    const kids = beam.flatMap((s) => expand(s, cands, lang, 0.9));
    // Ninguna jugada legal se parece a lo escrito: NO se coloca una jugada cualquiera
    // (eso inventaba jugadas, p. ej. sustituir un O-O legible por Qd7). La partida
    // se detiene aquí y la interfaz avisa de dónde y por qué.
    if (!kids.length) break;
    kids.sort((a, b) => b.state.score - a.state.score);
    // Engine check only when the step is ambiguous among the leading branches,
    // and only as a tiebreaker among readings that do NOT exactly match the planilla.
    const top = kids.slice(0, width);
    const ambiguous = top.length > 1 && (!top[0]!.exact0 || top[1]!.state.score >= top[0]!.state.score - 30);
    if (opts.evaluate && ambiguous) {
      await Promise.all(top.slice(0, 6).map(async (k) => {
        if (k.exact) return; // una lectura exacta de lo escrito manda siempre sobre la opinión del motor
        const [before, after] = await Promise.all([ev(k.parent.fen), ev(k.state.fen)]);
        if (before == null || after == null) return;
        const white = k.parent.fen.split(" ")[1] === "w";
        if ((white ? before - after : after - before) > BLUNDER_CP) k.state.score -= BLUNDER_PENALTY;
      }));
      kids.sort((a, b) => b.state.score - a.state.score);
    }
    const seen = new Set<string>();
    beam = [];
    for (const k of kids) {
      const id = k.state.history.map((m) => m.san).join(" ");
      if (seen.has(id)) continue;
      seen.add(id); beam.push(k.state);
      if (beam.length >= width) break;
    }
  }
  return beam.slice(0, opts.keep ?? 3).map((s) => ({ moves: s.history, score: s.score, fen: s.fen }));
}

/** Cuántas casillas se leyeron y en cuántas se pudo colocar una jugada legal. */
export function coverage(plies: PlyCandidates[], lines: BeamLine[]): { read: number; placed: number; stoppedAt: number | null } {
  const read = (plies ?? []).filter((p) => Array.isArray(p) && p.some((c) => String(c ?? "").trim())).length;
  const placed = lines[0]?.moves.length ?? 0;
  return { read, placed, stoppedAt: placed < read ? placed : null };
}

/** Movetext with {corregido} after moves taken from a secondary or fuzzy reading. */
export function lineToMovetext(line: BeamLine, startFen?: string, result = "*"): string {
  const parts = (startFen ?? "").split(" ");
  let n = Number(parts[5]) || 1, white = (parts[1] ?? "w") !== "b";
  const out: string[] = [];
  line.moves.forEach((m, i) => {
    if (white) out.push(`${n}.`); else if (i === 0) out.push(`${n}...`);
    out.push(m.san + (m.corrected ? ` {corregido${m.read ? `: leído «${m.read.replace(/[{}]/g, "")}»` : ""}}` : ""));
    if (!white) n++;
    white = !white;
  });
  out.push(result);
  return out.join(" ");
}

/** Replaces the movetext of a single-game PGN, keeping its tags. */
export function withMovetext(pgn: string, line: BeamLine): string {
  const tags = (pgn.match(/^\s*\[[^\]]*\]\s*$/gm) ?? []).map((t) => t.trim());
  const get = (k: string) => tags.find((t) => t.startsWith(`[${k} `))?.match(/"([^"]*)"/)?.[1];
  const fen = get("FEN");
  return `${tags.join("\n")}\n\n${lineToMovetext(line, fen, get("Result") || "*")}`;
}
