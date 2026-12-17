import { useMemo } from "react";
import { legalTargetsForSquare } from "@/lib/chess-board-hints";
import { BOARD_THEMES, pieceUrl, type BoardStyle } from "@/lib/board-themes";

const GLYPH: Record<string, string> = {
  wk: "♔",
  wq: "♕",
  wr: "♖",
  wb: "♗",
  wn: "♘",
  wp: "♙",
  bk: "♚",
  bq: "♛",
  br: "♜",
  bb: "♝",
  bn: "♞",
  bp: "♟",
};

export function fenToGrid(fen: string): string[][] {
  return (fen.split(" ")[0] ?? "").split("/").map((r) => {
    const cells: string[] = [];
    for (const c of r) {
      if (/\d/.test(c)) for (let i = 0; i < +c; i++) cells.push("");
      else cells.push((c === c.toUpperCase() ? "w" : "b") + c.toLowerCase());
    }
    return cells;
  });
}

export const MARK_COLORS: Record<string, string> = {
  G: "rgba(34,160,70,0.8)",
  R: "rgba(210,40,40,0.8)",
  Y: "rgba(230,180,20,0.85)",
  B: "rgba(40,110,220,0.8)",
};
export type BoardArrow = { from: string; to: string; color: string };

export function ChessBoard({
  fen,
  flipped = false,
  style,
  onSquare,
  arrow,
  marks,
  arrows,
  selectedSquare,
  showLegalMoves = false,
}: {
  fen: string;
  flipped?: boolean;
  style?: BoardStyle | undefined;
  onSquare?: ((sq: string) => void) | undefined;
  arrow?: string | undefined;
  marks?: Record<string, string> | undefined;
  arrows?: BoardArrow[] | undefined;
  selectedSquare?: string | null | undefined;
  showLegalMoves?: boolean | undefined;
}) {
  const theme = BOARD_THEMES.find((t) => t.id === style?.theme);
  const set = style?.pieces ?? "unicode";
  const rows = fenToGrid(fen);
  const order = flipped ? [...rows].reverse().map((r) => [...r].reverse()) : rows;
  const files = flipped ? "hgfedcba" : "abcdefgh";
  const sqName = (r: number, f: number) => files[f]! + (flipped ? r + 1 : 8 - r);
  const hl = arrow ? [arrow.slice(0, 2), arrow.slice(2, 4)] : [];
  const legalTargets = useMemo(
    () =>
      showLegalMoves && selectedSquare
        ? new Set(legalTargetsForSquare(fen, selectedSquare))
        : new Set<string>(),
    [fen, selectedSquare, showLegalMoves],
  );
  const center = (sq: string) => {
    const f = sq.charCodeAt(0) - 97,
      r = +sq[1]!;
    const x = flipped ? 7 - f : f,
      y = flipped ? r - 1 : 8 - r;
    return [x + 0.5, y + 0.5] as const;
  };
  return (
    <div
      className="relative aspect-square w-full overflow-hidden rounded-md border-4 border-board-frame shadow-lg"
      style={theme ? { borderColor: theme.frame } : undefined}
    >
      <div className="grid h-full w-full grid-cols-8 grid-rows-8">
        {order.flatMap((row, r) =>
          row.map((p, f) => {
            const light = (r + f) % 2 === 0;
            const sq = sqName(r, f);
            return (
              <div
                key={`${r}-${f}`}
                onClick={onSquare ? () => onSquare(sq) : undefined}
                className={`relative flex items-center justify-center ${onSquare ? "cursor-pointer" : ""} ${light ? "bg-board-light" : "bg-board-dark"}`}
                style={theme ? { background: light ? theme.light : theme.dark } : undefined}
              >
                {hl.includes(sq) && <div className="absolute inset-0 bg-primary/35" />}
                {marks?.[sq] && (
                  <div
                    className="absolute inset-0"
                    style={{ background: MARK_COLORS[marks[sq]!], opacity: 0.6 }}
                  />
                )}
                {p &&
                  (set === "unicode" ? (
                    <span
                      className={`relative select-none leading-none text-[min(8vw,2.6rem)] ${p.startsWith("w") ? "text-piece-white [text-shadow:0_0_2px_var(--piece-black),0_0_1px_var(--piece-black)]" : "text-piece-black"}`}
                    >
                      {GLYPH[p]}
                    </span>
                  ) : (
                    <img
                      src={pieceUrl(set, p)}
                      alt={p}
                      draggable={false}
                      className="relative h-[90%] w-[90%] select-none"
                    />
                  ))}
                {legalTargets.has(sq) &&
                  (p ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-1 z-10 rounded-full border-2 border-black/30 shadow-[inset_0_0_0_2px_rgba(255,255,255,0.25)] sm:border-4"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute z-10 h-[28%] w-[28%] rounded-full bg-black/30 shadow-[0_0_0_1px_rgba(255,255,255,0.25)]"
                    />
                  ))}
                {f === 0 && (
                  <span className="absolute left-0.5 top-0 text-[9px] font-semibold opacity-60">
                    {flipped ? r + 1 : 8 - r}
                  </span>
                )}
                {r === 7 && (
                  <span className="absolute bottom-0 right-0.5 text-[9px] font-semibold opacity-60">
                    {files[f]}
                  </span>
                )}
              </div>
            );
          }),
        )}
      </div>
      {arrows && arrows.length > 0 && (
        <svg viewBox="0 0 8 8" className="pointer-events-none absolute inset-0 h-full w-full">
          <defs>
            {Object.entries(MARK_COLORS).map(([k, c]) => (
              <marker
                key={k}
                id={`ah-${k}`}
                markerWidth="3"
                markerHeight="3"
                refX="1.5"
                refY="1.5"
                orient="auto"
                markerUnits="strokeWidth"
              >
                <path d="M0,0 L3,1.5 L0,3 z" fill={c} />
              </marker>
            ))}
          </defs>
          {arrows.map((a, i) => {
            const [x1, y1] = center(a.from),
              [x2, y2] = center(a.to);
            const len = Math.hypot(x2 - x1, y2 - y1) || 1;
            const ex = x2 - ((x2 - x1) / len) * 0.35,
              ey = y2 - ((y2 - y1) / len) * 0.35;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={ex}
                y2={ey}
                stroke={MARK_COLORS[a.color]}
                strokeWidth={0.16}
                strokeLinecap="round"
                markerEnd={`url(#ah-${a.color})`}
              />
            );
          })}
        </svg>
      )}
    </div>
  );
}
