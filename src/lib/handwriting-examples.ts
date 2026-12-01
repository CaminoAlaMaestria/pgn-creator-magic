import { kvGet, kvSet } from "./kv-store";
import { Chess } from "chess.js";

export type HandwritingExample = {
  id: string;
  profileId: string;
  image: string;
  pgn: string;
  createdAt: number;
  useAsReference: boolean;
};
const KEY = "handwriting-examples-v1";
export const MAX_EXAMPLES_PER_PROFILE = 10;
export async function loadExamples(): Promise<HandwritingExample[]> {
  return (await kvGet<HandwritingExample[]>(KEY)) ?? [];
}
export async function saveExamples(examples: HandwritingExample[]): Promise<void> {
  await kvSet(KEY, examples);
}
/** Legality alone cannot certify transcription accuracy: explicit review is still required. */
export function validateExample(pgn: string): string | null {
  if (!pgn.trim()) return "El PGN está vacío.";
  try {
    const c = new Chess();
    c.loadPgn(pgn);
    if (!c.history().length) return "El PGN no contiene jugadas.";
    return null;
  } catch {
    return "El PGN contiene errores. Corrígelos antes de guardar el ejemplo.";
  }
}
export function referenceExample(examples: HandwritingExample[], profileId: string) {
  return examples.filter((e) => e.profileId === profileId && e.useAsReference)
    .sort((a, b) => b.createdAt - a.createdAt)[0];
}
