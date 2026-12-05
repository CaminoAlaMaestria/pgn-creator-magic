import { splitSan, type Notation } from "@/lib/san-figure";

/**
 * Figura de una jugada para MOSTRAR en pantalla. Si la jugada no lleva figura
 * (peón o enroque) se muestra tal cual. Envuelve a splitSan para usarlo igual
 * en cualquier componente.
 */
export function MoveGlyph({ san, white, lang = "en" }: { san: string; white: boolean; lang?: Notation }) {
  const { glyph, rest } = splitSan(san, white, lang);
  if (!glyph) return <>{rest}</>;
  return <><span className="mr-1 text-base leading-none">{glyph}</span>{rest}</>;
}
