// Browser-only Stockfish loader. Always resolves the newest published version.
export type EngineProfile = { id: string; name: string; depth: number; multipv: number; variant: "lite-single" | "asm" };
export type EngineLine = { multipv: number; depth: number; score: string; cp: number; pv: string[] };

const PROFILES_KEY = "pgn-scribe-engines";
export const DEFAULT_PROFILES: EngineProfile[] = [
  { id: "sf-default", name: "Stockfish (última versión)", depth: 18, multipv: 1, variant: "lite-single" },
  { id: "sf-fast", name: "Rápido (errores graves)", depth: 12, multipv: 1, variant: "lite-single" },
  { id: "sf-deep", name: "Profundo (3 líneas)", depth: 24, multipv: 3, variant: "lite-single" },
];
export function loadProfiles(): EngineProfile[] {
  try { const p = JSON.parse(localStorage.getItem(PROFILES_KEY) ?? "null"); return Array.isArray(p) && p.length ? p : DEFAULT_PROFILES; } catch { return DEFAULT_PROFILES; }
}
export function saveProfiles(p: EngineProfile[]) { localStorage.setItem(PROFILES_KEY, JSON.stringify(p)); }

let latest: Promise<{ version: string; files: string[] }> | null = null;
export function latestStockfish() {
  latest ??= fetch("https://unpkg.com/stockfish@latest/?meta")
    .then((r) => r.json())
    .then((m: { version: string; files: { path: string }[] }) => ({ version: m.version, files: m.files.map((f) => f.path) }));
  return latest;
}

export async function createEngine(variant: EngineProfile["variant"], onLine: (l: string) => void) {
  const { version, files } = await latestStockfish();
  const js = files.find((f) => f.startsWith("/bin/") && f.endsWith(`-${variant}.js`));
  if (!js) throw new Error("No se encontró el motor");
  const base = `https://unpkg.com/stockfish@${version}`;
  const wasm = base + js.replace(/\.js$/, ".wasm");
  const blob = new Blob([`importScripts(${JSON.stringify(base + js)});`], { type: "application/javascript" });
  const url = URL.createObjectURL(blob) + (variant === "asm" ? "" : "#" + encodeURIComponent(wasm));
  const w = new Worker(url);
  w.onmessage = (e) => onLine(String(e.data));
  w.postMessage("uci");
  return { worker: w, version };
}

export function parseInfo(line: string, fen: string): EngineLine | null {
  if (!line.startsWith("info") || !line.includes(" pv ")) return null;
  const depth = +(line.match(/ depth (\d+)/)?.[1] ?? 0);
  const multipv = +(line.match(/ multipv (\d+)/)?.[1] ?? 1);
  const sc = line.match(/ score (cp|mate) (-?\d+)/);
  if (!sc) return null;
  const blackToMove = fen.split(" ")[1] === "b";
  let v = +sc[2]!;
  if (blackToMove) v = -v; // always from White's point of view
  const score = sc[1] === "mate" ? `M${v}` : (v > 0 ? "+" : "") + (v / 100).toFixed(2);
  const cp = sc[1] === "mate" ? (v > 0 ? 10000 : -10000) : v;
  const pv = line.split(" pv ")[1]!.trim().split(/\s+/);
  return { multipv, depth, score, cp, pv };
}
