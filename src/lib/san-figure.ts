/**
 * Sustituye la letra de pieza de una jugada SAN por su figura de ajedrez, solo
 * para MOSTRARLA en pantalla. El PGN se sigue guardando en SAN (Nf3), que es lo
 * que entienden Lichess, ChessBase y el resto de programas.
 */
export type SanFigure = { glyph: string; rest: string };
export type Notation = "en" | "es";

const WHITE: Record<string, string> = { K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘" };
const BLACK: Record<string, string> = { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞" };
// Ni el peón ni el enroque llevan figura: se muestran solo como texto de la jugada.
/** Notación española → pieza SAN inglesa. «R» solo es Rey en español. */
const ES_TO_EN: Record<string, string> = { R: "K", D: "Q", T: "R", A: "B", C: "N", G: "N" };

/**
 * Separa una jugada en `glyph` (la figura) + `rest` (el resto tal cual).
 * - `white`: color de la figura (independiente de la notación).
 * - `lang`: "en" para SAN del PGN (R = torre) o "es" para lo leído en la planilla
 *   (R = rey, D = dama, T = torre, A = alfil, C = caballo).
 */
export function splitSan(input: string, white = true, lang: Notation = "en"): SanFigure {
  const san = (input ?? "").trim();
  if (!san) return { glyph: "", rest: "" };
  const map = white ? WHITE : BLACK;
  // Enroque: tampoco lleva figura, se queda tal cual (O-O, 0-0-0).
  if (/^[0O]-?[0O](-?[0O])?/.test(san)) return { glyph: "", rest: san };
  const head = san[0]!;
  // Solo una MAYÚSCULA puede ser pieza: «gxf6» o «exd5» empiezan por columna (peón).
  if (head === head.toUpperCase() && /[A-Z]/.test(head)) {
    const key = ES_TO_EN[head] && lang === "es" ? ES_TO_EN[head]! : head;
    if (map[key]) return { glyph: map[key]!, rest: san.slice(1) };
    // Errata de lectura frecuente (G por C) también fuera de español.
    if (head === "G" && map["N"]) return { glyph: map["N"]!, rest: san.slice(1) };
  }
  return { glyph: "", rest: san };
}
