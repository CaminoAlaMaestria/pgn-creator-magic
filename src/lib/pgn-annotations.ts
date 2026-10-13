const NAG_GLYPH: Record<string, string> = {
  "1": "!", "2": "?", "3": "!!", "4": "??", "5": "!?", "6": "?!",
  "10": "=", "13": "∞", "14": "⩲", "15": "⩱", "16": "±", "17": "∓", "18": "+−", "19": "−+",
};
const SYMBOL_NAG: Record<string, string> = {
  "⩲": "14", "+=": "14", "+/=": "14", "⩱": "15", "=+": "15", "=/+": "15",
  "±": "16", "+/-": "16", "∓": "17", "-/+": "17", "+-": "18", "+−": "18", "-+": "19", "−+": "19", "∞": "13",
};
const SAN = String.raw`(?:O-O(?:-O)?|0-0(?:-0)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=?[QRBN])?)[+#]?`;

/** Rewrites annotation glyphs into a form the board parser accepts, outside comments. */
export function normalizePgnAnnotations(pgn: string): string {
  return pgn.replace(/\{[^}]*\}|\[[^\]]*\]|;[^\n]*|[^{[;]+/g, (part) => {
    if (/^[{[;]/.test(part)) return part;
    let s = part
      .replace(new RegExp(`(${SAN})\\s+([!?]{1,2})(?=\\s|[(){}]|$)`, "g"), "$1$2")
      .replace(/(^|\s)([!?]{1,2})(?=\s|[(){}]|$)/g, (_m, sp: string, g: string) => {
        const nag = Object.entries(NAG_GLYPH).find(([, v]) => v === g)?.[0];
        return nag ? `${sp}$${nag}` : sp;
      });
    for (const [sym, nag] of Object.entries(SYMBOL_NAG).sort((a, b) => b[0].length - a[0].length)) {
      const esc = sym.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
      s = s.replace(new RegExp(`(^|\\s)${esc}(?=\\s|[(){}]|$)`, "g"), `$1$$${nag}`);
    }
    return s;
  });
}

/** Annotation glyphs for each main-line move, in order. */
export function mainLineAnnotations(pgn: string): string[] {
  const body = normalizePgnAnnotations(pgn).replace(/\[[^\]]*\]/g, " ").replace(/\{[^}]*\}/g, " ").replace(/;[^\n]*/g, " ");
  const out: string[] = [];
  let depth = 0;
  for (const m of body.matchAll(/[()]|\$\d+|[^\s()]+/g)) {
    const t = m[0];
    if (t === "(") { depth++; continue; }
    if (t === ")") { depth--; continue; }
    if (depth > 0) continue;
    if (t.startsWith("$")) {
      const g = NAG_GLYPH[t.slice(1)];
      if (g && out.length) out[out.length - 1] += (out[out.length - 1] && !/^[!?]/.test(g) ? " " : "") + g;
      continue;
    }
    const mv = new RegExp(`^(?:\\d+\\.+)?(${SAN})([!?]{1,2})?$`).exec(t);
    if (mv) out.push(mv[2] ?? "");
  }
  return out;
}
