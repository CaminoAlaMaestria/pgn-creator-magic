import { useEffect, useMemo, useState } from "react";
import { Chess } from "chess.js";
import { GitBranch, Sparkles } from "lucide-react";
import { buildTree, findNovelty, parseGames, treeMoves, type TreeMove } from "@/lib/chess-tools";
import { MASTER_LINES_PGN } from "@/lib/master-lines";

type Source = "local" | "masters";

function Bar({ m }: { m: TreeMove }) {
  const t = m.white + m.draw + m.black || 1;
  return (
    <div className="flex h-3 w-28 overflow-hidden rounded text-[9px]">
      <div className="bg-piece-white" style={{ width: `${(m.white / t) * 100}%` }} />
      <div className="bg-muted-foreground" style={{ width: `${(m.draw / t) * 100}%` }} />
      <div className="bg-piece-black" style={{ width: `${(m.black / t) * 100}%` }} />
    </div>
  );
}

export function OpeningTree({ fen, allPgn, gamePgn, onFen }: { fen: string; allPgn: string; gamePgn: string; onFen: (fen: string) => void }) {
  const [src, setSrc] = useState<Source>("local");
  const [masters, setMasters] = useState<TreeMove[] | null>(null);
  const [opening, setOpening] = useState("");
  const [err, setErr] = useState("");
  const tree = useMemo(() => buildTree(parseGames(allPgn)), [allPgn]);
  const local = useMemo(() => treeMoves(tree, fen), [tree, fen]);
  const offlineTree = useMemo(() => buildTree(parseGames(MASTER_LINES_PGN)), []);

  const novelty = useMemo(() => {
    const g = parseGames(gamePgn)[0];
    if (!g) return null;
    const others = parseGames(allPgn).filter((x) => x.text !== g.text);
    const ply = findNovelty(g, buildTree(others, 200));
    return ply && others.length ? { ply, san: g.sans[ply - 1]!, fen: g.fens[ply]! } : null;
  }, [gamePgn, allPgn]);

  useEffect(() => {
    if (src !== "masters") return;
    let dead = false;
    setErr(""); setMasters(null);
    fetch(`https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(fen)}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((d: { moves: { san: string; white: number; draws: number; black: number; averageRating: number }[]; opening?: { eco: string; name: string } }) => {
        if (dead) return;
        setOpening(d.opening ? `${d.opening.eco} · ${d.opening.name}` : "");
        setMasters(d.moves.map((m) => ({ san: m.san, games: m.white + m.draws + m.black, white: m.white, draw: m.draws, black: m.black, elo: m.averageRating, eloN: 1 })));
      })
      .catch(() => { if (!dead) { setOpening(""); setMasters(treeMoves(offlineTree, fen)); setErr("Teoría magistral integrada (el servicio en línea de partidas de maestros ya solo admite usuarios registrados). Las cifras indican cuántas líneas principales siguen cada jugada."); } });
    return () => { dead = true; };
  }, [src, fen, offlineTree]);

  const moves = src === "local" ? local : masters ?? [];
  function play(san: string) {
    try { const c = new Chess(fen); c.move(san); onFen(c.fen()); } catch { /* ignore */ }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <GitBranch className="h-4 w-4 text-primary" />
        <span className="font-display text-lg">Árbol de aperturas</span>
        <select value={src} onChange={(e) => setSrc(e.target.value as Source)} className="ml-auto rounded border border-input bg-background px-2 py-1 text-sm">
          <option value="local">Mis bases + PGN actual</option>
          <option value="masters">Base magistral</option>
        </select>
      </div>
      {opening && src === "masters" && <p className="text-sm font-medium">{opening}</p>}
      {err && <p className="text-xs text-muted-foreground">{err}</p>}
      {moves.length === 0 && !err ? (
        <p className="text-sm text-muted-foreground">{src === "local" ? "Ninguna partida de tus bases pasa por esta posición." : "Cargando…"}</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground"><tr><th className="text-left">Jugada</th><th>Partidas</th><th>Puntos</th><th>Elo med.</th><th /></tr></thead>
          <tbody>
            {moves.slice(0, 12).map((m) => {
              const t = m.white + m.draw + m.black || 1;
              const white = fen.split(" ")[1] === "w";
              const pts = ((white ? m.white : m.black) + m.draw / 2) / t;
              return (
                <tr key={m.san} className="cursor-pointer hover:bg-accent" onClick={() => play(m.san)}>
                  <td className="py-1 font-mono font-semibold">{m.san}</td>
                  <td className="text-center">{m.games}</td>
                  <td className="text-center">{Math.round(pts * 100)}%</td>
                  <td className="text-center">{m.eloN ? Math.round(m.elo / m.eloN) : "–"}</td>
                  <td><Bar m={m} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="rounded-md border border-border p-2 text-sm">
        <p className="flex items-center gap-1 font-medium"><Sparkles className="h-4 w-4 text-primary" />Detector de novedades</p>
        {novelty ? (
          <button className="mt-1 text-left hover:underline" onClick={() => onFen(novelty.fen)}>
            Novedad en la jugada {Math.ceil(novelty.ply / 2)}{novelty.ply % 2 ? "." : "..."} <strong className="font-mono">{novelty.san}</strong> <span className="rounded bg-primary px-1 text-xs text-primary-foreground">N</span> — no aparece en tus bases.
          </button>
        ) : <p className="text-muted-foreground">La partida actual sigue líneas conocidas de tus bases (o aún no tienes bases para comparar).</p>}
      </div>
    </div>
  );
}
