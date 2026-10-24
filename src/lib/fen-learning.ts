// Aprendizaje local de correcciones de FEN: guarda lo que el usuario corrige
// tras una lectura de la IA y lo reenvía como ejemplos en las siguientes lecturas.
export type FenCorrection = { scope: string; aiFen: string; fixedFen: string; diff: string[]; at: number };

const KEY = "pgn-scribe:fen-corrections";
const MAX = 40;

function board(fen: string): Record<string, string> {
  const out: Record<string, string> = {};
  const rows = (fen.split(" ")[0] ?? "").split("/");
  rows.forEach((row, r) => {
    let c = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) c += Number(ch);
      else { out[`${"abcdefgh".charAt(c)}${8 - r}`] = ch; c++; }
    }
  });
  return out;
}

const NAME: Record<string, string> = { k: "rey", q: "dama", r: "torre", b: "alfil", n: "caballo", p: "peón" };
const desc = (p?: string) => (p ? `${NAME[p.toLowerCase()]} ${p === p.toUpperCase() ? "blanco" : "negro"}` : "vacía");

export function fenDiff(aiFen: string, fixedFen: string): string[] {
  const a = board(aiFen), b = board(fixedFen);
  const sq = new Set([...Object.keys(a), ...Object.keys(b)]);
  const d: string[] = [];
  for (const s of [...sq].sort()) if (a[s] !== b[s]) d.push(`${s}: la IA leyó ${desc(a[s])}, era ${desc(b[s])}`);
  const ta = aiFen.split(" ")[1], tb = fixedFen.split(" ")[1];
  if (ta && tb && ta !== tb) d.push(`turno: la IA leyó ${ta === "w" ? "blancas" : "negras"}, era ${tb === "w" ? "blancas" : "negras"}`);
  return d;
}

export function loadCorrections(): FenCorrection[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}

export function recordCorrection(scope: string, aiFen: string, fixedFen: string): number {
  const diff = fenDiff(aiFen, fixedFen);
  if (!diff.length) return 0;
  const all = [{ scope, aiFen, fixedFen, diff, at: Date.now() }, ...loadCorrections()].slice(0, MAX);
  localStorage.setItem(KEY, JSON.stringify(all));
  return diff.length;
}

export function countCorrections(scope?: string) {
  return loadCorrections().filter((c) => !scope || c.scope === scope).length;
}

/** Texto de calibración para la IA: primero las del mismo libro/fuente, luego globales. */
export function correctionsPrompt(scope: string, limit = 6): string {
  const all = loadCorrections();
  const pick = [...all.filter((c) => c.scope === scope), ...all.filter((c) => c.scope !== scope)].slice(0, limit);
  if (!pick.length) return "";
  return "CORRECCIONES APRENDIDAS: en lecturas anteriores el usuario corrigió manualmente estos errores tuyos. Evita repetirlos (presta atención a piezas parecidas, colores y columnas):\n" +
    pick.map((c, i) => `${i + 1}. ${c.scope === scope ? "(misma fuente) " : ""}${c.diff.slice(0, 6).join("; ")}. FEN correcto: ${c.fixedFen}`).join("\n");
}
