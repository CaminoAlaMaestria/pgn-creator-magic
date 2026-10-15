export type PgnDatabase = { id: string; name: string; pgn: string; updated: number };
const KEY = "pgn-scribe-databases";

export function loadDatabases(): PgnDatabase[] {
  try { const d = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(d) ? d : []; } catch { return []; }
}
export function saveDatabases(d: PgnDatabase[]) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { throw new Error("No queda espacio en el navegador para guardar la base."); }
}
export function countGames(pgn: string) { return (pgn.match(/\[Event /g) ?? []).length; }
