import { mainMoveTokens } from "./pgn-repair";

/**
 * Al fusionar una foto nueva con el PGN que ya hay, el contenido anterior NO se
 * modifica nunca: se conserva letra por letra y solo se añaden las jugadas
 * nuevas al final. Si la IA reescribe alguna jugada anterior, se ignora.
 */
export function appendPreservingOld(oldText: string, newText: string): string {
  if (!oldText.trim()) return newText;
  const norm = (t: string) => t.replace(/\s+/g, " ").trim();
  const oldNorm = norm(oldText);
  const newTrim = newText.trim();
  const newNorm = norm(newText);

  // 1) La respuesta continúa el texto anterior sin tocarlo: se añade el resto.
  if (newNorm.startsWith(oldNorm)) {
    const tail = newTrim.slice(newTrim.length - (newNorm.length - oldNorm.length)).trim();
    return tail ? oldText.replace(/\s+$/, "") + "\n\n" + tail : oldText;
  }

  // 2) Continuación de la MISMA partida: las jugadas anteriores coinciden y solo
  //    hay más jugadas al final. Se añaden esas y nada más.
  const oldToks = mainMoveTokens(oldText).map((t) => t.san);
  const newToks = mainMoveTokens(newText).map((t) => t.san);
  if (oldToks.length && newToks.length > oldToks.length && oldToks.every((m, i) => newToks[i] === m)) {
    const extra = newToks.slice(oldToks.length).map((san, k) => {
      const ply = oldToks.length + k;
      return ply % 2 === 0 ? `${ply / 2 + 1}. ${san}` : san;
    }).join(" ");
    // Se inserta antes del resultado final (*, 1-0, …) si lo hay.
    const res = /(\s*)(1-0|0-1|1\/2-1\/2|\*)(\s*)$/.exec(oldText);
    if (res) {
      const cut = oldText.length - res[0].length + res[1]!.length;
      return oldText.slice(0, cut) + " " + extra + " " + res[2]! + res[3]!;
    }
    return oldText.replace(/\s+$/, "") + " " + extra;
  }

  // 3) Misma partida (mismas cabeceras) pero con jugadas distintas: es una
  //    relectura, no contenido nuevo → se conserva lo del usuario y no se añade.
  const head = (t: string) => ["Event", "White", "Black", "Date", "Site", "Round"]
    .map((k) => new RegExp(`\\[${k} "([^"]*)"\\]`).exec(t)?.[1] ?? "")
    .join("|");
  if (head(oldText) && head(oldText) === head(newText)) return oldText;

  // 4) Juegos nuevos que no estaban ya: se añaden tal cual.
  const parts = newText.split(/\n\s*\n(?=\[Event )/);
  const fresh = parts.filter((g) => g.trim() && !oldNorm.includes(norm(g)));
  if (!fresh.length) return oldText;
  return oldText.replace(/\s+$/, "") + "\n\n" + fresh.join("\n\n").trim();
}
