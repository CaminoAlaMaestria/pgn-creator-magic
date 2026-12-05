import { useEffect, useMemo, useState } from "react";
import { Chess } from "chess.js";
import { Button } from "@/components/ui/button";
import { ChessBoard } from "@/components/ChessBoard";
import { MoveGlyph } from "@/components/MoveGlyph";
import type { BoardStyle } from "@/lib/board-themes";

/**
 * Tablero para AÑADIR jugadas moviendo las piezas, sin escribir nada.
 * Muestra la posición actual del PGN: tocas una pieza y luego su casilla y la
 * jugada se añade al final. Con «deshacer» se quita la última jugada añadida.
 */
export function MoveBoard({
  fen,
  sans,
  style,
  onAdd,
  onUndo,
  undoLabel,
  title,
}: {
  fen: string;
  sans: string[];
  style?: BoardStyle | undefined;
  onAdd: (san: string) => void;
  onUndo?: () => void;
  undoLabel: string;
  title: string;
}) {
  const [sel, setSel] = useState<string | null>(null);
  const [error, setError] = useState("");
  const game = useMemo(() => { try { return new Chess(fen); } catch { return new Chess(); } }, [fen]);
  const white = game.turn() === "w";

  useEffect(() => { setSel(null); setError(""); }, [fen]);

  const targets = useMemo(() => {
    if (!sel) return [] as string[];
    try { return game.moves({ square: sel as never, verbose: true }).map((m) => m.to); } catch { return []; }
  }, [sel, fen]);

  function click(sq: string) {
    setError("");
    if (sel) {
      const c = new Chess(fen);
      try {
        const m = c.move({ from: sel, to: sq, promotion: "q" });
        onAdd(m.san);
        setSel(null);
        return;
      } catch {
        // No era una jugada legal: si hay una pieza propia, se cambia la selección.
        const piece = c.get(sq as never);
        if (piece && piece.color === c.turn()) { setSel(sq); return; }
        setError(`${sel}→${sq}`);
        setSel(null);
        return;
      }
    }
    const piece = game.get(sq as never);
    if (piece && piece.color === game.turn()) setSel(sq);
  }

  const last = sans[sans.length - 1];

  return (
    <div className="space-y-2 rounded-lg border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">
          {white ? "♙" : "♟"} {(Number(fen.split(" ")[5] ?? 1) || 1)}{white ? "." : "…"}
        </p>
      </div>
      <div className="mx-auto max-w-[520px]">
        <ChessBoard fen={fen} style={style} onSquare={click} marks={Object.fromEntries(targets.map((t) => [t, "Y"]))} />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {last && (
          <span className="rounded bg-muted px-2 py-1">
            {sans.length}{" "}
            <MoveGlyph san={last} white={sans.length % 2 === 1} />
          </span>
        )}
        {onUndo && (
          <Button size="sm" variant="outline" onClick={onUndo} disabled={!sans.length}>↶ {undoLabel}</Button>
        )}
        {error && <span className="text-destructive">{error}</span>}
      </div>
    </div>
  );
}
