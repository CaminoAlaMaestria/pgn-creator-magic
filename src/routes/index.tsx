import { ThemeToggle } from "@/components/ThemeToggle";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Download, FilePlus, FileUp, Loader2, RefreshCw, ClipboardPaste, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PgnEditor, locatePgnError } from "@/components/PgnEditor";
import { ChessBoard } from "@/components/ChessBoard";
import { convertToPgn } from "@/lib/pgn.functions";
import { correctionsPrompt, recordCorrection } from "@/lib/fen-learning";
import { mainLineAnnotations, normalizePgnAnnotations } from "@/lib/pgn-annotations";
import { formatTime, parseMoveTree, type MoveNode } from "@/lib/pgn-tree";
import { HandwritingProfiles, type HandwritingProfile } from "@/components/HandwritingProfiles";
import { loadExamples, saveExamples, referenceExample, validateExample, MAX_EXAMPLES_PER_PROFILE, type HandwritingExample } from "@/lib/handwriting-examples";
import { BoardEditor } from "@/components/BoardEditor";
import { EnginePanel } from "@/components/EnginePanel";
import { DatabasePanel } from "@/components/DatabasePanel";
import { BOARD_THEMES, PIECE_SETS, loadBoardStyle, saveBoardStyle, type BoardStyle } from "@/lib/board-themes";
import { Pencil } from "lucide-react";
import { OpeningTree } from "@/components/OpeningTree";
import { insertAnalysis, marksAt, setMarksAt, type AnalysisLine } from "@/lib/engine-pgn";
import { TournamentTools } from "@/components/TournamentTools";
import { loadDatabases } from "@/lib/pgn-databases";
import { beamSearch, withMovetext, coverage, normalizeMove } from "@/lib/beam-search";
import { splitSan } from "@/lib/san-figure";
import { appendPreservingOld, checkFusion, repeatedPrefix, appendSansToGame, overlapPlies, toEnglishSan, moveTokens } from "@/lib/pgn-merge";
import { LanguagePicker, useLang } from "@/components/LanguagePicker";
import { MoveBoard } from "@/components/MoveBoard";
import { playUntilError, mainMoveTokens, suggestMoves, resolveManual, type MoveTok, type Suggestion } from "@/lib/pgn-repair";
import { legendText } from "@/lib/legend-i18n";
import { tr } from "@/lib/i18n";

/** Traduce los mensajes fijos del reparador (llegan en español desde la librería). */
function translateRepair(msg: string, lang: Parameters<typeof tr>[0]): string {
  if (msg.startsWith("Escribe una jugada")) return tr(lang, "escribe_jugada");
  if (msg.startsWith("La posición no es válida")) return tr(lang, "posicion_invalida");
  return msg
    .replace(/es ambigua:/, `${tr(lang, "ambigua")}:`)
    .replace(/no es una jugada legal aquí \(([0-9]+) jugadas posibles\)/, `${tr(lang, "no_legal")} ($1 ${tr(lang, "jugadas_posibles")})`);
}

