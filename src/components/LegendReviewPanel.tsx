import { Button } from "@/components/ui/button";
import { CircleAlert, CircleCheck, CircleHelp, ThumbsUp } from "lucide-react";
import type {
  LegendGameReview,
  ReviewCategory,
  ReviewMove,
  ReviewQuality,
} from "@/lib/legend-review";

const QUALITY: Record<ReviewQuality, { label: string; color: string }> = {
  best: { label: "Mejor", color: "text-emerald-600 dark:text-emerald-400" },
  excellent: { label: "Excelente", color: "text-green-600 dark:text-green-400" },
  good: { label: "Buena", color: "text-lime-700 dark:text-lime-400" },
  inaccuracy: { label: "Imprecisión", color: "text-yellow-700 dark:text-yellow-400" },
  mistake: { label: "Error", color: "text-orange-600 dark:text-orange-400" },
  blunder: { label: "Error grave", color: "text-red-600 dark:text-red-400" },
};

const QUALITY_ORDER: ReviewQuality[] = [
  "best",
  "excellent",
  "good",
  "inaccuracy",
  "mistake",
  "blunder",
];

function averageLoss(moves: ReviewMove[]) {
  if (!moves.length) return 0;
  return Math.round(moves.reduce((sum, move) => sum + move.lossCp, 0) / moves.length);
}

