import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { correctionsPrompt, recordCorrection } from "@/lib/fen-learning";
import { ArrowLeft, BookPlus, Loader2, ScanSearch, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PdfViewer } from "@/components/PdfViewer";
import { AnalysisBoard } from "@/components/AnalysisBoard";
import { convertToPgn } from "@/lib/pgn.functions";
import { playLine, tokenizeBook } from "@/lib/chess-tools";
import { deleteBook, listBooks, makeCover, saveBook, type Book } from "@/lib/library";
import shelfImg from "@/assets/estanteria-916.jpg.asset.json";

export const Route = createFileRoute("/libros")({
  head: () => ({
    meta: [
      { title: "Biblioteca de ajedrez — PGN Scribe" },
      { name: "description", content: "Guarda tus libros de ajedrez en una estantería, léelos y convierte sus diagramas en tableros interactivos con motor." },
      { property: "og:title", content: "Biblioteca de libros de ajedrez — PGN Scribe" },
      { property: "og:description", content: "Estantería de libros de ajedrez con diagramas interactivos, editor de tablero y motor de análisis." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Library,
});

const START = new Chess().fen();
// Interior of each compartment of the 1080×1920 shelf photo, as % of image height (top, bottom).
const SHELF_ROWS: [number, number][] = [[6, 16.5], [21, 33.5], [37.5, 48.8], [53, 64.4], [69, 78.9], [84, 94.8]];
const PER_ROW = 5;
function chunk<T>(a: T[], n: number): T[][] { const r: T[][] = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; }

function Library() {
  const [books, setBooks] = useState<Book[]>([]);
  const [tab, setTab] = useState<"recent" | "all">("all");
  const [open, setOpen] = useState<Book | null>(null);
  const [adding, setAdding] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => { listBooks().then(setBooks).catch(() => setBooks([])); }, []);
  useEffect(refresh, [refresh]);

  async function add(f: File) {
    setAdding(true);
    try {
      const pdf = f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");
      let blob: Blob = f;
      if (!pdf && f.name.toLowerCase().endsWith(".docx")) {
        const mammoth = await import("mammoth/mammoth.browser");
        blob = new Blob([(await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value], { type: "text/plain" });
      }
      const meta = pdf ? await makeCover(f) : { total: 1 };
      const now = Date.now();
      await saveBook({ id: crypto.randomUUID(), name: f.name.replace(/\.[^.]+$/, ""), kind: pdf ? "pdf" : "text", blob, page: 1, addedAt: now, openedAt: 0, ...meta });
      refresh();
      toast.success("Libro guardado en tu biblioteca");
    } catch {
      toast.error("No se pudo guardar el libro");
    } finally { setAdding(false); }
  }

  const shown = useMemo(() => {
    const list = tab === "recent" ? books.filter((b) => b.openedAt).sort((a, b) => b.openedAt - a.openedAt) : [...books].sort((a, b) => b.addedAt - a.addedAt);
    return list;
  }, [books, tab]);

  if (open) return <Reader book={open} onClose={() => { setOpen(null); refresh(); }} />;

  return (
    <div className="min-h-screen bg-shelf-dark">
      <header className="bg-shelf-tab">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />PGN</Link>
          <h1 className="font-display text-2xl font-semibold">📚 Biblioteca</h1>
          <Button size="sm" className="ml-auto gap-1" disabled={adding} onClick={() => input.current?.click()}>
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookPlus className="h-4 w-4" />}Añadir libro
          </Button>
          <input ref={input} type="file" hidden accept=".pdf,.txt,.pgn,.md,.docx" onChange={(e) => { const f = e.target.files?.[0]; if (f) add(f); e.target.value = ""; }} />
        </div>
        <nav className="mx-auto flex max-w-5xl justify-around px-4 font-display text-xl uppercase tracking-wider">
          {([["recent", "Recientes"], ["all", "Mis libros"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`border-b-4 px-4 pb-2 ${tab === k ? "border-shelf text-foreground" : "border-transparent text-muted-foreground"}`}>{l}</button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-3 py-6">
        {shown.length === 0 && (
          <p className="mx-auto mb-3 max-w-md rounded-lg bg-shelf-tab p-4 text-center text-sm">
            {tab === "recent" ? "Todavía no has abierto ningún libro." : "Tu estantería está vacía. Pulsa «Añadir libro» para guardar un PDF o texto de ajedrez."}
          </p>
        )}
        {(
          <div className="space-y-2">
            {(shown.length ? chunk(shown, SHELF_ROWS.length * PER_ROW) : [[] as Book[]]).map((unit, ui) => (
              <div key={ui} className="relative mx-auto w-full max-w-md overflow-hidden rounded-md shadow-xl" style={{ aspectRatio: "1080 / 1920", backgroundImage: `url(${shelfImg.url})`, backgroundSize: "100% 100%" }}>
                {chunk(unit, PER_ROW).map((row, ri) => {
                  const [top, bottom] = SHELF_ROWS[ri]!;
                  return (
                    <div key={ri} className="absolute flex items-end justify-start gap-[2%]" style={{ top: `${top}%`, height: `${bottom - top}%`, left: "8%", right: "8%" }}>
                      {row.map((b) => (
                        <div key={b.id} className="group relative h-full" style={{ aspectRatio: "2 / 3" }}>
                          <button onClick={async () => { const nb = { ...b, openedAt: Date.now() }; await saveBook(nb); setOpen(nb); }} className="h-full w-full overflow-hidden rounded-[2px] bg-card shadow-[2px_2px_6px_rgba(0,0,0,0.5)]" title={b.name}>
                            {b.cover ? <img src={b.cover} alt={b.name} className="h-full w-full object-cover" /> : (
                              <span className="flex h-full items-center justify-center p-0.5 text-center text-[8px] leading-tight sm:text-xs">{b.name}</span>
                            )}
                            <span className="absolute inset-x-0 bottom-0 h-[3px] bg-shelf-tab/60"><span className="block h-full bg-primary" style={{ width: `${Math.round((b.page / Math.max(1, b.total)) * 100)}%` }} /></span>
                          </button>
                          <button className="absolute -right-1 -top-1 hidden rounded-full bg-destructive p-0.5 text-destructive-foreground group-hover:block" aria-label={`Borrar ${b.name}`} onClick={async () => { if (confirm(`¿Quitar «${b.name}» de la biblioteca?`)) { await deleteBook(b.id); refresh(); } }}><Trash2 className="h-3 w-3" /></button>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            ))}
            <p className="text-center text-xs text-muted-foreground">Mantén el ratón sobre un libro para borrarlo.</p>
          </div>
        )}
      </main>
    </div>
  );
}

type Diagram = { fen: string; label: string; moves: string };

function Reader({ book, onClose }: { book: Book; onClose: () => void }) {
  const convert = useServerFn(convertToPgn);
  const [text, setText] = useState("");
  const [fen, setFen] = useState(START);
  const [lineFens, setLineFens] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const [diagrams, setDiagrams] = useState<Diagram[]>([]);
  const [scanning, setScanning] = useState(false);
  const [gen, setGen] = useState<{ pgn: string; notes: string } | null>(null);
  const [genLoading, setGenLoading] = useState(false);
  const [page, setPage] = useState(book.page);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const dragging = useRef(false);
  const [ratio, setRatio] = useState(50);
  const tokens = useMemo(() => tokenizeBook(text), [text]);

  useEffect(() => { if (book.kind === "text") book.blob.text().then(setText); }, [book]);
  const onText = useCallback((t: string) => setText(t), []);
  const onPage = useCallback((p: number, total: number) => {
    setPage(p); setDiagrams([]);
    saveBook({ ...book, page: p, total, openedAt: Date.now() }).catch(() => {});
  }, [book]);

  async function scan() {
    if (!canvas.current) return;
    setScanning(true);
    try {
      const data = canvas.current.toDataURL("image/jpeg", 0.85);
      const r = await convert({ data: { kind: "image", filename: `${book.name} p${page}.jpg`, data, corrections: correctionsPrompt(`libro:${book.name}`) } });
      const found: Diagram[] = [];
      for (const g of r.pgn.split(/\n\s*\n(?=\s*\[)/)) {
        const f = /\[FEN "([^"]+)"\]/.exec(g)?.[1];
        if (!f) continue;
        try { new Chess(f); } catch { continue; }
        const label = /\[Event "([^"]*)"\]/.exec(g)?.[1] || `Diagrama ${found.length + 1}`;
        const moves = g.replace(/\[[^\]]*\]/g, "").replace(/\{[^}]*\}/g, "").replace(/\s+/g, " ").trim().replace(/\s*(\*|1-0|0-1|1\/2-1\/2)$/, "");
        found.push({ fen: f, label, moves });
      }
      setDiagrams(found);
      if (found[0]) { setFen(found[0].fen); setLineFens([]); }
      toast[found.length ? "success" : "error"](found.length ? `${found.length} tablero(s) detectado(s)` : "No se encontraron tableros en esta página");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al detectar tableros");
    } finally { setScanning(false); }
  }

  async function genPgn() {
    setGenLoading(true);
    try {
      const data = book.kind === "pdf" && canvas.current ? canvas.current.toDataURL("image/jpeg", 0.85) : "";
      const prompt = `Genera el PGN de esta página del libro "${book.name}" (página ${page}) INTEGRANDO todo el texto explicativo como comentarios { } en su jugada o posición. Texto extraído de la página:\n\n${text.slice(0, 50000)}`;
      const r = data
        ? await convert({ data: { kind: "image", filename: `${book.name} p${page}.jpg`, data, corrections: `${correctionsPrompt(`libro:${book.name}`)}\n\n${prompt}` } })
        : await convert({ data: { kind: "text", filename: book.name, data: prompt } });
      setGen(r);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al generar el PGN");
    } finally { setGenLoading(false); }
  }

  function openLine(l: string, from = fen) {
    let fens = playLine(l, from);
    if (!fens.length) fens = playLine(l, START);
    if (!fens.length) return;
    setLineFens(fens); setStep(0); setFen(fens[0]!);
  }
  function stepTo(i: number) { const j = Math.max(0, Math.min(lineFens.length - 1, i)); setStep(j); setFen(lineFens[j]!); }

  const textBox = text.trim() ? (
    <div className="max-h-72 overflow-auto whitespace-pre-wrap rounded border border-border bg-card p-3 text-sm leading-7">
      {tokens.map((t, i) => t.kind === "text" ? <span key={i}>{t.value}</span> : (
        <button key={i} onClick={() => { if (t.kind === "fen") { try { setFen(new Chess(t.value).fen()); setLineFens([]); } catch { /* invalid */ } } else openLine(t.value); }} className="rounded bg-primary/15 px-1 font-mono hover:bg-primary hover:text-primary-foreground">
          {t.kind === "fen" ? "▦ diagrama" : t.value}
        </button>
      ))}
    </div>
  ) : null;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-shelf-tab">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <Button size="sm" variant="outline" className="gap-1" onClick={onClose}><ArrowLeft className="h-4 w-4" />Estantería</Button>
          <h1 className="truncate font-display text-xl font-semibold">{book.name}</h1>
        </div>
      </header>
      <main ref={mainRef} className="mx-auto flex h-[calc(100dvh-58px)] max-w-7xl flex-col px-2 py-2 lg:grid lg:h-auto lg:grid-cols-2 lg:gap-6 lg:px-4 lg:py-6" style={{ ["--top" as string]: `${ratio}%` }}>
        <section className="h-[var(--top)] shrink-0 space-y-3 overflow-auto lg:h-auto lg:overflow-visible">
          {book.kind === "pdf" && (
            <PdfViewer file={book.blob} onText={onText} initialPage={book.page} onPage={onPage} canvasRef={canvas} />
          )}
          {book.kind !== "pdf" && textBox}
        </section>
        <div
          role="separator"
          aria-label="Arrastra para cambiar el tamaño del libro y del tablero"
          className="flex h-6 shrink-0 cursor-row-resize touch-none items-center justify-center lg:hidden"
          onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); dragging.current = true; }}
          onPointerMove={(e) => {
            if (!dragging.current || !mainRef.current) return;
            const r = mainRef.current.getBoundingClientRect();
            setRatio(Math.max(15, Math.min(85, ((e.clientY - r.top) / r.height) * 100)));
          }}
          onPointerUp={() => { dragging.current = false; }}
          onPointerCancel={() => { dragging.current = false; }}
        >
          <span className="h-1.5 w-16 rounded-full bg-muted-foreground/60" />
        </div>
        <section className="min-h-0 flex-1 space-y-3 overflow-auto lg:overflow-visible">
          {book.kind === "pdf" && (
            <Button className="w-full gap-2" disabled={scanning} onClick={scan}>
              {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanSearch className="h-4 w-4" />}
              {scanning ? "Leyendo los tableros de la página…" : "Detectar tableros de esta página"}
            </Button>
          )}
          {diagrams.length > 0 && (
            <div className="space-y-2 rounded-lg border border-border bg-card p-3 text-sm">
              <p className="font-medium">Tableros de la página {page}</p>
              {diagrams.map((d, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant={fen === d.fen ? "default" : "outline"} onClick={() => { setFen(d.fen); setLineFens([]); }}>▦ {d.label}</Button>
                  {d.moves && <button className="font-mono text-xs underline" onClick={() => openLine(d.moves, d.fen)}>{d.moves.slice(0, 60)}</button>}
                </div>
              ))}
              <p className="text-xs text-muted-foreground">Revisa la posición: si alguna pieza no está bien, corrígela con «Editar tablero».</p>
            </div>
          )}
          {lineFens.length > 1 && (
            <div className="flex items-center justify-center gap-2 text-sm">
              <Button size="sm" variant="outline" onClick={() => stepTo(step - 1)}>◀</Button>
              <span>{step + 1}/{lineFens.length}</span>
              <Button size="sm" variant="outline" onClick={() => stepTo(step + 1)}>▶</Button>
            </div>
          )}
          <AnalysisBoard fen={fen} onFen={(f) => {
            if (diagrams.some((d) => d.fen === fen)) {
              const n = recordCorrection(`libro:${book.name}`, fen, f);
              if (n) toast.success(`La IA aprendió ${n} corrección(es) de este libro`);
            }
            setFen(f); setLineFens([]);
          }} />
          {text.trim() && (
            <Button variant="outline" className="w-full gap-2" disabled={genLoading} onClick={genPgn}>
              {genLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanSearch className="h-4 w-4" />}
              {genLoading ? "Generando PGN…" : "Generar PGN con el texto integrado"}
            </Button>
          )}
          {gen && (
            <div className="space-y-2 rounded-lg border border-border bg-card p-3 text-sm">
              <p className="font-medium">PGN de la página {page}</p>
              <textarea readOnly value={gen.pgn} className="h-40 w-full rounded border border-input bg-background p-2 font-mono text-xs" />
              {gen.notes && <p className="whitespace-pre-wrap text-xs text-muted-foreground">{gen.notes}</p>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => { navigator.clipboard.writeText(gen.pgn); toast.success("PGN copiado"); }}>Copiar</Button>
                <Button size="sm" variant="outline" onClick={() => {
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(new Blob([gen.pgn], { type: "application/x-chess-pgn" }));
                  a.download = `${book.name.replace(/\.[^.]+$/, "")}-p${page}.pgn`; a.click();
                }}>Descargar .pgn</Button>
                <Button size="sm" variant="ghost" onClick={() => setGen(null)}>Cerrar</Button>
              </div>
            </div>
          )}
          {book.kind === "pdf" && textBox}
        </section>
      </main>
    </div>
  );
}
