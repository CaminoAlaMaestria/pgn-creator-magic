import { Chess } from "chess.js";
import { mainMoveTokens, playUntilError } from "./pgn-repair";
import { normalizeMove } from "./beam-search";

/**
 * Al fusionar una foto nueva con el PGN que ya hay, el contenido anterior NO se
 * modifica nunca: se conserva letra por letra y solo se añaden las jugadas
 * nuevas al final. Si la IA reescribe alguna jugada anterior, se ignora.
 */
/**
 * En fusión de planillas la foto nueva suele empezar repitiendo filas ya leídas.
 * Quita del principio de las jugadas nuevas las que coinciden con el final del
 * PGN anterior, para no duplicarlas. Recibe las jugadas y devuelve cuántas saltar.
 */
export function repeatedPrefix(oldSans: string[], newSans: string[]): number {
  let best = 0;
  for (let k = Math.min(oldSans.length, newSans.length, 12); k > 0; k--) {
    const tail = oldSans.slice(oldSans.length - k).join(" ");
    if (tail === newSans.slice(0, k).join(" ")) { best = k; break; }
  }
  // Si no hay coincidencia exacta, se compara la última jugada escrita con la primera nueva.
  if (!best && oldSans.length && newSans.length && oldSans[oldSans.length - 1] === newSans[0]) best = 1;
  return best;
}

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


/**
 * Comprueba la fusión de una planilla: las jugadas nuevas deben ser LEGALES y
 * CONTINUAR la partida ya escrita (desde su posición final). Devuelve las que
 * fallan o repiten, para avisar al usuario en vez de aceptar invenciones.
 */
export function checkFusion(oldPgn: string, newPgn: string): { ok: string[]; bad: string[]; repeated: string[] } {
  const games = oldPgn.split(/\n\s*\n(?=\[Event )/).filter((g) => g.trim());
  const last = games[games.length - 1] ?? "";
  const oldSans = moveTokens(last).map((t) => t.san);
  const newGames = newPgn.split(/\n\s*\n(?=\[Event )/).filter((g) => g.trim());
  const target = newGames[newGames.length - 1] ?? "";
  const newSans = moveTokens(target).map((t) => t.san);
  const ok: string[] = [];
  const bad: string[] = [];
  const repeated: string[] = [];
  // El PGN nuevo debe EMPEZAR por lo que ya estaba escrito.
  const prefixOk = oldSans.every((san, i) => newSans[i] === san);
  if (!prefixOk) {
    repeated.push(`el texto anterior no se conserva intacto`);
    return { ok, bad, repeated };
  }
  const extra = newSans.slice(oldSans.length);
  if (!extra.length) return { ok, bad, repeated };
  // Posición de partida: el final de lo ya escrito.
  const r = playUntilError(last);
  const c = new Chess(r.fens[r.fens.length - 1]!);
  for (const san of extra) {
    try { ok.push(c.move(san).san); } catch { bad.push(san); }
  }
  return { ok, bad, repeated };
}

function mainMoveTokensSafe(text: string) {
  try { return mainMoveTokens(text); } catch { return [] as { san: string; start: number; end: number }[]; }
}

/**
 * Añade jugadas (SAN) al final del movetext de una partida, antes del
 * resultado. Numeración correcta según las jugadas ya escritas.
 */
/** Jugadas de la línea principal, excluyendo resultados (*, 1-0, 0-1, 1/2-1/2). */
export function moveTokens(text: string) {
  return mainMoveTokensSafe(text).filter((t) => !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t.san));
}

export function appendSansToGame(gameText: string, sans: string[]): string {
  if (!sans.length) return gameText;
  const n = moveTokens(gameText).length;
  const partes: string[] = [];
  sans.forEach((san, k) => {
    const ply = n + k;
    if (ply % 2 === 0) partes.push(`${ply / 2 + 1}.`);
    partes.push(san);
  });
  const movetext = partes.join(" ");
  // Sin \s* al final: se comería el salto de línea y dejaría el resultado pegado.
  const res = /(1-0|0-1|1\/2-1\/2|\*)$/.exec(gameText.trimEnd());
  if (res) {
    const sinRes = gameText.trimEnd().slice(0, -res[0].length).replace(/\s+$/, "");
    return `${sinRes} ${movetext} ${res[0]}`;
  }
  return `${gameText.replace(/\s+$/, "")} ${movetext} *`;
}

/**
 * Cuántas casillas del principio de la foto nueva repiten jugadas YA escritas.
 * La segunda foto suele empezar por las últimas filas de la anterior: hay que
 * saltarlas o se duplicarían (y despistan al haz).
 */
export function overlapPlies(existingSans: string[], plies: string[][]): number {
  const norm = (s: string) => s.replace(/[+#!?]/g, "").replace(/0/g, "O");
  let best = 0;
  // La foto nueva empieza REPITIENDO el FINAL de lo ya escrito: se busca el tramo
  // más largo del final del PGN que coincide con el principio de la foto.
  for (let k = Math.min(existingSans.length, plies.length, 30); k > 0; k--) {
    const cola = existingSans.slice(existingSans.length - k).map(norm);
    let ok = true;
    for (let i = 0; i < k; i++) {
      const cands = (plies[i] ?? []).map(norm);
      if (!cands.includes(cola[i]!)) { ok = false; break; }
    }
    if (ok) { best = k; break; }
  }
  // Sin coincidencia larga: si la primera fila nueva repite la última escrita, se salta.
  if (!best && existingSans.length && plies.length) {
    const ultima = norm(existingSans[existingSans.length - 1]!);
    if ((plies[0] ?? []).map(norm).includes(ultima)) best = 1;
  }
  return best;
}


/**
 * Traduce a SAN inglés la notación de pieza española que se cuele en el PGN
 * («Ab6» → «Bb6», «Cg5» → «Ng5», «Td1» → «Rd1», «De2» → «Qe2», «Re1» → «Ke1»).
 * Solo actúa cuando la jugada es ilegal tal cual pero legal traducida: nunca
 * cambia una jugada válida en inglés.
 */
export function toEnglishSan(gameText: string): string {
  const toks = mainMoveTokensSafe(gameText);
  if (!toks.length) return gameText;
  const cambios: { start: number; end: number; texto: string }[] = [];
  const g = new Chess();
  for (const t of toks) {
    // Las jugadas con guion/espacio («N-gf3», «N g e7») se consideran notación de
    // destino y se normalizan siempre; el resto se deja tal cual si es legal.
    // «N-gf3»: letra de pieza, guion/espacio y columna de desambiguación.
    const esDestino = /^[A-Za-z][\s-]+[a-h1-8]/.test(t.san) && t.san.length > 2;
    if (!esDestino) {
      try { g.move(t.san.replace(/[+#]$/, "")); continue; } catch { /* se prueban variantes */ }
    }
    // 2) Formas normalizadas: quita guiones/espacios y traduce pieza española
    //    («Ng-e7» → Nge7, «Cg5» → Ng5, «Axe6» → Bxe6).
    let hecho = false;
    for (const cand of normalizeMove(t.san, "es")) {
      const test = new Chess(g.fen());
      let m;
      try { m = test.move(cand); } catch { continue; }
      cambios.push({ start: t.start, end: t.end, texto: m.san });
      g.loadPgn(test.pgn());
      hecho = true;
      break;
    }
    if (!hecho) break; // ilegal de verdad: se deja para el reparador
  }
  if (!cambios.length) return gameText;
  let out = gameText;
  for (const c of [...cambios].reverse()) out = out.slice(0, c.start) + c.texto + out.slice(c.end);
  return out;
}