function MoveLine({ nodes, activeFen, onPick, main }: { nodes: MoveNode[]; activeFen?: string | undefined; onPick: (n: MoveNode, main: boolean, idx: number) => void; main?: boolean }) {
  return (
    <>
      {nodes.map((n, i) => (
        <span key={n.id}>
          {(n.white || i === 0) && <span className="text-muted-foreground">{n.moveNumber}{n.white ? "." : "..."} </span>}
          <button
            onClick={() => onPick(n, !!main, i)}
            title={n.san}
            className={`rounded px-1 ${activeFen === n.fen ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
          >
            <span className="text-base leading-none">{splitSan(n.san, n.white).glyph}</span>{splitSan(n.san, n.white).rest}{n.glyph}
          </button>
          {(n.time || n.clock) && (
            <span className="ml-0.5 rounded bg-muted px-1 text-[11px] text-muted-foreground" title={n.time ? "Tiempo consumido" : "Reloj restante"}>
              ⏱ {formatTime((n.time ?? n.clock)!)}
            </span>
          )}{" "}
          {n.variations.map((v, k) => (
            <span key={k} className={main ? "my-1 block border-l-2 border-primary/30 pl-3 text-muted-foreground" : "text-muted-foreground"}>
              ( <MoveLine nodes={v} activeFen={activeFen} onPick={onPick} /> ){" "}
            </span>
          ))}
        </span>
      ))}
    </>
  );
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PGN Scribe — Convierte documentos de ajedrez a PGN" },
      { name: "description", content: "Convierte PDF, Word, texto o capturas de pantalla en archivos PGN con jugadas, comentarios y diagramas." },
      { property: "og:title", content: "PGN Scribe — Documentos de ajedrez a PGN" },
      { property: "og:description", content: "Sube un PDF, Word, texto o captura y obtén un PGN listo para tu base de datos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Game = { headers: Record<string, string | undefined>; fens: string[]; sans: string[]; error?: string; repair?: { token: MoveTok; written: string; suggestions: Suggestion[] } };

function splitGames(pgn: string): string[] {
  return pgn
    .split(/\n\s*\n(?=\s*\[Event )/)
    .map((s) => s.trim())
    .filter(Boolean);
}

type Alt = { pgn: string; score: number; fixes: number };

/** Reconstruye una partida cruzando las lecturas de la planilla (plies) con jugadas legales.
 *  `doc` es el PGN completo (puede contener otras partidas en modo fusión): cada lectura
 *  alternativa se devuelve sobre el documento entero. Null si la versión de la IA es
 *  al menos tan larga como la reconstrucción fiel. */
async function reconstructGame(plies: string[][], gameText: string, doc: string): Promise<{ pgn: string; alts: Alt[]; stop?: string; reads: string[][] } | null> {
  const { analyzeOnce } = await import("@/lib/engine-once");
  const evaluate = (f: string) => Promise.race([analyzeOnce(f, 7).then((l) => l?.cp ?? null), new Promise<null>((res) => setTimeout(() => res(null), 3000))]);
  const startFen = /\[FEN "([^"]+)"\]/.exec(gameText)?.[1];
  const lines = await beamSearch(plies, { lang: "auto", evaluate, keep: 3, ...(startFen ? { startFen } : {}) });
  const aiLegal = playUntilError(gameText, startFen).sans.length;
  if (!lines[0] || lines[0].moves.length < aiLegal) return null;
  const wrap = (gamePgn: string) => (gamePgn === doc || !doc.includes(gameText) ? gamePgn : doc.replace(gameText, () => gamePgn));
  const alts: Alt[] = lines.map((l) => { const g = withMovetext(gameText, l); return { pgn: wrap(g), score: l.score, fixes: l.moves.filter((m) => m.corrected).length }; });
  // Aviso honesto: la lectura se detuvo porque la casilla escrita no encaja con ninguna jugada legal.
  const cov = coverage(plies, lines);
  let stop: string | undefined;
  if (cov.stoppedAt !== null && cov.read > cov.placed) {
    const missed = plies[cov.placed];
    const written = (missed ?? []).filter((c) => String(c ?? "").trim()).map((c) => `«${c}»`).join(" / ");
    stop = `Lectura detenida en la casilla ${cov.placed + 1} de ${cov.read}${written ? ` (escrito: ${written})` : ""}: según lo leído en las filas anteriores, ahí no hay ninguna jugada legal que se parezca a lo escrito. No se ha inventado nada a partir de ahí. Revisa las filas cercanas con el reparador — muchas veces la letra dudosa está en una jugada ANTERIOR, no en esa.`;
  }
  // Lecturas de la planilla en el orden de la partida reconstruida: se ofrecen junto a
  // la mostrada para que el usuario elija (o escriba la suya) en el reparador.
  const reads = (lines[0]?.moves ?? []).map((m) => (m.reads ?? []).filter((c) => String(c ?? "").trim())).map((r) => r.length ? r : []);
  return { pgn: alts[0]!.pgn, alts, reads, ...(stop ? { stop } : {}) };
}

/** Quita las N primeras jugadas del movetext de un PGN (los tags se conservan). */
function skipRepeatedMoves(text: string, n: number): string {
  const toks = mainMoveTokens(text);
  if (n <= 0 || toks.length <= n) return text;
  // Empieza el movetext en la jugada n+1, renumerando desde la jugada real.
  const first = toks[n]!;
  const num = Math.floor(n / 2) + 1;
  const body = text.slice(first.start).replace(/^[\s.]*/, "");
  const tags = text.slice(0, text.indexOf(first.san, Math.max(0, text.indexOf("]"))));
  const tagBlock = tags.includes("[Event") ? tags.slice(0, tags.lastIndexOf("\n") + 1) : "";
  const ply = n % 2 === 0 ? `${num}. ` : `${num}... `;
  return `${tagBlock.trimEnd()}\n\n${ply}${body}`;
}

/**
 * Fusiona una foto nueva con la partida ya escrita: la posición de arranque es
 * la FINAL del PGN anterior, se saltan las filas que repiten lo ya escrito y
 * solo se aceptan jugadas nuevas que encajen exactamente con la planilla.
 * Devuelve null si no hay ninguna lectura fiable (entonces no se añade nada).
 */
async function reconstructContinuation(
  plies: string[][],
  oldPgn: string,
  newText: string,
): Promise<{ pgn: string; reads: string[][]; stop?: string } | null> {
  const games = splitGames(oldPgn);
  const oldGame = games[games.length - 1] ?? "";
  const oldSans = mainMoveTokens(oldGame).map((m) => m.san);
  // Posición final real de lo ya escrito (si es ilegal, se para en la última buena).
  const r = playUntilError(oldGame);
  const startFen = r.fens[r.fens.length - 1] ?? new Chess().fen();
  // Filas que la foto repite de la transcripción anterior: se saltan.
  const skip = overlapPlies(oldSans, plies);
  const fresh = plies.slice(skip).filter((p) => p.some((c) => String(c ?? "").trim()));
  if (!fresh.length) return { pgn: oldPgn, reads: [], stop: "Esta foto no contiene jugadas nuevas: todas sus filas ya estaban en el PGN." };
  const lines = await beamSearch(fresh, { lang: "auto", keep: 1, startFen });
  const best = lines[0];
  if (!best || !best.moves.length) {
    return { pgn: oldPgn, reads: [], stop: "Las filas nuevas no encajan con la posición de la partida: no se ha añadido nada inventado." };
  }
  // Solo las jugadas que son LECTURA EXACTA de lo escrito: si alguna se eligió por
  // parecido, no se acepta (sería adivinar).
  const dudosas = best.moves.filter((m) => m.corrected).map((m) => m.san);
  const sans = best.moves.map((m) => m.san);
  const reads = best.moves.map((m) => (m.reads ?? []).filter((c) => String(c ?? "").trim()));
  const nuevo = appendSansToGame(oldPgn, sans);
  const stop = dudosas.length
    ? `${dudosas.length} jugada(s) de esta foto no coinciden exactamente con lo escrito (${dudosas.slice(0, 6).join(", ")}). Se han añadido SIN inventar: compruébalas con la planilla antes de guardar.`
    : undefined;
  return { pgn: nuevo, reads, ...(stop ? { stop } : {}) };
}

function parseGame(text: string): Game {
  const c = new Chess();
  try {
    c.loadPgn(normalizePgnAnnotations(text));
    const headers = c.getHeaders() as Record<string, string>;
    const hist = c.history({ verbose: true });
    const first = hist[0];
    const fens = first ? [first.before, ...hist.map((m) => m.after)] : [c.fen()];
    const notes = mainLineAnnotations(text);
    return { headers, fens, sans: hist.map((m, i) => m.san + (notes[i] ?? "")) };
  } catch (e) {
    const headers: Record<string, string> = {};
    for (const m of text.matchAll(/\[(\w+)\s+"([^"]*)"\]/g)) {
      if (m[1] && m[2] !== undefined) headers[m[1]] = m[2];
    }
    let fen = new Chess().fen();
    if (headers["FEN"]) {
      try { fen = new Chess(headers["FEN"]).fen(); } catch {}
    }
    const error = e instanceof Error ? e.message : String(e);
    try {
      const r = playUntilError(text, fen);
      if (r.errorIndex !== undefined && r.token)
        return { headers, fens: r.fens, sans: r.sans, error, repair: { token: r.token, written: r.written!, suggestions: r.suggestions! } };
    } catch {}
    return { headers, fens: [fen], sans: [], error };
  }
}

/**
 * Recorta la hoja de papel (región clara más grande) y la amplía para que la letra
 * llegue nítida al servicio de IA. Una planilla que ocupa un tercio de la foto
 * tiene letras de ~14 px: con el recorte pasan a ~30-40 px y dejan de confundirse
 * g/a, h/f, R/D. Si no se detecta una región clara fiable, se envía la foto entera.
 */
async function shrinkImage(file: File, scoresheet = false): Promise<{ filename: string; data: string } | null> {
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("decode")); i.src = url; });
    URL.revokeObjectURL(url);
    const W = img.naturalWidth, H = img.naturalHeight;

    // 1) Localizar el papel: miniaturas + umbral de brillo + proyecciones de fila/columna.
    let box = { x: 0, y: 0, w: W, h: H };
    if (scoresheet) try {
      const aw = 320, ah = Math.max(1, Math.round((H / W) * 320));
      const a = document.createElement("canvas"); a.width = aw; a.height = ah;
      const actx = a.getContext("2d")!; actx.drawImage(img, 0, 0, aw, ah);
      const px = actx.getImageData(0, 0, aw, ah).data;
      const lum = new Float32Array(aw * ah);
      for (let i = 0, j = 0; i < px.length; i += 4, j++) lum[j] = 0.299 * (px[i] ?? 0) + 0.587 * (px[i + 1] ?? 0) + 0.114 * (px[i + 2] ?? 0);
      const sorted = Array.from(lum).sort((p, q) => p - q);
      const thr = sorted[Math.floor(sorted.length * 0.55)] ?? 128;
      const rows = new Float32Array(ah), cols = new Float32Array(aw);
      for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) if ((lum[y * aw + x] ?? 0) > thr) { rows[y] = (rows[y] ?? 0) + 1; cols[x] = (cols[x] ?? 0) + 1; }
      const ry: number[] = [], rx: number[] = [];
      for (let y = 0; y < ah; y++) if ((rows[y] ?? 0) / aw > 0.3) ry.push(y);
      for (let x = 0; x < aw; x++) if ((cols[x] ?? 0) / ah > 0.3) rx.push(x);
      if (ry.length > ah * 0.2 && rx.length > aw * 0.2) {
        const y0 = ry[0]!, y1 = ry[ry.length - 1]!, x0 = rx[0]!, x1 = rx[rx.length - 1]!;
        const mx = Math.round((x1 - x0 + 1) * 0.04), my = Math.round((y1 - y0 + 1) * 0.04);
        const sx = W / aw, sy = H / ah;
        const bx = Math.max(0, Math.round((x0 - mx) * sx)), by = Math.max(0, Math.round((y0 - my) * sy));
        const bw = Math.min(W - bx, Math.round((x1 - x0 + 1 + 2 * mx) * sx)), bh = Math.min(H - by, Math.round((y1 - y0 + 1 + 2 * my) * sy));
        // Solo si el recorte es sustancial (menos del 90% del área) y no diminuto.
        if (bw * bh > W * H * 0.08 && bw * bh < W * H * 0.9) box = { x: bx, y: by, w: bw, h: bh };
      }
    } catch { /* sin recorte */ }

    // 2) Escalar: recorte ampliado hasta 3000 px de lado (máx. 3x) o reducido si es enorme.
    const scale = Math.min(3, 3000 / Math.max(box.w, box.h));
    const noChange = box.w === W && box.h === H && scale >= 1 && file.size <= 6 * 1024 * 1024 && (file.type === "image/jpeg" || file.type === "image/png");
    if (noChange) return null; // ya adecuada
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(box.w * scale));
    c.height = Math.max(1, Math.round(box.h * scale));
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height);
    return { filename: (file.name.replace(/\.[^.]+$/, "") || "planilla") + ".jpg", data: c.toDataURL("image/jpeg", 0.92) };
  } catch {
    return null; // p. ej. HEIC no decodificable: se envía el original
  }
}

async function fileToPayload(file: File, scoresheet = false) {
  const name = file.name.toLowerCase();
  const b64 = (buf: ArrayBuffer) => {
    let s = "";
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
  };
  if (file.type === "application/pdf" || name.endsWith(".pdf"))
    return { kind: "pdf" as const, filename: file.name, data: b64(await file.arrayBuffer()) };
  if (file.type.startsWith("image/") || /\.(heic|heif|jpe?g|png|webp|avif)$/i.test(name)) {
    const shrunk = await shrinkImage(file, scoresheet);
    if (shrunk) return { kind: "image" as const, filename: shrunk.filename, data: shrunk.data };
    return { kind: "image" as const, filename: file.name, data: `data:${file.type || "image/jpeg"};base64,${b64(await file.arrayBuffer())}` };
  }
  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth/mammoth.browser");
    const r = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return { kind: "text" as const, filename: file.name, data: r.value };
  }
  if (name.endsWith(".doc")) throw new Error("El formato .doc antiguo no es compatible. Guárdalo como .docx o PDF.");
  return { kind: "text" as const, filename: file.name, data: await file.text() };
}

function Index() {
  const { lang, auto, t, reload } = useLang();
  const convert = useServerFn(convertToPgn);
  const aiFens = useRef(new Set<string>());
  const [pgn, setPgn] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [gi, setGi] = useState(0);
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [varFen, setVarFen] = useState<string | null>(null);
  const [scoresheet, setScoresheet] = useState(false);
  const [profileId, setProfileId] = useState("");
  const [profiles, setProfiles] = useState<HandwritingProfile[]>([]);
  const [examples, setExamples] = useState<HandwritingExample[]>([]);
  const [useExamples, setUseExamples] = useState(true);
  const [pendingExample, setPendingExample] = useState<{ image: string; filename: string } | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [referenceEnabled, setReferenceEnabled] = useState(true);
  const [repairAt, setRepairAt] = useState<number | null>(null);
  const [alts, setAlts] = useState<{ pgn: string; score: number; fixes: number }[]>([]);
  const [stopNote, setStopNote] = useState("");
  const [reads, setReads] = useState<string[][]>([]);
  const [manual, setManual] = useState("");
  const [pickAt, setPickAt] = useState<number | null>(null);
  useEffect(() => { setReviewed(false); setRepairAt(null); }, [pgn]);
  useEffect(() => { loadExamples().then(setExamples).catch(() => toast.error("No se pudieron leer los ejemplos de letra guardados.")); }, []);
  async function updateExamples(next: HandwritingExample[]) {
    await saveExamples(next);
    setExamples(next);
  }
  async function saveReviewedExample() {
    if (!pendingExample || !profileId || !reviewed) return;
    if (texts.length !== 1) { toast.error("Para guardar un ejemplo, deja solo la partida correspondiente a la foto."); return; }
    const error = validateExample(texts[0] ?? "");
    if (error) { toast.error(error); return; }
    if (examples.filter((e) => e.profileId === profileId).length >= MAX_EXAMPLES_PER_PROFILE) {
      toast.error(`El perfil ya tiene ${MAX_EXAMPLES_PER_PROFILE} ejemplos; borra uno antes de añadir otro.`); return;
    }
    const example: HandwritingExample = { id: crypto.randomUUID(), profileId, image: pendingExample.image, pgn: texts[0]!, createdAt: Date.now(), useAsReference: referenceEnabled };
    try {
      await updateExamples([...examples, example]);
      setPendingExample(null); setReviewed(false);
      toast.success("Ejemplo guardado en este dispositivo");
    } catch { toast.error("No se pudo guardar el ejemplo en este dispositivo."); }
  }
  const inputRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [best, setBest] = useState<string | undefined>(undefined);
  const [boardStyle, setBoardStyle] = useState<BoardStyle>({ theme: "wood", pieces: "cburnett" });
  useEffect(() => { setBoardStyle(loadBoardStyle()); }, []);
  function updateStyle(s: BoardStyle) { setBoardStyle(s); saveBoardStyle(s); }

  const texts = useMemo(() => splitGames(pgn), [pgn]);
  const games = useMemo(() => texts.map(parseGame), [texts]);
  const game = games[gi];
  const tree = useMemo(() => {
    const text = texts[gi];
    if (!text || !game || game.error) return null;
    try { return parseMoveTree(text, game.fens[0]); } catch { return null; }
  }, [texts, gi, game]);
  const errorRanges = useMemo(() => {
    let offset = 0;
    return texts.flatMap((text, index) => {
      const start = pgn.indexOf(text, offset);
      if (start < 0) return [];
      offset = start + text.length;
      const error = games[index]?.error;
      const tok = games[index]?.repair?.token;
      if (tok) return [{ start: start + tok.start, end: start + tok.end }];
      return error ? locatePgnError(text, error).map((range) => ({ start: start + range.start, end: start + range.end })) : [];
    });
  }, [pgn, texts, games]);

  useEffect(() => { if (gi >= games.length) setGi(0); }, [games.length, gi]);
  useEffect(() => { setVarFen(null); setPly(game ? game.fens.length - 1 : 0); }, [gi, pgn]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escritorio: moverse por la partida con las flechas del teclado.
  // Se ignora cuando el foco está en un campo de texto (editor PGN, filtros, etc.).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); setVarFen(null); setPly((p) => Math.max(0, p - 1)); }
      else if (e.key === "ArrowRight") { e.preventDefault(); setVarFen(null); setPly((p) => Math.min((game?.fens.length ?? 1) - 1, p + 1)); }
      else if (e.key === "Home") { e.preventDefault(); setVarFen(null); setPly(0); }
      else if (e.key === "End") { e.preventDefault(); setVarFen(null); setPly((game?.fens.length ?? 1) - 1); }
      else if (e.key === "ArrowUp" && games.length > 1) { e.preventDefault(); setGi((i) => Math.max(0, i - 1)); }
      else if (e.key === "ArrowDown" && games.length > 1) { e.preventDefault(); setGi((i) => Math.min(games.length - 1, i + 1)); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [game, games.length]);

  async function handleFile(file: File) {
    setBusy(true);
    setPendingExample(null); setReviewed(false); setAlts([]); setStopNote(""); setReads([]); setManual("");
    setFileName(file.name);
    setPreview(file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
    try {
      if (file.size > 15 * 1024 * 1024) throw new Error("El archivo supera 15 MB.");
      const payload = await fileToPayload(file, scoresheet);
      if (payload.kind === "text" && !payload.data.trim()) throw new Error("El documento no contiene texto.");
      const profile = profiles.find((p) => p.id === profileId);
      let example = scoresheet && useExamples && profile ? referenceExample(examples, profile.id) : undefined;
      if (example && payload.data.length + example.image.length + (profile?.image.length ?? 0) > 17_000_000) {
        toast.info("Las imágenes son demasiado grandes para añadir el ejemplo de referencia; se enviará solo la planilla y la muestra de letra.");
        example = undefined;
      }
      const r = await convert({ data: { ...payload, existing: pgn, scoresheet, corrections: correctionsPrompt("documentos"), ...(scoresheet && profile ? { handwriting: { name: profile.name, image: profile.image, transcription: profile.transcription } } : {}), ...(example ? { handwritingExample: { image: example.image, pgn: example.pgn } } : {}) } });
      if (scoresheet && payload.kind === "image" && !pgn.trim()) setPendingExample({ image: payload.data, filename: file.name });
      else if (scoresheet && pgn.trim()) toast.info("Para guardar la planilla como ejemplo, conviértela en un PGN nuevo, sin contenido previo.");
      for (const m of r.pgn.matchAll(/\[FEN "([^"]+)"\]/g)) aiFens.current.add(m[1]!);
      let out = r.pgn.trim();
      let recStop: string | null = null;
      // Si algo falla en la fusión, se conserva EXACTAMENTE lo que ya había.
      let descartar = false;
      // Ninguna jugada puede quedar en notación española dentro del PGN (p. ej. «Ab6+»).
      out = toEnglishSan(out);
      if (scoresheet && r.plies?.length) {
        // Reconstrucción desde los plies: la partida única si el editor estaba vacío,
        // o la continuación de la última si se está fusionando.
        const gamesOut = splitGames(out);
        if (!pgn.trim()) {
          const target = gamesOut.length === 1 ? gamesOut[0] : undefined;
          if (target) {
            toast.info(t("reconstruyendo"));
            const rec = await reconstructGame(r.plies, target, out);
            if (rec) { setAlts(rec.alts); setReads(rec.reads); setStopNote(rec.stop ?? ""); out = rec.pgn; }
          }
        } else {
          // FUSIÓN: el haz tiene que arrancar donde acaba el PGN anterior y recibir
          // SOLO las jugadas nuevas. Antes arrancaba de la posición inicial y releía
          // todo, y por eso se inventaban jugadas a partir de la segunda foto.
          const rec = await reconstructContinuation(r.plies, pgn, out);
          if (rec) {
            setAlts([]); setReads(rec.reads); setStopNote(rec.stop ?? ""); recStop = rec.stop ?? null; out = rec.pgn;
            // Verificación final: si algo de lo añadido no encaja con la posición,
            // se descarta TODO lo nuevo y se conserva lo que ya había.
            const chk = checkFusion(pgn, out);
            if (chk.bad.length) {
              setStopNote(`Atención: ${chk.bad.length} jugada(s) de esta foto no encajan con la posición (${chk.bad.slice(0, 5).join(", ")}). No se ha añadido nada para no inventar. Revisa esas filas en la planilla o añádelas moviendo las piezas.`);
              descartar = true;
            }
          }
          else {
            // Sin lectura fiable de la continuación no se añade nada: se conserva el
            // PGN tal cual y se avisa. Nunca jugadas inventadas.
            setStopNote("No se ha podido leer esta foto como continuación de la partida: las filas nuevas no encajan con la posición alcanzada. No se ha añadido nada inventado. Repite la foto más cerca y plana, o añade esas jugadas moviendo las piezas (botón ♟ Añadir moviendo piezas).");
            descartar = true;
          }
        }
      }
      {
        // LÍMITE DURO: jamás más jugadas de las casillas realmente escritas en la
        // foto (más las que ya había al fusionar). Así no se puede "completar" el
        // registro con jugadas inventadas.
        const escritas = (r.plies ?? []).filter((p) => p.some((c) => String(c ?? "").trim())).length;
        const previas = pgn.trim() ? mainMoveTokens(splitGames(pgn).at(-1) ?? "").length : 0;
        const tope = escritas + previas;
        if (tope > 0 && out !== pgn) {
          const toks = moveTokens(splitGames(out).at(-1) ?? "");
          if (toks.length > tope) {
            const ultima = toks[tope - 1];
            const cortado = ultima ? out.slice(0, ultima.end) : out;
            out = `${cortado} *`;
            out = toEnglishSan(out);
            setStopNote(`La lectura traía ${toks.length - tope} jugada(s) más de las escritas en la planilla: se han quitado (no se rellena lo que no está escrito).`);
          }
        }
      }
      if (descartar) {
        // Nada de la respuesta nueva: se queda el PGN tal cual estaba.
        setPgn(pgn);
        setBusy(false);
        return;
      }
      if (pgn.trim()) {
        // La foto nueva suele repetir las últimas filas ya leídas: se saltan para
        // no duplicar jugadas (solo al fusionar planillas de la MISMA partida).
        const prevGame = splitGames(pgn).at(-1) ?? "";
        const newGame = splitGames(out).at(-1) ?? "";
        // Solo si la respuesta trae la partida ya fusionada (más larga que la
        // anterior); si trae solo el fragmento nuevo, ya se saltó antes.
        const prevSans = mainMoveTokens(prevGame).map((m) => m.san);
        const newSans = mainMoveTokens(newGame).map((m) => m.san);
        if (scoresheet && prevGame && newGame && newSans.length > prevSans.length && newSans.slice(0, prevSans.length).join(" ") === prevSans.join(" ")) {
          out = skipRepeatedMoves(out, prevSans.length);
          toast.info(`Se ha conservado la partida anterior: solo se añaden las ${newSans.length - prevSans.length} jugadas nuevas.`);
        }
        // Comprobar que lo añadido continúa la partida y es legal: si no, avisar
        // en vez de aceptar jugadas inventadas en silencio.
        const chk = checkFusion(pgn, out);
        const merged = appendPreservingOld(pgn, out);
        setPgn(merged);
        setGi(Math.max(0, splitGames(merged).length - 1));
        if (chk.bad.length || chk.repeated.length) {
          const partes: string[] = [];
          if (chk.repeated.length) partes.push(`${chk.repeated.length} jugada(s) repetida(s) de la foto anterior: ${chk.repeated.slice(0, 4).join(", ")}`);
          if (chk.bad.length) partes.push(`${chk.bad.length} jugada(s) que no encajan con la posición (posible lectura inventada): ${chk.bad.slice(0, 6).join(", ")}`);
          setStopNote(`${partes.join(". ")}. Revisa esas casillas con el reparador: casi siempre la letra dudosa está en la jugada anterior, no en esa.`);
        }
      } else {
        setPgn(out);
        setGi(0);
      }
      setNotes(r.notes);
      toast.success(pgn.trim() ? "Contenido añadido al PGN" : "Conversión completada");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al convertir");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith("image/"));
      const f = item?.getAsFile();
      if (f && !busy) handleFile(new File([f], "captura.png", { type: f.type }));
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });

  function download() {
    const blob = new Blob([pgn.trim() + "\n"], { type: "application/x-chess-pgn" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (fileName.replace(/\.[^.]+$/, "") || "partidas") + ".pgn";
    a.click();
  }

  const [blind, setBlind] = useState(false);
  // Añadir jugadas moviendo piezas: se guarda el PGN de antes de entrar para poder deshacer.
  const [moveAt, setMoveAt] = useState<{ pgn: string; n: number } | null>(null);
  const [moveTab, setMoveTab] = useState(false);
  const lastAdded = useRef<{ pgn: string; total: number }>({ pgn: "", total: 0 });
  const [toolTab, setToolTab] = useState<"tree" | "tour">("tree");
  const [dbPgn, setDbPgn] = useState("");
  useEffect(() => { setDbPgn(loadDatabases().map((d) => d.pgn).join("\n\n")); }, [pgn, toolTab]);
  const allPgn = [dbPgn, pgn].filter((x) => x.trim()).join("\n\n");
  const curMarks = useMemo(() => {
    const t = texts[gi];
    if (!t || !game || game.error || varFen) return { marks: {}, arrows: [] };
    try { return marksAt(t, Math.min(ply, game.fens.length - 1)); } catch { return { marks: {}, arrows: [] }; }
  }, [texts, gi, game, ply, varFen]);
  const fen = varFen ?? game?.fens[Math.min(ply, game.fens.length - 1)] ?? new Chess().fen();

  function positionGame(f: string, h: Record<string, string | undefined> = {}) {
    const tag = (k: string, d = "?") => `[${k} "${h[k] ?? d}"]`;
    return `${tag("Event", "Posición")}\n${tag("Site")}\n${tag("Date", "????.??.??")}\n${tag("Round")}\n${tag("White")}\n${tag("Black")}\n[Result "*"]\n[SetUp "1"]\n[FEN "${f}"]\n\n*`;
  }
  function replaceBoard(f: string) {
    const cur = texts[gi];
    const g = positionGame(f, game?.headers ?? {});
    if (cur && pgn.includes(cur)) setPgn(pgn.replace(cur, () => g));
    else setPgn((p) => (p.trim() ? p.trim() + "\n\n" : "") + g);
    setEditing(false);
    const n = aiFens.current.has(fen) ? recordCorrection("documentos", fen, f) : 0;
    toast.success(n ? `Tablero sustituido · la IA aprendió ${n} corrección(es)` : "Tablero sustituido");
  }
  /** Añade una jugada (SAN) al FINAL de la partida actual, sin tocar lo anterior. */
  function appendSanToGame(san: string) {
    const cur = texts[gi];
    if (!cur) return;
    const c = new Chess();
    try { c.loadPgn(normalizePgnAnnotations(cur)); } catch { return; }
    c.move(san);
    const resto = /(1-0|0-1|1\/2-1\/2|\*)\s*$/.exec(cur);
    const motivo = (c.isCheckmate() ? "1-0" : c.isDraw() ? "1/2-1/2" : null);
    const sinResultado = resto ? cur.slice(0, cur.length - resto[0].length).replace(/\s+$/, "") : cur.replace(/\s+$/, "");
    const nuevo = motivo ? `${sinResultado} ${c.history().slice(-1)[0]} ${motivo}` : `${sinResultado} ${c.history().slice(-1)[0]} ${resto?.[1] ?? "*"}`;
    setPgn(pgn.replace(cur, () => nuevo));
  }
  function startMoveEntry() {
    if (!moveAt) setMoveAt({ pgn, n: texts[gi]?.length ?? 0 });
    else setMoveAt(null);
  }
  function undoLastAdded() {
    if (!moveAt) return;
    setPgn(moveAt.pgn);
    setMoveAt({ ...moveAt });
    toast.info(t("deshecho"));
  }

  function addAnalysis(lines: AnalysisLine[]) {
    const cur = texts[gi];
    if (!cur || !game || game.error) {
      setPgn((p) => (p.trim() ? p.trim() + "\n\n" : "") + insertAnalysis(positionGame(fen), 0, fen, lines));
      setGi(games.length);
    } else if (varFen) {
      toast.error("Vuelve a la línea principal para insertar el análisis.");
      return;
    } else { const next = insertAnalysis(cur, Math.min(ply, game.fens.length - 1), fen, lines); setPgn(pgn.replace(cur, () => next)); };
    toast.success(lines.length > 1 ? `${lines.length} líneas añadidas al PGN` : "Mejor línea añadida al PGN");
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-5">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <a href="/icon-512.png" download="pgn-scribe-icon-512.png" title="Descargar icono (512×512 PNG)">
                <img src="/icon-512.png" alt="PGN Scribe" width={40} height={40} className="h-10 w-10 rounded-lg" />
              </a>
              <div>
                <h1 className="font-display text-2xl font-semibold tracking-tight">PGN Scribe</h1>
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{t("app_sub")}</p>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <LanguagePicker lang={lang} auto={auto} onChange={reload} />
              <ThemeToggle />
            </div>
            {/* Accesos secundarios: Duelo y Biblioteca comparten fila; el aula tiene la suya. */}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link to="/leyendas" className="flex min-h-10 w-full items-center justify-center rounded-md border border-primary px-2 py-1.5 text-center text-xs font-semibold leading-tight text-primary hover:bg-primary/10 sm:text-sm">⚔️ {t("duelo")}</Link>
              <Link to="/libros" className="flex min-h-10 w-full items-center justify-center rounded-md border border-primary px-2 py-1.5 text-center text-xs font-semibold leading-tight text-primary hover:bg-primary/10 sm:text-sm">📚 {t("biblioteca")}</Link>
            </div>
            <Link to="/escuela" className="mt-2 flex min-h-10 w-full items-center justify-center rounded-md border border-primary px-3 py-1.5 text-center text-xs font-semibold leading-tight text-primary hover:bg-primary/10 sm:text-sm">
              ♟ Escuela de Ajedrez · Primitiva Xàtiva
            </Link>
          </div>
          {pgn && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  if (!confirm("¿Empezar un PGN nuevo? Se borrará el actual (descárgalo antes si lo necesitas).")) return;
                  setPgn(""); setNotes(""); setAlts([]); setFileName(""); setPreview(null); setPendingExample(null); setGi(0);
                }}
                className="gap-2"
              ><FilePlus className="h-4 w-4" />Nuevo PGN</Button>
              <Button onClick={download} className="gap-2"><Download className="h-4 w-4" />{t("descargar_pgn")}</Button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-8 px-6 py-8 lg:grid-cols-[1fr_1.1fr]">
        <section className="space-y-6">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && !busy) handleFile(f); }}
            onClick={() => !busy && inputRef.current?.click()}
            className="cursor-pointer rounded-xl border-2 border-dashed border-primary/40 bg-card p-8 text-center transition hover:border-primary hover:bg-accent/40"
          >
            <input
              ref={inputRef}
              type="file"
              hidden
              accept=".pdf,.docx,.doc,.txt,.pgn,.md,.rtf,image/*"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
            />
            {busy ? (
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="font-medium">{pgn.trim() ? "Fusionando" : "Analizando"} {fileName}…</p>
                <p className="text-sm text-muted-foreground">Leyendo jugadas, comentarios y diagramas. Puede tardar un minuto.</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <FileUp className="h-10 w-10 text-primary" />
                <p className="font-display text-xl">{pgn.trim() ? t("sin_contenido") : t("subir")}</p>
                <p className="text-sm text-muted-foreground">PDF, Word (.docx), TXT o imagen. Arrastra aquí o haz clic.</p>
                {!scoresheet && (
                  <p className="rounded-md border border-border bg-muted/60 px-3 py-1.5 text-xs text-muted-foreground">
                    {t("aviso_planilla")}
                  </p>
                )}
                <label onClick={(e) => e.stopPropagation()} className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
                  <Camera className="h-4 w-4" />{t("hacer_foto")}
                  <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }} />
                </label>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><ClipboardPaste className="h-3.5 w-3.5" />También puedes pegar una captura con Ctrl+V</p>
              </div>
            )}
          </div>

          <HandwritingProfiles scoresheet={scoresheet} onScoresheet={setScoresheet} selectedId={profileId} onSelect={setProfileId} onProfiles={setProfiles} profiles={profiles} onDelete={async (id) => updateExamples(examples.filter((e) => e.profileId !== id))} />
          {scoresheet && profileId && <div className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
            <label className="flex items-start gap-2"><input type="checkbox" checked={useExamples} onChange={(e) => setUseExamples(e.target.checked)} className="mt-1 accent-primary" />
              <span>Usar el ejemplo corregido más reciente del perfil como contexto en futuras conversiones. La imagen y su PGN se enviarán al servicio de IA junto con la nueva planilla.</span>
            </label>
            <p className="text-xs text-muted-foreground">Se guardan en este dispositivo. Son ejemplos de contexto; no entrenan el modelo ni garantizan aciertos. Puedes reservar ejemplos para pruebas o borrarlos.</p>
            {examples.filter((e) => e.profileId === profileId).map((e) => <div key={e.id} className="flex flex-wrap items-center gap-2 rounded border p-2 text-xs">
              <span>Ejemplo {new Date(e.createdAt).toLocaleDateString()} {e.useAsReference ? "· referencia" : "· reservado para pruebas"}</span>
              <Button size="sm" variant="outline" onClick={async () => { try { await updateExamples(examples.map((x) => x.id === e.id ? { ...x, useAsReference: !x.useAsReference } : x)); } catch { toast.error("No se pudo actualizar el ejemplo."); } }}>{e.useAsReference ? "Reservar para pruebas" : "Usar como referencia"}</Button>
              <Button size="sm" variant="ghost" onClick={async () => { if (!confirm("¿Borrar este ejemplo guardado?")) return; try { await updateExamples(examples.filter((x) => x.id !== e.id)); } catch { toast.error("No se pudo borrar el ejemplo."); } }}>Borrar</Button>
            </div>)}
          </div>}

          {pendingExample && <div className="space-y-3 rounded-xl border border-primary/40 bg-card p-4 text-sm">
            <h3 className="font-semibold">¿Ayudar a mejorar futuras lecturas?</h3>
            <p>Revisa y corrige la partida de «{pendingExample.filename}» en el editor. Puedes guardar la foto y el PGN corregido como ejemplo para tu perfil. Guardarlo es opcional: comprobar que las jugadas son legales no garantiza que estén bien leídas.</p>
            {!profileId && <p className="text-muted-foreground">Selecciona o crea un perfil de letra arriba para guardar el ejemplo.</p>}
            <label className="flex items-start gap-2"><input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} className="mt-1 accent-primary" />He comparado el PGN con la planilla y corregido los errores.</label>
            <label className="flex items-start gap-2"><input type="checkbox" checked={referenceEnabled} onChange={(e) => setReferenceEnabled(e.target.checked)} className="mt-1 accent-primary" />Permitir usar este ejemplo como referencia en futuras conversiones. Si lo desmarcas, quedará reservado para pruebas.</label>
            <p className="text-xs text-muted-foreground">Se guarda en este navegador. Cuando se use como referencia, la foto y el PGN se enviarán al servicio de IA. Esto no entrena el modelo.</p>
            <div className="flex gap-2"><Button size="sm" disabled={!profileId || !reviewed} onClick={saveReviewedExample}>Guardar ejemplo revisado</Button><Button size="sm" variant="ghost" onClick={() => setPendingExample(null)}>Ahora no</Button></div>
          </div>}

          {preview && <img src={preview} alt="Captura subida" className="max-h-64 w-full rounded-lg border border-border object-contain" />}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-display text-lg">{t("editor_pgn")}</h2>
              <span className="text-xs text-muted-foreground">{games.length} partida(s)</span>
            </div>
            <PgnEditor
              value={pgn}
              onChange={setPgn}
              errors={errorRanges}
            />
            {notes && <p className="mt-3 rounded-md bg-muted p-3 text-sm text-muted-foreground"><strong>Notas:</strong> {notes}</p>}
          </div>
        </section>

        <section className="space-y-4">
          {games.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {games.map((g, i) => (
                <button
                  key={i}
                  onClick={() => setGi(i)}
                  className={`rounded-full border px-3 py-1 text-xs transition ${i === gi ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent"} ${g.error ? "border-destructive" : ""}`}
                >
                  {i + 1}. {g.headers["White"] ?? "?"} – {g.headers["Black"] ?? "?"}
                </button>
              ))}
            </div>
          )}

          {game && (
            <div>
              <h3 className="font-display text-xl">{game.headers["White"] ?? "?"} — {game.headers["Black"] ?? "?"}</h3>
              <p className="text-sm text-muted-foreground">
                {[game.headers["Event"], game.headers["Date"], game.headers["Result"]].filter((x) => x && x !== "?").join(" · ")}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Button size="sm" variant={editing ? "default" : "outline"} className="gap-1" onClick={() => setEditing((e) => !e)}><Pencil className="h-3 w-3" />{editing ? t("cerrar_editor") : t("editar_tablero")}</Button>
            <select aria-label="Tablero" value={boardStyle.theme} onChange={(e) => updateStyle({ ...boardStyle, theme: e.target.value })} className="ml-auto rounded border border-input bg-background px-2 py-1">
              {BOARD_THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <select aria-label="Piezas" value={boardStyle.pieces} onChange={(e) => updateStyle({ ...boardStyle, pieces: e.target.value })} className="rounded border border-input bg-background px-2 py-1">
              {PIECE_SETS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>

          {editing ? (
            <BoardEditor
              initialFen={fen}
              style={boardStyle}
              initialMarks={curMarks.marks}
              initialArrows={curMarks.arrows}
              onInsert={(f, ann, changed) => {
                const cur = texts[gi];
                if (!changed && cur && game && !game.error && !varFen) {
                  const next = setMarksAt(cur, Math.min(ply, game.fens.length - 1), ann);
                  setPgn(pgn.replace(cur, () => next));
                  setEditing(false);
                  toast.success(ann ? "Marcas guardadas en esta jugada del PGN" : "Marcas quitadas");
                } else replaceBoard(f);
              }}
              onInsertNew={(f) => {
                setPgn((p) => (p.trim() ? p.trim() + "\n\n" : "") + positionGame(f));
                setGi(games.length);
                setEditing(false);
                toast.success("Posición añadida como partida nueva");
              }}
            />
          ) : (<>
          <div className="mx-auto max-w-[520px]"><ChessBoard fen={blind ? "8/8/8/8/8/8/8/8 w - - 0 1" : fen} flipped={flipped} style={boardStyle} arrow={best} marks={curMarks.marks} arrows={curMarks.arrows} /></div>

          <div className="flex justify-center gap-2">
            <Button variant="outline" size="icon" title="Primera jugada (Inicio)" onClick={() => { setVarFen(null); setPly(0); }}><ChevronsLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" title={t("jugada_anterior")} onClick={() => { setVarFen(null); setPly((p) => Math.max(0, p - 1)); }}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" title={t("jugada_siguiente")} onClick={() => { setVarFen(null); setPly((p) => Math.min((game?.fens.length ?? 1) - 1, p + 1)); }}><ChevronRight className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" title="Última jugada (Fin)" onClick={() => { setVarFen(null); setPly((game?.fens.length ?? 1) - 1); }}><ChevronsRight className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" onClick={() => setFlipped((f) => !f)} title="Girar tablero"><RefreshCw className="h-4 w-4" /></Button>
            <Button variant={moveAt ? "default" : "outline"} size="sm" className="gap-1" onClick={startMoveEntry} title={t("mover_piezas_ayuda")}>♟ {t("mover_piezas")}</Button>
          </div>

          {moveAt && game && (
            <MoveBoard
              fen={game.fens[game.fens.length - 1] ?? fen}
              sans={game.sans.map((x) => x.replace(/\{[^}]*\}/g, ""))}
              style={boardStyle}
              title={t("mover_piezas_titulo")}
              undoLabel={t("deshacer")}
              onAdd={(san) => { appendSanToGame(san); toast.success(`${t("jugada_anadida")}: ${san}`); }}
              onUndo={undoLastAdded}
            />
          )}

          {alts.length > 1 && (
            <div className="space-y-2 rounded-md border border-border bg-card p-3 text-sm">
              <p className="text-muted-foreground">{t("lecturas_alt_nota")}</p>
              {(() => {
                const total = mainMoveTokens(alts[0]!.pgn).length;
                if (alts[0]!.fixes <= total * 0.3) return null;
                return (
                  <p className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-destructive">
                    ⚠ Baja confianza: {alts[0]!.fixes} de {total} jugadas no coinciden exactamente con la primera lectura de la planilla (se eligieron por parecido). Algunas podrían estar inventadas: repite la foto más cerca, plana y sin manchas —o envíala como archivo, no como foto de WhatsApp—, o revisa jugada a jugada con el reparador de abajo.
                  </p>
                );
              })()}
              <div className="flex flex-wrap gap-2">{alts.map((a, i) => (
                <Button key={i} size="sm" variant={pgn.trim() === a.pgn ? "default" : "outline"} onClick={() => { setPgn(a.pgn); setGi(0); }}>
                  Lectura {i + 1} · {a.fixes} corregida{a.fixes === 1 ? "" : "s"}
                </Button>
              ))}</div>
            </div>
          )}

          {stopNote && (
            <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-2 text-sm text-amber-800 dark:text-amber-200">
              ✋ {stopNote}
            </div>
          )}

          {game?.error && (game.repair ? (
            <div className="space-y-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
              <p className="text-destructive">
                Jugada ilegal en la {Math.floor(game.sans.length / 2) + 1}{game.sans.length % 2 ? "..." : "."} «{game.repair.written}». Una jugada anterior también puede estar mal leída aunque sea legal. Compáralas con la planilla.
              </p>
              <label className="block text-xs">{t("jugada_revisar")}
                <select value={repairAt ?? game.sans.length} onChange={(e) => setRepairAt(Number(e.target.value))} className="ml-2 max-w-full rounded border bg-background p-1 text-foreground">
                  {mainMoveTokens(texts[gi] ?? "").slice(0, game.sans.length + 1).map((t, i) => <option key={t.start} value={i}>{Math.floor(i / 2) + 1}{i % 2 ? "..." : "."} {t.san}{i === game.sans.length ? " (ilegal)" : ""}</option>)}
                </select>
              </label>
              {(() => {
                const cur = texts[gi] ?? "";
                const tokens = mainMoveTokens(cur);
                const index = Math.min(repairAt ?? game.sans.length, game.sans.length);
                const tok = tokens[index];
                const before = game.fens[index];
                if (!tok || !before) return null;
                const options = suggestMoves(before, tok.san, tokens.slice(index + 1).map((t) => t.san), 5).filter((x) => x.san !== tok.san);
                // Lecturas tal cual las devolvió la IA para esta jugada (la 1ª es la usada),
                // y alternativas legales por parecido cuando no hay lecturas guardadas.
                const aiReads = (reads[index] ?? []).filter((r) => r && r !== tok.san);
                const apply = (san: string) => {
                  const fixed = cur.slice(0, tok.start) + san + cur.slice(tok.end);
                  setPgn((p) => p.replace(cur, () => fixed)); setRepairAt(null); setManual("");
                  toast.success(`${t("cambiado")} «${tok.san}» ${t("por")} ${san}. ${t("comprueba_planilla")}`);
                };
                const applyManual2 = () => {
                  const r = resolveManual(before, manual);
                  if ("error" in r) { toast.error(translateRepair(r.error, lang)); return; }
                  apply(r.san);
                };
                const legalsHere2 = (() => { try { return new Chess(before).moves(); } catch { return []; } })();
                return (
                  <div className="space-y-2">
                    <p className="text-xs font-medium">{t("jugada_leida")} «{tok.san}»{aiReads.length ? ` · ${t("ver_lecturas")}:` : "."}</p>
                    <div className="flex flex-wrap gap-2">
                      {aiReads.map((r) => (
                        <Button key={r} size="sm" variant="secondary" title={`Usar esta lectura tal cual está escrita (${r})`} onClick={() => apply(r)}>
                          <span className="text-base leading-none">{splitSan(r, game.sans.length % 2 === 0, "es").glyph}</span>{splitSan(r, game.sans.length % 2 === 0, "es").rest}
                        </Button>
                      ))}
                      {options.map((s) => (
                        <Button key={s.san} size="sm" variant="outline" title={s.san} onClick={() => apply(s.san)}>
                          <span className="text-base leading-none">{splitSan(s.san, game.sans.length % 2 === 0).glyph}</span>{splitSan(s.san, game.sans.length % 2 === 0).rest}
                        </Button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder={t("escribir_mano")}
                        onKeyDown={(e) => { if (e.key === "Enter" && manual.trim()) applyManual2(); }}
                        className="w-48 rounded border bg-background p-1 text-xs" />
                      <Button size="sm" disabled={!manual.trim()} onClick={applyManual2}>{t("aplicar")}</Button>
                      <select value="" onChange={(e) => { if (e.target.value) apply(e.target.value); }} title="Todas las jugadas legales en esta posición"
                        className="max-w-[11rem] rounded border bg-background p-1 text-xs">
                        <option value="">{t("ver_todas")} ({legalsHere2.length})…</option>
                        {legalsHere2.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>
                  </div>
                );
              })()}
              <p className="text-xs text-muted-foreground">{t("aviso_ilegal")}</p>
            </div>
          ) : (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              Esta partida tiene un error de formato o jugada ilegal: {game.error}. Corrígelo en el editor.
            </p>
          ))}

          {tree && tree.length > 0 ? (
            <div className="max-h-80 overflow-auto rounded-lg border border-border bg-card p-3 font-mono text-sm leading-7">
              <MoveLine
                nodes={tree}
                activeFen={varFen ?? (ply > 0 ? game?.fens[ply] : undefined)}
                onPick={(n, main, idx) => { setPickAt(main ? idx : null); if (main) { setVarFen(null); setPly(idx + 1); } else setVarFen(n.fen); }}
                main
              />
            </div>
          ) : null}

          {pickAt !== null && (() => {
            const cur = texts[gi] ?? "";
            const tokens = mainMoveTokens(cur);
            const tok = tokens[pickAt];
            if (!tok) return null;
            const aiReads2 = (reads[pickAt] ?? []).filter((r) => r && r !== tok.san);
            const beforeFen = game?.fens[pickAt];
            const alts2 = beforeFen ? suggestMoves(beforeFen, tok.san, tokens.slice(pickAt + 1).map((t) => t.san), 4).filter((x) => x.san !== tok.san) : [];
            const applyAt = (san: string) => {
              const fixed = cur.slice(0, tok.start) + san + cur.slice(tok.end);
              setPgn((p) => p.replace(cur, () => fixed)); setPickAt(null); setManual("");
              toast.success(`${t("cambiado")} «${tok.san}» ${t("por")} ${san}. ${t("comprueba_planilla")}`);
            };
            // Escribir a mano: se traduce (español→inglés) y se valida como jugada legal.
            const applyManual = () => {
              if (!beforeFen) return;
              const r = resolveManual(beforeFen, manual);
              if ("error" in r) { toast.error(translateRepair(r.error, lang)); return; }
              applyAt(r.san);
            };
            const legalsHere = beforeFen ? (() => { try { return new Chess(beforeFen).moves(); } catch { return []; } })() : [];
            return (
              <div className="space-y-2 rounded-lg border border-border bg-card p-3 text-sm">
                <p className="font-medium">
                  {t("jugada_n")} {Math.floor(pickAt / 2) + 1}{pickAt % 2 ? "…" : "."} — {t("se_transcribio")} «{tok.san}»
                </p>
                {aiReads2.length > 0 && (
                  <>
                    <p className="text-xs text-muted-foreground">{t("ver_lecturas")}:</p>
                    <div className="flex flex-wrap gap-2">
                      {aiReads2.map((r, k) => <Button key={r} size="sm" variant="secondary" onClick={() => applyAt(r)} title={r}><span className="text-base leading-none">{splitSan(r, pickAt % 2 === 0, "es").glyph}</span>{splitSan(r, pickAt % 2 === 0, "es").rest}</Button>)}
                    </div>
                  </>
                )}
                {alts2.length > 0 && (
                  <>
                    <p className="text-xs text-muted-foreground">{t("parecidas")}</p>
                    <div className="flex flex-wrap gap-2">
                      {alts2.map((a2) => <Button key={a2.san} size="sm" variant="outline" onClick={() => applyAt(a2.san)} title={a2.san}><span className="text-base leading-none">{splitSan(a2.san, pickAt % 2 === 0).glyph}</span>{splitSan(a2.san, pickAt % 2 === 0).rest}</Button>)}
                    </div>
                  </>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder={t("escribir_mano")}
                    onKeyDown={(e) => { if (e.key === "Enter" && manual.trim()) applyManual(); }}
                    className="w-48 rounded border bg-background p-1 text-xs" />
                  <Button size="sm" disabled={!manual.trim()} onClick={applyManual}>{t("aplicar")}</Button>
                  <select value="" onChange={(e) => { if (e.target.value) applyAt(e.target.value); }} title="Todas las jugadas legales en esta posición"
                    className="max-w-[11rem] rounded border bg-background p-1 text-xs">
                    <option value="">{t("ver_todas")} ({legalsHere.length})…</option>
                    {legalsHere.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                  <Button size="sm" variant="ghost" onClick={() => setPickAt(null)}>{t("cerrar")}</Button>
                </div>
              </div>
            );
          })()}

          {game && game.sans.length > 0 && (
            <div className="max-h-56 overflow-auto rounded-lg border border-border bg-card p-3 font-mono text-sm leading-7">
              {game.sans.map((san, i) => (
                <span key={i}>
                  {i % 2 === 0 && <span className="text-muted-foreground">{Math.floor(i / 2) + 1}. </span>}
                  <button
                    onClick={() => { setPickAt(i); setVarFen(null); setPly(i + 1); }}
                    title={`${san} — ver lecturas y corregir`}
                    className={`rounded px-1 ${pickAt === i ? "bg-accent ring-1 ring-primary" : ply === i + 1 ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
                  >
                    <span className="text-base leading-none">{splitSan(san, i % 2 === 0).glyph}</span>{splitSan(san, i % 2 === 0).rest}
                  </button>{" "}
                </span>
              ))}
            </div>
          )}

          <p className="break-all text-center font-mono text-xs text-muted-foreground">{fen}</p>
          <EnginePanel fen={fen} onBest={setBest} onInsert={addAnalysis} />
          </>)}
          <div className="space-y-3 rounded-lg border border-border bg-card p-3">
            <div className="flex gap-1">
              {([["tree", "Árbol"], ["tour", "Torneo"]] as const).map(([k, l]) => (
                <Button key={k} size="sm" variant={toolTab === k ? "default" : "outline"} onClick={() => setToolTab(k)}>{l}</Button>
              ))}
            </div>
            {toolTab === "tree" && <OpeningTree fen={fen} allPgn={allPgn} gamePgn={texts[gi] ?? ""} onFen={setVarFen} />}
            {toolTab === "tour" && <TournamentTools fen={fen} gamePgn={texts[gi] ?? ""} allPgn={allPgn} onFen={setVarFen} onBlind={setBlind} />}
          </div>
          <DatabasePanel pgn={pgn} onOpen={(p, name) => { setPgn(p); setNotes(""); setFileName(name); setGi(0); }} />
        </section>
      </main>
    </div>
  );
}
