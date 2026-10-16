import { useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import { BookOpen, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { parseGames, playLine, tokenizeBook } from "@/lib/chess-tools";

export function BookReader({ fen, gamePgn, onFen }: { fen: string; gamePgn: string; onFen: (fen: string) => void }) {
  const [text, setText] = useState("");
  const [pdf, setPdf] = useState<string | null>(null);
  const [lineFens, setLineFens] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const tokens = useMemo(() => tokenizeBook(text), [text]);

  // Solitaire mode
  const game = useMemo(() => parseGames(gamePgn)[0], [gamePgn]);
  const [sol, setSol] = useState<{ ply: number; score: number; tries: number; msg: string } | null>(null);
  const [guess, setGuess] = useState("");

  async function load(f: File) {
    if (f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")) { setPdf(URL.createObjectURL(f)); return; }
    if (f.name.toLowerCase().endsWith(".docx")) {
      const mammoth = await import("mammoth/mammoth.browser");
      setText((await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value);
    } else setText(await f.text());
  }
  function openLine(l: string) {
    const fens = playLine(l, fen);
    if (!fens.length) { const s = playLine(l, new Chess().fen()); if (!s.length) return; setLineFens(s); setStep(0); onFen(s[0]!); return; }
    setLineFens(fens); setStep(0); onFen(fens[0]!);
  }
  function stepTo(i: number) { const j = Math.max(0, Math.min(lineFens.length - 1, i)); setStep(j); onFen(lineFens[j]!); }

  function startSol() { if (!game) return; const ply = Math.min(16, game.sans.length - 1); setSol({ ply, score: 0, tries: 0, msg: "¿Qué jugarías aquí?" }); onFen(game.fens[ply]!); setGuess(""); }
  function check() {
    if (!game || !sol) return;
    const right = game.sans[sol.ply]!;
    let san = guess.trim();
    try { san = new Chess(game.fens[sol.ply]!).move(san).san; } catch { setSol({ ...sol, msg: "Jugada ilegal, prueba otra." }); return; }
    const ok = san === right;
    const next = sol.ply + 2 < game.sans.length ? sol.ply + 2 : -1;
    setSol({ ply: next, score: sol.score + (ok ? 1 : 0), tries: sol.tries + 1, msg: ok ? `¡Correcto! ${right}` : `El autor jugó ${right}` });
    if (next >= 0) onFen(game.fens[next]!);
    setGuess("");
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <BookOpen className="h-4 w-4 text-primary" />
        <span className="font-display text-lg">Lector de libros</span>
        <Button size="sm" variant="outline" className="ml-auto" onClick={() => input.current?.click()}>Abrir libro</Button>
        <input ref={input} type="file" hidden accept=".pdf,.txt,.pgn,.md,.docx" onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = ""; }} />
      </div>
      <p className="text-xs text-muted-foreground">Pulsa una jugada o un FEN del texto para verlo en el tablero con el motor. También admite notación española (C, A, T, D, R).</p>
      {pdf && <iframe title="Libro PDF" src={pdf} className="h-96 w-full rounded border border-border" />}
      {pdf && <p className="text-xs text-muted-foreground">Para PDF: copia el pasaje y pégalo abajo para que las jugadas sean clicables.</p>}
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Pega aquí el texto del libro…" className="h-24 w-full rounded border border-input bg-background p-2 text-sm" />
      {text && (
        <div className="max-h-72 overflow-auto whitespace-pre-wrap rounded border border-border bg-card p-3 text-sm leading-7">
          {tokens.map((t, i) => t.kind === "text" ? <span key={i}>{t.value}</span> : (
            <button key={i} onClick={() => { if (t.kind === "fen") { try { onFen(new Chess(t.value).fen()); setLineFens([]); } catch { /* invalid */ } } else openLine(t.value); }} className="rounded bg-primary/15 px-1 font-mono hover:bg-primary hover:text-primary-foreground">
              {t.kind === "fen" ? "▦ diagrama" : t.value}
            </button>
          ))}
        </div>
      )}
      {lineFens.length > 1 && (
        <div className="flex items-center justify-center gap-2 text-sm">
          <Button size="sm" variant="outline" onClick={() => stepTo(step - 1)}>◀</Button>
          <span>{step + 1}/{lineFens.length}</span>
          <Button size="sm" variant="outline" onClick={() => stepTo(step + 1)}>▶</Button>
          <Button size="sm" variant="outline" onClick={() => { const id = setInterval(() => setStep((s) => { const n = s + 1; if (n >= lineFens.length) { clearInterval(id); return s; } onFen(lineFens[n]!); return n; }), 1200); }}>Reproducir</Button>
        </div>
      )}
      <div className="rounded-md border border-border p-2 text-sm">
        <p className="flex items-center gap-1 font-medium">{sol ? <EyeOff className="h-4 w-4 text-primary" /> : <Eye className="h-4 w-4 text-primary" />}Modo «¿Qué jugarías tú?»</p>
        {!sol ? (
          <Button size="sm" className="mt-2" disabled={!game || game.sans.length < 4} onClick={startSol}>Adivinar las jugadas de la partida actual</Button>
        ) : sol.ply < 0 ? (
          <p className="mt-1">{sol.msg}. Fin: acertaste {sol.score} de {sol.tries}. <button className="underline" onClick={() => setSol(null)}>Cerrar</button></p>
        ) : (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span>{sol.msg} ({sol.score}/{sol.tries})</span>
            <input value={guess} onChange={(e) => setGuess(e.target.value)} onKeyDown={(e) => e.key === "Enter" && check()} placeholder="p. ej. Nf3" className="w-24 rounded border border-input bg-background px-2 py-1 font-mono" />
            <Button size="sm" onClick={check}>Comprobar</Button>
            <Button size="sm" variant="ghost" onClick={() => setSol(null)}>Salir</Button>
          </div>
        )}
      </div>
    </div>
  );
}
