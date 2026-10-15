export type BoardTheme = { id: string; name: string; light: string; dark: string; frame: string };

export const BOARD_THEMES: BoardTheme[] = [
  { id: "wood", name: "Madera clásica", light: "#f0d9b5", dark: "#b58863", frame: "#6b4423" },
  { id: "green", name: "Verde torneo", light: "#eeeed2", dark: "#769656", frame: "#3d5229" },
  { id: "blue", name: "Azul moderno", light: "#dee3e6", dark: "#8ca2ad", frame: "#4a5d68" },
  { id: "slate", name: "Pizarra", light: "#b8bec7", dark: "#5c6370", frame: "#2b2f36" },
  { id: "sepia", name: "Pergamino", light: "#f3e7c9", dark: "#c9a66b", frame: "#8a6a3b" },
];

export const PIECE_SETS: { id: string; name: string }[] = [
  { id: "cburnett", name: "Cburnett (Lichess)" },
  { id: "merida", name: "Merida" },
  { id: "alpha", name: "Alpha" },
  { id: "staunty", name: "Staunton" },
  { id: "california", name: "California" },
  { id: "unicode", name: "Unicode clásico" },
];

export function pieceUrl(set: string, piece: string) {
  // piece: "wk", "bq"...
  return `https://lichess1.org/assets/piece/${set}/${piece[0]}${piece[1]!.toUpperCase()}.svg`;
}

const KEY = "pgn-scribe-board-style";
export type BoardStyle = { theme: string; pieces: string };
export function loadBoardStyle(): BoardStyle {
  try { return { theme: "wood", pieces: "cburnett", ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return { theme: "wood", pieces: "cburnett" }; }
}
export function saveBoardStyle(s: BoardStyle) { localStorage.setItem(KEY, JSON.stringify(s)); }