function EvaluationGraph({
  review,
  selectedPly,
}: {
  review: LegendGameReview;
  selectedPly: number;
}) {
  const width = 960;
  const height = 150;
  const padding = 10;
  const points = review.positions.map((position, index) => {
    const x = padding + (index / Math.max(1, review.positions.length - 1)) * (width - padding * 2);
    const bounded = Math.max(-800, Math.min(800, position.cp));
    const y = height / 2 - (bounded / 800) * (height / 2 - padding);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const markerX =
    padding + (selectedPly / Math.max(1, review.positions.length - 1)) * (width - padding * 2);

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>↑ Ventaja de blancas</span>
        <span>Equilibrado</span>
        <span>↓ Ventaja de negras</span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-32 w-full rounded-md border border-border bg-muted/40"
        role="img"
        aria-label="Gráfico de evaluación de la partida; arriba favorece a blancas y abajo a negras"
        preserveAspectRatio="none"
      >
        <line
          x1={padding}
          x2={width - padding}
          y1={height / 2}
          y2={height / 2}
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeDasharray="5 5"
        />
        <line
          x1={markerX}
          x2={markerX}
          y1={padding}
          y2={height - padding}
          stroke="currentColor"
          strokeOpacity="0.45"
        />
        <polyline
          points={points.join(" ")}
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinejoin="round"
          strokeLinecap="round"
          className="text-primary"
        />
      </svg>
      <p className="text-right text-xs text-muted-foreground">
        Profundidad {review.depth} · valoración orientativa de Stockfish
      </p>
    </div>
  );
}

function SideSummary({
  title,
  moves,
  summary,
}: {
  title: string;
  moves: ReviewMove[];
  summary: LegendGameReview["white"];
}) {
  return (
    <section className="rounded-lg border border-border bg-card p-3">
      <div className="flex items-baseline justify-between gap-2">
        <h4 className="font-semibold">{title}</h4>
        <span className="text-xs text-muted-foreground">{summary.moves} jugadas</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Pérdida media: {averageLoss(moves)} centipeones
      </p>
      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-sm sm:grid-cols-3">
        {QUALITY_ORDER.map((quality) => (
          <div key={quality} className="flex items-center justify-between gap-2">
            <span className={QUALITY[quality].color}>{QUALITY[quality].label}</span>
            <span className="font-semibold">{summary.counts[quality]}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

const REVIEW_CATEGORIES: { key: ReviewCategory; label: string }[] = [
  { key: "opening", label: "Apertura" },
  { key: "tactics", label: "Tácticas" },
  { key: "strategy", label: "Estrategia" },
  { key: "endgame", label: "Final de partida" },
];

function CategoryCell({ moves }: { moves: ReviewMove[] }) {
  if (!moves.length) return <span className="text-sm text-muted-foreground">— Sin jugadas</span>;

  const loss = averageLoss(moves);
  const status =
    loss <= 20
      ? {
          label: "Muy sólido",
          color: "text-emerald-700 dark:text-emerald-300",
          badge: "bg-emerald-500/15",
          icon: <CircleCheck className="h-4 w-4" />,
        }
      : loss <= 60
        ? {
            label: "Bien",
            color: "text-green-700 dark:text-green-300",
            badge: "bg-green-500/15",
            icon: <ThumbsUp className="h-4 w-4" />,
          }
        : loss <= 140
          ? {
              label: "Mejorable",
              color: "text-amber-700 dark:text-amber-300",
              badge: "bg-amber-500/15",
              icon: <CircleHelp className="h-4 w-4" />,
            }
          : {
              label: "Revisar errores",
              color: "text-red-700 dark:text-red-300",
              badge: "bg-red-500/15",
              icon: <CircleAlert className="h-4 w-4" />,
            };

  return (
    <div title={`${moves.length} jugadas · pérdida media ${loss} centipeones`}>
      <div className="flex items-center gap-2">
        <span className={`inline-flex rounded-full p-1.5 ${status.badge} ${status.color}`}>
          {status.icon}
        </span>
        <span className={`text-sm font-medium ${status.color}`}>{status.label}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {moves.length} jug. · {loss} cp
      </p>
    </div>
  );
}

function CategoryBreakdown({ review, rivalName }: { review: LegendGameReview; rivalName: string }) {
  return (
    <section
      className="space-y-3 rounded-lg border border-border bg-card p-3"
      aria-label="Rendimiento por áreas"
    >
      <div>
        <h4 className="font-semibold">Rendimiento por fases y tácticas</h4>
        <p className="text-xs text-muted-foreground">
          Resumen comparativo de tus jugadas y las de la leyenda.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-muted-foreground">
              <th scope="col" className="px-2 py-2 font-medium">
                Área
              </th>
              <th scope="col" className="px-2 py-2 font-medium">
                Tú · blancas
              </th>
              <th scope="col" className="px-2 py-2 font-medium">
                {rivalName} · negras
              </th>
            </tr>
          </thead>
          <tbody>
            {REVIEW_CATEGORIES.map((category) => {
              const whiteMoves = review.moves.filter(
                (move) => move.color === "w" && move.categories.includes(category.key),
              );
              const blackMoves = review.moves.filter(
                (move) => move.color === "b" && move.categories.includes(category.key),
              );
              return (
                <tr key={category.key} className="border-b border-border last:border-0">
                  <th scope="row" className="px-2 py-3 font-medium">
                    {category.label}
                  </th>
                  <td className="px-2 py-3">
                    <CategoryCell moves={whiteMoves} />
                  </td>
                  <td className="px-2 py-3">
                    <CategoryCell moves={blackMoves} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Cálculo orientativo: apertura hasta la jugada 10; final cuando se cambian las damas o quedan
        pocas piezas. Las tácticas pueden solaparse con otras fases.
      </p>
    </section>
  );
}

export function LegendReviewPanel({
  review,
  selectedPly,
  rivalName,
  onSelectPly,
}: {
  review: LegendGameReview;
  selectedPly: number;
  rivalName: string;
  onSelectPly: (ply: number) => void;
}) {
  const whiteMoves = review.moves.filter((move) => move.color === "w");
  const blackMoves = review.moves.filter((move) => move.color === "b");

  return (
    <section
      className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm"
      aria-label="Análisis de la partida"
    >
      <div>
        <h3 className="font-display text-2xl">Revisión de partida</h3>
        <p className="text-sm text-muted-foreground">
          Cada posición se ha evaluado localmente con Stockfish. Las etiquetas son orientativas y
          pueden variar según la profundidad.
        </p>
      </div>
      <EvaluationGraph review={review} selectedPly={selectedPly} />
      <div className="grid gap-3 md:grid-cols-2">
        <SideSummary title="Tú · blancas" moves={whiteMoves} summary={review.white} />
        <SideSummary title={`${rivalName} · negras`} moves={blackMoves} summary={review.black} />
      </div>
      <CategoryBreakdown review={review} rivalName={rivalName} />
      <div>
        <h4 className="mb-2 font-semibold">
          Jugadas analizadas · toca una para revisar esa posición
        </h4>
        <div className="grid max-h-72 gap-1 overflow-y-auto rounded-lg border border-border p-2 sm:grid-cols-2">
          {review.moves.map((move) => {
            const moveNumber = Math.ceil(move.ply / 2);
            const prefix = move.color === "w" ? `${moveNumber}.` : `${moveNumber}…`;
            const selected = selectedPly === move.ply;
            return (
              <Button
                key={move.ply}
                type="button"
                size="sm"
                variant={selected ? "default" : "ghost"}
                aria-pressed={selected}
                onClick={() => onSelectPly(move.ply)}
                className="w-full justify-between gap-3"
              >
                <span className="font-mono">
                  {prefix} {move.san}
                </span>
                <span className={`text-xs ${QUALITY[move.quality].color}`}>
                  {QUALITY[move.quality].label}
                </span>
              </Button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
