import { useMemo, useState } from "react";
import { Chess } from "chess.js";
import { Button } from "@/components/ui/button";
import { ChessBoard, fenToGrid, MARK_COLORS, type BoardArrow } from "@/components/ChessBoard";
import { pieceUrl, type BoardStyle } from "@/lib/board-themes";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
const PIECES = ["k", "q", "r", "b", "n", "p"];

function gridToPlacement(g: string[][]) {
  return g.map((row) => {
    let s = "", e = 0;
    for (const c of row) {
      if (!c) { e++; continue; }
      if (e) { s += e; e = 0; }
      s += c[0] === "w" ? c[1]!.toUpperCase() : c[1];
    }
    return s + (e ? e : "");
  }).join("/");
}

export function BoardEditor({ initialFen, style, onInsert, onInsertNew, insertLabel = "Aplicar al tablero", initialMarks, initialArrows }: { initialFen: string; style: BoardStyle; onInsert: (fen: string, annotation: string, positionChanged: boolean) => void; onInsertNew?: (fen: string) => void; insertLabel?: string; initialMarks?: Record<string, string>; initialArrows?: BoardArrow[] }) {
  const [grid, setGrid] = useState(() => fenToGrid(initialFen));
  const [tool, setTool] = useState("wp");
  const [turn, setTurn] = useState<"w" | "b">((initialFen.split(" ")[1] as "w" | "b") ?? "w");
  const [castle, setCastle] = useState({ K: true, Q: true, k: true, q: true });
  const [ep, setEp] = useState("-");
  const [flipped, setFlipped] = useState(false);
  const [color, setColor] = useState("G");
  const [marks, setMarks] = useState<Record<string, string>>(initialMarks ?? {});
  const [arrows, setArrows] = useState<BoardArrow[]>(initialArrows ?? []);
  const [arrowFrom, setArrowFrom] = useState<string | null>(null);

  const fen = useMemo(() => {
    const c = (Object.keys(castle) as (keyof typeof castle)[]).filter((k) => castle[k]).join("") || "-";
    return `${gridToPlacement(grid)} ${turn} ${c} ${ep} 0 1`;
  }, [grid, turn, castle, ep]);
  const valid = useMemo(() => { try { new Chess(fen); return null; } catch (e) { return e instanceof Error ? e.message : "FEN no válido"; } }, [fen]);
  const annotation = useMemo(() => {
    const csl = Object.entries(marks).map(([s, c]) => c + s).join(",");
    const cal = arrows.map((a) => a.color + a.from + a.to).join(",");
    return (csl ? `[%csl ${csl}]` : "") + (cal ? `[%cal ${cal}]` : "");
  }, [marks, arrows]);

  function place(sq: string) {
    if (tool === "mark") {
      setMarks((m) => { const n = { ...m }; if (n[sq] === color) delete n[sq]; else n[sq] = color; return n; });
      return;
    }
    if (tool === "arrow") {
      if (!arrowFrom) { setArrowFrom(sq); return; }
      if (arrowFrom !== sq) {
        const from = arrowFrom;
        setArrows((as) => as.some((a) => a.from === from && a.to === sq) ? as.filter((a) => !(a.from === from && a.to === sq)) : [...as, { from, to: sq, color }]);
      }
      setArrowFrom(null);
      return;
    }
    const f = sq.charCodeAt(0) - 97, r = 8 - +sq[1]!;
    setGrid((g) => g.map((row, ri) => row.map((c, fi) => (ri === r && fi === f ? (tool === "x" || c === tool ? "" : tool) : c))));
  }
  const set = style.pieces === "unicode" ? "cburnett" : style.pieces;
  const shownMarks = arrowFrom ? { ...marks, [arrowFrom]: color } : marks;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-center gap-1">
        {["w", "b"].flatMap((c) => PIECES.map((p) => (
          <button key={c + p} onClick={() => setTool(c + p)} className={`h-10 w-10 rounded border ${tool === c + p ? "border-primary bg-primary/20" : "border-border bg-card"}`}>
            <img src={pieceUrl(set, c + p)} alt={c + p} className="h-full w-full" />
          </button>
        )))}
        <button onClick={() => setTool("x")} className={`h-10 rounded border px-2 text-xs ${tool === "x" ? "border-primary bg-primary/20" : "border-border bg-card"}`}>Borrar</button>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1 text-xs">
        <button onClick={() => { setTool("mark"); setArrowFrom(null); }} className={`h-9 rounded border px-2 ${tool === "mark" ? "border-primary bg-primary/20" : "border-border bg-card"}`}>■ Marcar casilla</button>
        <button onClick={() => { setTool("arrow"); setArrowFrom(null); }} className={`h-9 rounded border px-2 ${tool === "arrow" ? "border-primary bg-primary/20" : "border-border bg-card"}`}>➚ Flecha</button>
        {Object.entries(MARK_COLORS).map(([k, c]) => (
          <button key={k} aria-label={`Color ${k}`} onClick={() => setColor(k)} className={`h-7 w-7 rounded-full border-2 ${color === k ? "border-foreground" : "border-transparent"}`} style={{ background: c }} />
        ))}
        {(Object.keys(marks).length > 0 || arrows.length > 0) && (
          <button onClick={() => { setMarks({}); setArrows([]); setArrowFrom(null); }} className="h-9 rounded border border-border bg-card px-2">Quitar marcas</button>
        )}
      </div>
      {tool === "arrow" && <p className="text-center text-xs text-muted-foreground">{arrowFrom ? `Origen ${arrowFrom}: toca la casilla de destino` : "Toca la casilla de origen y luego la de destino"}</p>}
      <div className="mx-auto max-w-[520px]"><ChessBoard fen={fen} flipped={flipped} style={style} onSquare={place} marks={shownMarks} arrows={arrows} /></div>
      <div className="flex flex-wrap items-center justify-center gap-3 text-sm">
        <select value={turn} onChange={(e) => setTurn(e.target.value as "w" | "b")} className="rounded border border-input bg-background px-2 py-1">
          <option value="w">Juegan blancas</option><option value="b">Juegan negras</option>
        </select>
        {(["K", "Q", "k", "q"] as const).map((k) => (
          <label key={k} className="flex items-center gap-1">
            <input type="checkbox" checked={castle[k]} onChange={(e) => setCastle({ ...castle, [k]: e.target.checked })} />
            {k === "K" ? "B O-O" : k === "Q" ? "B O-O-O" : k === "k" ? "N O-O" : "N O-O-O"}
          </label>
        ))}
        <label className="flex items-center gap-1">Al paso
          <input value={ep} onChange={(e) => setEp(e.target.value.trim() || "-")} className="w-12 rounded border border-input bg-background px-1" />
        </label>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="outline" size="sm" onClick={() => { setGrid(fenToGrid(START)); setCastle({ K: true, Q: true, k: true, q: true }); setTurn("w"); }}>Posición inicial</Button>
        <Button variant="outline" size="sm" onClick={() => { setGrid(fenToGrid("8/8/8/8/8/8/8/8")); setCastle({ K: false, Q: false, k: false, q: false }); }}>Vaciar</Button>
        <Button variant="outline" size="sm" onClick={() => setFlipped((f) => !f)}>Girar</Button>
        <Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(fen); }}>Copiar FEN</Button>
        {annotation && <Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(`{${annotation}}`); }}>Copiar marcas PGN</Button>}
        <Button size="sm" disabled={!!valid} onClick={() => onInsert(fen, annotation, fen.split(" ").slice(0, 2).join(" ") !== initialFen.split(" ").slice(0, 2).join(" "))}>{insertLabel}</Button>
        {onInsertNew && <Button size="sm" variant="outline" disabled={!!valid} onClick={() => onInsertNew(fen)}>Como partida nueva</Button>}
      </div>
      <p className="break-all text-center font-mono text-xs text-muted-foreground">{fen}</p>
      {valid && <p className="text-center text-xs text-destructive">Posición no válida: {valid}</p>}
    </div>
  );
}
