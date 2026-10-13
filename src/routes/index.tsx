import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Download, FilePlus, FileUp, Loader2, RefreshCw, ClipboardPaste } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PgnEditor, locatePgnError } from "@/components/PgnEditor";
import { ChessBoard } from "@/components/ChessBoard";
import { convertToPgn } from "@/lib/pgn.functions";
import { mainLineAnnotations, normalizePgnAnnotations } from "@/lib/pgn-annotations";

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

type Game = { headers: Record<string, string | undefined>; fens: string[]; sans: string[]; error?: string };

function splitGames(pgn: string): string[] {
  return pgn
    .split(/\n\s*\n(?=\s*\[Event )/)
    .map((s) => s.trim())
    .filter(Boolean);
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
    return { headers, fens: [fen], sans: [], error: e instanceof Error ? e.message : String(e) };
  }
}

async function fileToPayload(file: File) {
  const name = file.name.toLowerCase();
  const b64 = (buf: ArrayBuffer) => {
    let s = "";
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
  };
  if (file.type === "application/pdf" || name.endsWith(".pdf"))
    return { kind: "pdf" as const, filename: file.name, data: b64(await file.arrayBuffer()) };
  if (file.type.startsWith("image/"))
    return { kind: "image" as const, filename: file.name, data: `data:${file.type};base64,${b64(await file.arrayBuffer())}` };
  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth/mammoth.browser");
    const r = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return { kind: "text" as const, filename: file.name, data: r.value };
  }
  if (name.endsWith(".doc")) throw new Error("El formato .doc antiguo no es compatible. Guárdalo como .docx o PDF.");
  return { kind: "text" as const, filename: file.name, data: await file.text() };
}

function Index() {
  const convert = useServerFn(convertToPgn);
  const [pgn, setPgn] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [gi, setGi] = useState(0);
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const games = useMemo(() => splitGames(pgn).map(parseGame), [pgn]);
  const game = games[gi];
  const errorRanges = useMemo(() => {
    let offset = 0;
    return splitGames(pgn).flatMap((text, index) => {
      const start = pgn.indexOf(text, offset);
      if (start < 0) return [];
      offset = start + text.length;
      const error = games[index]?.error;
      return error ? locatePgnError(text, error).map((range) => ({ start: start + range.start, end: start + range.end })) : [];
    });
  }, [pgn, games]);

  useEffect(() => { if (gi >= games.length) setGi(0); }, [games.length, gi]);
  useEffect(() => { setPly(game ? game.fens.length - 1 : 0); }, [gi, pgn]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleFile(file: File) {
    setBusy(true);
    setFileName(file.name);
    setPreview(file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
    try {
      if (file.size > 15 * 1024 * 1024) throw new Error("El archivo supera 15 MB.");
      const payload = await fileToPayload(file);
      if (payload.kind === "text" && !payload.data.trim()) throw new Error("El documento no contiene texto.");
      const r = await convert({ data: { ...payload, existing: pgn } });
      setPgn(r.pgn.trim());
      setNotes(r.notes);
      setGi(0);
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

  const fen = game?.fens[Math.min(ply, game.fens.length - 1)] ?? new Chess().fen();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="text-3xl text-primary">♞</span>
            <div>
              <h1 className="font-display text-2xl font-semibold tracking-tight">PGN Scribe</h1>
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Documentos de ajedrez → PGN</p>
            </div>
          </div>
          {pgn && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  if (!confirm("¿Empezar un PGN nuevo? Se borrará el actual (descárgalo antes si lo necesitas).")) return;
                  setPgn(""); setNotes(""); setFileName(""); setPreview(null); setGi(0);
                }}
                className="gap-2"
              ><FilePlus className="h-4 w-4" />Nuevo PGN</Button>
              <Button onClick={download} className="gap-2"><Download className="h-4 w-4" />Descargar .pgn</Button>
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
                <p className="font-display text-xl">{pgn.trim() ? "Añade más contenido a este PGN" : "Sube un documento o captura"}</p>
                <p className="text-sm text-muted-foreground">PDF, Word (.docx), TXT o imagen. Arrastra aquí o haz clic.</p>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><ClipboardPaste className="h-3.5 w-3.5" />También puedes pegar una captura con Ctrl+V</p>
              </div>
            )}
          </div>

          {preview && <img src={preview} alt="Captura subida" className="max-h-64 w-full rounded-lg border border-border object-contain" />}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-display text-lg">Editor PGN</h2>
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

          <div className="mx-auto max-w-[520px]"><ChessBoard fen={fen} flipped={flipped} /></div>

          <div className="flex justify-center gap-2">
            <Button variant="outline" size="icon" onClick={() => setPly(0)}><ChevronsLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" onClick={() => setPly((p) => Math.max(0, p - 1))}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" onClick={() => setPly((p) => Math.min((game?.fens.length ?? 1) - 1, p + 1))}><ChevronRight className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" onClick={() => setPly((game?.fens.length ?? 1) - 1)}><ChevronsRight className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" onClick={() => setFlipped((f) => !f)} title="Girar tablero"><RefreshCw className="h-4 w-4" /></Button>
          </div>

          {game?.error && (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              Esta partida tiene un error de formato o jugada ilegal: {game.error}. Corrígelo en el editor.
            </p>
          )}

          {game && game.sans.length > 0 && (
            <div className="max-h-56 overflow-auto rounded-lg border border-border bg-card p-3 font-mono text-sm leading-7">
              {game.sans.map((san, i) => (
                <span key={i}>
                  {i % 2 === 0 && <span className="text-muted-foreground">{Math.floor(i / 2) + 1}. </span>}
                  <button
                    onClick={() => setPly(i + 1)}
                    className={`rounded px-1 ${ply === i + 1 ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
                  >
                    {san}
                  </button>{" "}
                </span>
              ))}
            </div>
          )}

          <p className="break-all text-center font-mono text-xs text-muted-foreground">{fen}</p>
        </section>
      </main>
    </div>
  );
}
