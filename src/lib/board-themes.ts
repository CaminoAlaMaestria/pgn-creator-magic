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
  { id: "chessnut", name: "Chessnut" },
  { id: "fantasy", name: "Fantasy" },
  { id: "rhosgfx", name: "Rhosgfx" },
  { id: "papercut", name: "Papercut" },
  { id: "unicode", name: "Unicode clásico" },
];

export function pieceUrl(set: string, piece: string) {
  // piece: "wk", "bq"...
  return `https://lichess1.org/assets/piece/${set}/${piece[0]}${piece[1]!.toUpperCase()}.svg`;
}

const KEY = "pgn-scribe-board-style";
export type BoardStyle = { theme: string; pieces: string };
export function loadBoardStyle(): BoardStyle {
  try {
    const s: BoardStyle = { theme: "wood", pieces: "cburnett", ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
    // Sets removed for licensing reasons fall back to the default.
    if (!PIECE_SETS.some((p) => p.id === s.pieces)) s.pieces = "cburnett";
    return s;
  } catch { return { theme: "wood", pieces: "cburnett" }; }
}
export function saveBoardStyle(s: BoardStyle) { localStorage.setItem(KEY, JSON.stringify(s)); }
