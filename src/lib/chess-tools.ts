// Pure chess analysis helpers used by the study/tournament tools (no browser APIs).
import { Chess } from "chess.js";
import { normalizePgnAnnotations } from "@/lib/pgn-annotations";

export const posKey = (fen: string) => fen.split(" ").slice(0, 4).join(" ");

export type ParsedGame = { headers: Record<string, string>; sans: string[]; fens: string[]; text: string };

export function splitPgn(pgn: string) {
  return pgn.split(/\n\s*\n(?=\s*\[Event )/).map((s) => s.trim()).filter(Boolean);
}

export function parseGames(pgn: string): ParsedGame[] {
  const out: ParsedGame[] = [];
  for (const text of splitPgn(pgn)) {
    try {
      const c = new Chess();
      c.loadPgn(normalizePgnAnnotations(text));
      const h = c.history({ verbose: true });
      out.push({ headers: c.getHeaders() as Record<string, string>, sans: h.map((m) => m.san), fens: h.length ? [h[0]!.before, ...h.map((m) => m.after)] : [c.fen()], text });
    } catch { /* skip unreadable games */ }
  }
  return out;
}

export type TreeMove = { san: string; games: number; white: number; draw: number; black: number; elo: number; eloN: number };

/** Builds an opening tree: position key -> continuations with results. */
export function buildTree(games: ParsedGame[], maxPly = 40) {
  const map = new Map<string, Map<string, TreeMove>>();
  for (const g of games) {
    const r = g.headers["Result"];
    const we = +(g.headers["WhiteElo"] ?? 0), be = +(g.headers["BlackElo"] ?? 0);
    for (let i = 0; i < Math.min(g.sans.length, maxPly); i++) {
      const k = posKey(g.fens[i]!);
      let m = map.get(k);
      if (!m) map.set(k, (m = new Map()));
      const san = g.sans[i]!;
      const e = m.get(san) ?? { san, games: 0, white: 0, draw: 0, black: 0, elo: 0, eloN: 0 };
      e.games++;
      if (r === "1-0") e.white++; else if (r === "0-1") e.black++; else if (r === "1/2-1/2") e.draw++;
      const elo = i % 2 === 0 ? we : be;
      if (elo) { e.elo += elo; e.eloN++; }
      m.set(san, e);
    }
  }
  return map;
}

export function treeMoves(tree: Map<string, Map<string, TreeMove>>, fen: string) {
  return [...(tree.get(posKey(fen))?.values() ?? [])].sort((a, b) => b.games - a.games);
}

/** First ply (1-based) of `game` whose resulting position is unknown in the reference tree. */
export function findNovelty(game: ParsedGame, reference: Map<string, Map<string, TreeMove>>): number | null {
  for (let i = 0; i < game.sans.length; i++) {
    const known = reference.get(posKey(game.fens[i]!));
    if (!known) return i === 0 ? null : null;
    if (!known.has(game.sans[i]!)) return i + 1;
  }
  return null;
}

// ---------- Rival scout ----------
export type ScoutLine = { line: string; games: number; score: number };
export function scoutPlayer(games: ParsedGame[], name: string) {
  const n = name.trim().toLowerCase();
  const asW = new Map<string, ScoutLine>(), asB = new Map<string, ScoutLine>();
  let played = 0, points = 0, draws = 0, longGames = 0, shortLosses = 0;
  for (const g of games) {
    const w = (g.headers["White"] ?? "").toLowerCase().includes(n);
    const b = (g.headers["Black"] ?? "").toLowerCase().includes(n);
    if (!n || (!w && !b)) continue;
    played++;
    const r = g.headers["Result"];
    const pts = r === "1/2-1/2" ? 0.5 : (r === "1-0") === w ? (r === "1-0" || r === "0-1" ? 1 : 0) : 0;
    points += pts;
    if (r === "1/2-1/2") draws++;
    if (g.sans.length > 80) longGames++;
    if (pts === 0 && r !== "*" && g.sans.length < 50) shortLosses++;
    const key = g.sans.slice(0, 6).map((s, i) => (i % 2 === 0 ? `${i / 2 + 1}.` : "") + s).join(" ");
    const m = w ? asW : asB;
    const e = m.get(key) ?? { line: key, games: 0, score: 0 };
    e.games++; e.score += pts; m.set(key, e);
  }
  const sort = (m: Map<string, ScoutLine>) => [...m.values()].sort((a, b) => b.games - a.games);
  const white = sort(asW), black = sort(asB);
  const weak = [...white, ...black].filter((l) => l.games >= 1).sort((a, b) => a.score / a.games - b.score / b.games)[0];
  let style = "Sin datos suficientes";
  if (played) {
    const dr = draws / played;
    style = dr > 0.45 ? "Sólido / propenso a tablas" : longGames / played > 0.4 ? "Jugador de finales" : shortLosses / played > 0.25 ? "Táctico arriesgado" : "Universal";
  }
  const tips: string[] = [];
  if (weak && weak.games) tips.push(`Busca la línea «${weak.line}»: puntúa solo ${Math.round((weak.score / weak.games) * 100)}%.`);
  if (style.startsWith("Sólido")) tips.push("Juega posiciones desequilibradas y evita simplificar pronto.");
  if (style === "Jugador de finales") tips.push("Busca complicaciones en el medio juego antes de cambiar damas.");
  if (style === "Táctico arriesgado") tips.push("Mantén la posición cerrada y sólida; suele precipitarse.");
  if (!tips.length && played) tips.push("Prepara su apertura más frecuente y mantén el reloj bajo control.");
  return { played, score: played ? points / played : 0, style, white, black, tips };
}

// ---------- Pawn structure ----------
export function pawnStructure(fen: string) {
  const rows = (fen.split(" ")[0] ?? "").split("/");
  const P: Record<"w" | "b", number[][]> = { w: [], b: [] }; // [file, rank]
  rows.forEach((r, ri) => {
    let f = 0;
    for (const ch of r) {
      if (/\d/.test(ch)) { f += +ch; continue; }
      if (ch === "P") P.w.push([f, 8 - ri]);
      if (ch === "p") P.b.push([f, 8 - ri]);
      f++;
    }
  });
  const files = (c: "w" | "b") => new Set(P[c].map((p) => p[0]));
  const wf = files("w"), bf = files("b");
  const isolated = (c: "w" | "b") => P[c].filter(([f]) => !files(c).has(f! - 1) && !files(c).has(f! + 1)).map(([f, r]) => "abcdefgh"[f!]! + r);
  const doubled = (c: "w" | "b") => [...files(c)].filter((f) => P[c].filter((p) => p[0] === f).length > 1).map((f) => "abcdefgh"[f!]!);
  const passed = (c: "w" | "b") => P[c].filter(([f, r]) => !P[c === "w" ? "b" : "w"].some(([of, or]) => Math.abs(of! - f!) <= 1 && (c === "w" ? or! > r! : or! < r!))).map(([f, r]) => "abcdefgh"[f!]! + r);
  const names: { name: string; plan: string }[] = [];
  const iqp = (c: "w" | "b") => P[c].some(([f]) => f === 3) && !files(c).has(2) && !files(c).has(4) && !(c === "w" ? bf : wf).has(3);
  if (iqp("w")) names.push({ name: "Peón dama aislado (blancas)", plan: "Blancas: ataque al rey, ruptura d4-d5, piezas activas. Negras: bloquear en d5, cambiar piezas menores." });
  if (iqp("b")) names.push({ name: "Peón dama aislado (negras)", plan: "Negras: actividad y ...d5-d4. Blancas: bloquear en d4 y simplificar hacia el final." });
  if (wf.has(3) && wf.has(4) && !wf.has(2) && bf.has(2) && bf.has(3) && !bf.has(4)) names.push({ name: "Carlsbad", plan: "Blancas: ataque de minorías b4-b5. Negras: juego en el flanco de rey y casilla e4." });
  if (wf.has(2) && wf.has(4) && !wf.has(3) && bf.has(3)) names.push({ name: "Maroczy", plan: "Blancas: controlar d5 y restringir ...b5/...d5. Negras: rupturas ...b5 o ...f5 bien preparadas." });
  if (bf.has(0) && bf.has(1) && bf.has(3) && bf.has(4) && !bf.has(2) && P.b.some(([f, r]) => f === 3 && r === 6) && P.b.some(([f, r]) => f === 4 && r === 6)) names.push({ name: "Erizo", plan: "Negras: paciencia y rupturas ...b5 / ...d5. Blancas: ganar espacio y evitar las rupturas." });
  if (P.w.some(([f, r]) => f === 3 && r === 5) && P.w.some(([f, r]) => f === 4 && r === 4)) names.push({ name: "Cadena (d5/e4)", plan: "Atacar la base de la cadena; flanco de rey para el bando con espacio." });
  if (P.w.some(([f, r]) => f === 4 && r === 5) && P.w.some(([f, r]) => f === 3 && r === 4)) names.push({ name: "Cadena francesa (e5/d4)", plan: "Negras: ...c5 y ...f6 contra la base. Blancas: ataque en el flanco de rey." });
  return {
    names,
    white: { isolated: isolated("w"), doubled: doubled("w"), passed: passed("w") },
    black: { isolated: isolated("b"), doubled: doubled("b"), passed: passed("b") },
  };
}

// ---------- FIDE rating ----------
export const expectedScore = (own: number, opp: number) => {
  const d = Math.max(-400, Math.min(400, opp - own)); // FIDE 400-point rule
  return 1 / (1 + 10 ** (d / 400));
};
export function ratingChange(own: number, k: number, games: { opp: number; score: number }[]) {
  return games.reduce((s, g) => s + k * (g.score - expectedScore(own, g.opp)), 0);
}
export function performance(games: { opp: number; score: number }[]) {
  if (!games.length) return 0;
  const avg = games.reduce((s, g) => s + g.opp, 0) / games.length;
  const p = games.reduce((s, g) => s + g.score, 0) / games.length;
  const dp = p >= 1 ? 800 : p <= 0 ? -800 : Math.max(-800, Math.min(800, -400 * Math.log10(1 / p - 1)));
  return Math.round(avg + dp);
}

// ---------- Clock ----------
export function toSeconds(t: string) {
  return t.split(":").reduce((s, p) => s * 60 + Number(p), 0);
}

// ---------- Book text ----------
export type BookToken = { kind: "text"; value: string } | { kind: "fen"; value: string } | { kind: "line"; value: string };
const FEN_RE = /([rnbqkpRNBQKP1-8]{1,8}(?:\/[rnbqkpRNBQKP1-8]{1,8}){7}\s+[wb]\s+(?:-|[KQkq]{1,4})\s+(?:-|[a-h][36])(?:\s+\d+\s+\d+)?)/g;
const LINE_RE = /(\d+\.(?:\.\.)?\s*[KQRBNOkqrbnoTCADRP]?[a-h1-8x=+#O\-]{1,7}[!?]*(?:\s+(?:\d+\.(?:\.\.)?\s*)?[KQRBNOTCADR]?[a-h1-8x=+#O\-]{2,7}[!?]*)*)/g;
export function tokenizeBook(text: string): BookToken[] {
  const out: BookToken[] = [];
  const re = new RegExp(`${FEN_RE.source}|${LINE_RE.source}`, "g");
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push({ kind: "text", value: text.slice(last, m.index) });
    out.push(m[1] ? { kind: "fen", value: m[1] } : { kind: "line", value: m[0] });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", value: text.slice(last) });
  return out;
}
const ES: Record<string, string> = { R: "K", D: "Q", T: "R", A: "B", C: "N" };
/** Plays a book line ("12.Cf3 Ae7 13.O-O") from a start FEN and returns resulting FENs. */
export function playLine(line: string, startFen: string): string[] {
  const c = new Chess(startFen);
  const fens: string[] = [];
  for (const raw of line.replace(/\d+\.(\.\.)?/g, " ").split(/\s+/).filter(Boolean)) {
    const base = raw.replace(/[!?]+$/, "").replace(/0/g, "O");
    let ok = false;
    for (const san of [base, base.replace(/^[RDTAC]/, (p) => ES[p]!)]) {
      try { c.move(san); fens.push(c.fen()); ok = true; break; } catch { /* try next */ }
    }
    if (!ok) break;
  }
  return fens;
}
