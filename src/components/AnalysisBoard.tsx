import { useEffect, useState } from "react";
import { Pencil, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChessBoard } from "@/components/ChessBoard";
import { BoardEditor } from "@/components/BoardEditor";
import { EnginePanel } from "@/components/EnginePanel";
import { BOARD_THEMES, PIECE_SETS, loadBoardStyle, saveBoardStyle, type BoardStyle } from "@/lib/board-themes";

/** Board with the same options as the PGN screen: board/piece style, editor and engine. */
export function AnalysisBoard({ fen, onFen }: { fen: string; onFen: (fen: string) => void }) {
  const [style, setStyle] = useState<BoardStyle>({ theme: "wood", pieces: "cburnett" });
  const [editing, setEditing] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [best, setBest] = useState<string | undefined>();
  useEffect(() => { setStyle(loadBoardStyle()); }, []);
  function update(s: BoardStyle) { setStyle(s); saveBoardStyle(s); }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Button size="sm" variant={editing ? "default" : "outline"} className="gap-1" onClick={() => setEditing((e) => !e)}><Pencil className="h-3 w-3" />{editing ? "Cerrar editor" : "Editar tablero"}</Button>
        <Button size="sm" variant="outline" onClick={() => setFlipped((f) => !f)} title="Girar tablero"><RefreshCw className="h-4 w-4" /></Button>
        <select aria-label="Tablero" value={style.theme} onChange={(e) => update({ ...style, theme: e.target.value })} className="ml-auto rounded border border-input bg-background px-2 py-1">
          {BOARD_THEMES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select aria-label="Piezas" value={style.pieces} onChange={(e) => update({ ...style, pieces: e.target.value })} className="rounded border border-input bg-background px-2 py-1">
          {PIECE_SETS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      {editing ? (
        <BoardEditor key={fen} initialFen={fen} style={style} onInsert={(f) => { onFen(f); setEditing(false); }} />
      ) : (
        <>
          <div className="mx-auto max-w-[520px]"><ChessBoard fen={fen} flipped={flipped} style={style} arrow={best} /></div>
          <p className="break-all text-center font-mono text-xs text-muted-foreground">{fen}</p>
          <EnginePanel fen={fen} onBest={setBest} />
        </>
      )}
    </div>
  );
}
