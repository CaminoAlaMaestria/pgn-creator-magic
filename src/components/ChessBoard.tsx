const GLYPH: Record<string, string> = {
  wk: "♔", wq: "♕", wr: "♖", wb: "♗", wn: "♘", wp: "♙",
  bk: "♚", bq: "♛", br: "♜", bb: "♝", bn: "♞", bp: "♟",
};

export function ChessBoard({ fen, flipped = false }: { fen: string; flipped?: boolean }) {
  const rows = (fen.split(" ")[0] ?? "").split("/").map((r) => {
    const cells: string[] = [];
    for (const c of r) {
      if (/\d/.test(c)) for (let i = 0; i < +c; i++) cells.push("");
      else cells.push((c === c.toUpperCase() ? "w" : "b") + c.toLowerCase());
    }
    return cells;
  });
  const order = flipped ? [...rows].reverse().map((r) => [...r].reverse()) : rows;
  const files = flipped ? "hgfedcba" : "abcdefgh";
  return (
    <div className="aspect-square w-full overflow-hidden rounded-md border-4 border-board-frame shadow-lg">
      <div className="grid h-full w-full grid-cols-8 grid-rows-8">
        {order.flatMap((row, r) =>
          row.map((p, f) => {
            const light = (r + f) % 2 === 0;
            return (
              <div
                key={`${r}-${f}`}
                className={`relative flex items-center justify-center ${light ? "bg-board-light" : "bg-board-dark"}`}
              >
                {p && (
                  <span
                    className={`select-none leading-none text-[min(8vw,2.6rem)] ${p.startsWith("w") ? "text-piece-white [text-shadow:0_0_2px_var(--piece-black),0_0_1px_var(--piece-black)]" : "text-piece-black"}`}
                  >
                    {GLYPH[p]}
                  </span>
                )}
                {f === 0 && (
                  <span className="absolute left-0.5 top-0 text-[9px] font-semibold opacity-60">
                    {flipped ? r + 1 : 8 - r}
                  </span>
                )}
                {r === 7 && (
                  <span className="absolute bottom-0 right-0.5 text-[9px] font-semibold opacity-60">{files[f]}</span>
                )}
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}
