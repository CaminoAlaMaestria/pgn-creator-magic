import { createFileRoute, Link } from "@tanstack/react-router";
import { LanguagePicker, useLang } from "@/components/LanguagePicker";
import { legendText, legendQuote, legendBio } from "@/lib/legend-i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import {
  ArrowLeft,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Flag,
  Lock,
  RefreshCw,
  Share2,
  Swords,
  Undo2,
  Volume2,
  VolumeX,
  Medal,
} from "lucide-react";
import { toast } from "sonner";
import { makeRewardCode, type RewardCode } from "@/lib/diagonal-code";
import { Button } from "@/components/ui/button";
import { ChessBoard } from "@/components/ChessBoard";
import { createEngine } from "@/lib/engine";
import {
  LEGENDS,
  ERAS,
  applyResult,
  engineSettings,
  isLegendUnlocked,
  loadProgress,
  saveProgress,
  type Legend,
  type Progress,
} from "@/lib/legends";
import {
  assessDuelPosition,
  classifyDuelMove,
  imminentThreat,
  duelComment,
  defeatComment,
  shouldAnnounceDuelComment,
  type DuelEvent,
} from "@/lib/legend-commentary";
import { SaveDuelGame } from "@/components/SaveDuelGame";
import { LegendReviewPanel } from "@/components/LegendReviewPanel";
import {
  analyzeLegendGame,
  pliesToUndoLastPlayerTurn,
  type LegendGameReview,
} from "@/lib/legend-review";
import { BIOS } from "@/lib/legend-bios";
import {
  BOARD_THEMES,
  PIECE_SETS,
  loadBoardStyle,
  saveBoardStyle,
  type BoardStyle,
} from "@/lib/board-themes";

const FEMALE_LEGENDS = ["Marie Curie", "Judit Polgár"];
const FEMALE_RE =
  /female|mujer|m[oó]nica|paulina|luc[ií]a|elena|laura|carmen|helena|marisol|sabina|isabela|conchita|penélope|esperanza|google español/i;
const MALE_RE =
  /male|hombre|jorge|pablo|diego|manuel|carlos|juan|enrique|miguel|álvaro|alvaro|antonio|raul|raúl/i;

function speak(text: string, female = false) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const s = window.speechSynthesis;
  s.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "es-ES";
  const es = s.getVoices().filter((v) => v.lang.toLowerCase().startsWith("es"));
  const voice = female
    ? es.find((v) => FEMALE_RE.test(v.name) && !/\bmale\b/i.test(v.name))
    : es.find((v) => MALE_RE.test(v.name) && !/female/i.test(v.name));
  u.voice = voice ?? es[0] ?? null;
  u.pitch = female ? 1.25 : 0.8;
  s.speak(u);
}
function stopSpeaking() {
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
}

async function shareOrCopy(data: ShareData, copiedMessage: string) {
  const fallbackText = [data.text, data.url].filter(Boolean).join("\n\n");
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share(data);
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(fallbackText);
    toast.success(copiedMessage);
  } catch {
    toast.error("No se pudo compartir ni copiar el contenido.");
  }
}

let audioCtx: AudioContext | null = null;
function playTick() {
  if (typeof window === "undefined") return;
  try {
    audioCtx ??= new AudioContext();
    const ctx = audioCtx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(400, t + 0.05);
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.08);
  } catch {
    /* audio unavailable */
  }
}

export const Route = createFileRoute("/leyendas")({
  head: () => ({
    meta: [
      { title: "Duelo de leyendas — PGN Scribe" },
      {
        name: "description",
        content:
          "Juega contra 40 rivales históricos de dificultad progresiva y desbloquea nuevas leyendas.",
      },
      { property: "og:title", content: "Duelo de leyendas — PGN Scribe" },
      {
        property: "og:description",
        content: "Una campaña de ajedrez desde Leonardo da Vinci hasta Magnus Carlsen.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LegendsPage,
});

type DisplayEvaluation = { cp: number; mate: boolean; label?: string };

function formatEvaluation(evaluation: DisplayEvaluation | null) {
  if (!evaluation) return "—";
  if (evaluation.label) return "—";
  if (evaluation.mate) return evaluation.cp > 0 ? "+M" : "−M";
  const pawns = evaluation.cp / 100;
  return `${pawns > 0 ? "+" : pawns < 0 ? "−" : ""}${Math.abs(pawns).toFixed(1)}`;
}

function EvaluationBar({
  evaluation,
  rivalName,
  loading,
}: {
  evaluation: DisplayEvaluation | null;
  rivalName: string;
  loading: boolean;
}) {
  const whitePercent = !evaluation
    ? 50
    : evaluation.mate
      ? evaluation.cp > 0
        ? 100
        : 0
      : Math.max(2, Math.min(98, 100 / (1 + Math.exp(-evaluation.cp / 250))));
  const lead = !evaluation
    ? loading
      ? "Calculando…"
      : "Sin valoración"
    : evaluation.label
      ? `${rivalName} gana por rendición`
      : evaluation.mate
        ? evaluation.cp > 0
          ? "Mate para ti"
          : "Mate para la leyenda"
        : Math.abs(evaluation.cp) < 30
          ? "Igualado"
          : evaluation.cp > 0
            ? "Tú vas ganando"
            : `${rivalName} va ganando`;

  return (
    <aside
      className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1 text-center text-[10px]"
      aria-label={`Ventaja de la partida: ${lead}. Evaluación ${formatEvaluation(evaluation)} peones desde el punto de vista de blancas.`}
    >
      <span className="max-w-full truncate font-medium" title={rivalName}>
        Rival
      </span>
      <div className="relative flex min-h-40 w-7 flex-1 flex-col overflow-hidden rounded border border-border bg-zinc-800 shadow-inner">
        <div
          className="absolute inset-x-0 bottom-0 bg-white transition-[height] duration-500"
          style={{ height: `${whitePercent}%` }}
        />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-red-500/70" />
      </div>
      <span className="font-mono text-xs font-bold" aria-live="polite">
        {evaluation ? formatEvaluation(evaluation) : loading ? "…" : "—"}
      </span>
      <span className="max-w-full truncate font-medium">Tú</span>
      <span className="text-muted-foreground">{lead}</span>
    </aside>
  );
}

function LegendsPage() {
  const { lang, auto, t, reload } = useLang();
  const [progress, setProgress] = useState<Progress>({ unlocked: 1, record: {} });
  const [rival, setRival] = useState<Legend | null>(null);
  const [game, setGame] = useState(() => new Chess());
  const [selected, setSelected] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [engineError, setEngineError] = useState("");
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState("");
  const [medal, setMedal] = useState<Legend | null>(null);
  const [reward, setReward] = useState<RewardCode | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [comment, setComment] = useState("");
  const evaluatedWhite = useRef("");
  const lastComment = useRef({ ply: 0, at: 0 });
  const [boardStyle, setBoardStyle] = useState<BoardStyle>({ theme: "wood", pieces: "cburnett" });
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [positionEvaluation, setPositionEvaluation] = useState<DisplayEvaluation | null>(null);
  const [evaluating, setEvaluating] = useState(false);
  const [review, setReview] = useState<LegendGameReview | null>(null);
  const [reviewRunning, setReviewRunning] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewProgress, setReviewProgress] = useState({ completed: 0, total: 0 });
  const recorded = useRef(false);
  const duelSection = useRef<HTMLElement>(null);
  const reviewAbort = useRef<AbortController | null>(null);
  const evaluationCache = useRef(new Map<string, DisplayEvaluation>());
  const displayedFenRef = useRef("");
  const [scrollRequest, setScrollRequest] = useState(0);
  const fen = game.fen();
  const moveHistory = game.history({ verbose: true });
  const totalPlies = moveHistory.length;
  const displayPly = Math.max(0, Math.min(viewPly ?? totalPlies, totalPlies));
  const displayFen =
    displayPly === 0
      ? (moveHistory[0]?.before ?? new Chess().fen())
      : (moveHistory[displayPly - 1]?.after ?? fen);
  const reviewing = viewPly !== null;
  const gameOver = game.isGameOver();
  const checkmate = game.isCheckmate();
  displayedFenRef.current = displayFen;

  const rememberEvaluation = useCallback((positionFen: string, evaluation: DisplayEvaluation) => {
    evaluationCache.current.set(positionFen, evaluation);
    if (displayedFenRef.current === positionFen) {
      setPositionEvaluation(evaluation);
      setEvaluating(false);
    }
  }, []);

  useEffect(() => {
    setProgress(loadProgress());
    setBoardStyle(loadBoardStyle());
    return () => {
      reviewAbort.current?.abort();
      stopSpeaking();
    };
  }, []);
  useEffect(() => {
    if (!scrollRequest) return;
    duelSection.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "start",
    });
  }, [scrollRequest]);

  useEffect(() => {
    if (!rival) {
      setPositionEvaluation(null);
      setEvaluating(false);
      return;
    }

    const reviewedPosition = review?.positions[displayPly];
    if (reviewedPosition) {
      const evaluation = { cp: reviewedPosition.cp, mate: reviewedPosition.mate };
      evaluationCache.current.set(displayFen, evaluation);
      setPositionEvaluation(evaluation);
      setEvaluating(false);
      return;
    }

    if (displayPly === 0) {
      const evaluation = { cp: 0, mate: false };
      evaluationCache.current.set(displayFen, evaluation);
      setPositionEvaluation(evaluation);
      setEvaluating(false);
      return;
    }

    if (!reviewing && gameOver) {
      const evaluation = {
        cp: checkmate ? (game.turn() === "b" ? 10000 : -10000) : 0,
        mate: checkmate,
      };
      evaluationCache.current.set(displayFen, evaluation);
      setPositionEvaluation(evaluation);
      setEvaluating(false);
      return;
    }

    if (!reviewing && result) {
      const evaluation = { cp: -10000, mate: false, label: "Rendición" };
      evaluationCache.current.set(displayFen, evaluation);
      setPositionEvaluation(evaluation);
      setEvaluating(false);
      return;
    }

    const cached = evaluationCache.current.get(displayFen);
    if (cached) {
      setPositionEvaluation(cached);
      setEvaluating(false);
      return;
    }

    if (!reviewing && !gameOver && !result && totalPlies % 2 === 1) {
      // The commentary pass already evaluates the player's latest move and will share that score.
      setPositionEvaluation(null);
      setEvaluating(true);
      return;
    }

    if (reviewRunning) {
      setPositionEvaluation(null);
      setEvaluating(true);
      return;
    }

    const controller = new AbortController();
    setPositionEvaluation(null);
    setEvaluating(true);
    void assessDuelPosition(displayFen, controller.signal)
      .then((assessment) => {
        if (controller.signal.aborted) return;
        if (assessment)
          rememberEvaluation(displayFen, { cp: assessment.cp, mate: assessment.mate });
        else setEvaluating(false);
      })
      .finally(() => {
        if (!controller.signal.aborted) setEvaluating(false);
      });
    return () => controller.abort();
  }, [
    displayFen,
    displayPly,
    totalPlies,
    game,
    gameOver,
    checkmate,
    result,
    reviewing,
    review,
    reviewRunning,
    rival,
    rememberEvaluation,
  ]);

  function updateStyle(s: BoardStyle) {
    setBoardStyle(s);
    saveBoardStyle(s);
  }

  function start(next: Legend) {
    if (!isLegendUnlocked(progress, next.n)) return;
    if (
      rival &&
      !result &&
      !game.isGameOver() &&
      game.history().length &&
      !window.confirm("¿Abandonar la partida actual?")
    )
      return;
    reviewAbort.current?.abort();
    reviewAbort.current = null;
    const fresh = new Chess();
    fresh.header(
      "Event",
      "Duelo de leyendas",
      "White",
      "Jugador",
      "Black",
      next.name,
      "Result",
      "*",
    );
    recorded.current = false;
    evaluatedWhite.current = "";
    lastComment.current = { ply: 0, at: Date.now() };
    stopSpeaking();
    setRival(next);
    setGame(fresh);
    setSelected(null);
    setViewPly(null);
    setPositionEvaluation({ cp: 0, mate: false });
    setEvaluating(false);
    evaluationCache.current.clear();
    evaluationCache.current.set(fresh.fen(), { cp: 0, mate: false });
    setReview(null);
    setReviewRunning(false);
    setReviewError("");
    setReviewProgress({ completed: 0, total: 0 });
    setResult("");
    setEngineError("");
    setMedal(null);
    setReward(null);
    setComment("");
    setScrollRequest((request) => request + 1);
    if (voiceEnabled)
      speak(`${next.name}: ${legendQuote(lang, next)}`, FEMALE_LEGENDS.includes(next.name));
  }

  function finish(next: Chess) {
    if (!rival || !next.isGameOver() || recorded.current) return;
    recorded.current = true;
    const won = next.isCheckmate() && next.turn() === "b";
    const lost = next.isCheckmate() && next.turn() === "w";
    const updated = applyResult(progress, rival.n, won ? "w" : lost ? "l" : "d");
    saveProgress(updated);
    setProgress(updated);
    next.header("Result", won ? "1-0" : lost ? "0-1" : "1/2-1/2");
    setResult(
      won
        ? legendText(lang, "victoria")
        : lost
          ? legendText(lang, "derrota")
          : legendText(lang, "tablas"),
    );
    if (won) {
      const line = defeatComment(rival);
      setComment(line);
      setMedal(rival);
      setReward(makeRewardCode(rival.n));
      if (voiceEnabled)
        speak(`${line} ${legendBio(lang, rival.n)}`, FEMALE_LEGENDS.includes(rival.name));
    }
  }

  function undoTurn() {
    const moves = game.history({ verbose: true });
    if (!rival || !moves.length || result || game.isGameOver()) return;
    const removeCount = pliesToUndoLastPlayerTurn(moves.length);
    const next = new Chess();
    try {
      next.loadPgn(game.pgn());
      for (let i = 0; i < removeCount; i++) next.undo();
      next.header("Result", "*");
    } catch {
      toast.error("No se pudo deshacer el turno. La partida se ha mantenido intacta.");
      return;
    }
    recorded.current = false;
    evaluatedWhite.current = "";
    lastComment.current = { ply: next.history().length, at: Date.now() };
    stopSpeaking();
    setGame(next);
    setViewPly(null);
    setSelected(null);
    setComment("");
    setEngineError("");
    setPositionEvaluation(evaluationCache.current.get(next.fen()) ?? null);
  }

  function resign() {
    if (!rival || result || game.isGameOver() || reviewing) return;
    if (!window.confirm(`¿Rendirte contra ${rival.name}? Se registrará como derrota.`)) return;
    const next = new Chess();
    try {
      next.loadPgn(game.pgn());
      next.header("Result", "0-1", "Termination", "resignation");
    } catch {
      toast.error("No se pudo cerrar la partida. No se ha registrado la rendición.");
      return;
    }
    const updated = applyResult(progress, rival.n, "l");
    saveProgress(updated);
    setProgress(updated);
    recorded.current = true;
    stopSpeaking();
    setGame(next);
    setResult(`Te has rendido. ${legendText(lang, "derrota")}`);
    setPositionEvaluation({ cp: -10000, mate: false, label: "Rendición" });
    setViewPly(null);
    setSelected(null);
    setComment("");
    setMedal(null);
    setReward(null);
  }

  async function analyzeGame() {
    if (!result || !totalPlies || reviewRunning) return;
    reviewAbort.current?.abort();
    const controller = new AbortController();
    reviewAbort.current = controller;
    setReview(null);
    setReviewError("");
    setReviewRunning(true);
    setReviewProgress({ completed: 0, total: totalPlies + 1 });
    try {
      const analysis = await analyzeLegendGame(
        game.pgn(),
        controller.signal,
        (completed, total) => {
          setReviewProgress({ completed, total });
        },
      );
      if (!controller.signal.aborted) {
        setReview(analysis);
        setViewPly(null);
      }
    } catch (error) {
      if (!controller.signal.aborted)
        setReviewError(error instanceof Error ? error.message : "No se pudo analizar la partida.");
    } finally {
      if (reviewAbort.current === controller) {
        reviewAbort.current = null;
        setReviewRunning(false);
      }
    }
  }

  function cancelReview() {
    reviewAbort.current?.abort();
    reviewAbort.current = null;
    setReviewRunning(false);
    setEvaluating(false);
  }

  function reviewPly(ply: number) {
    setSelected(null);
    setViewPly(Math.max(0, Math.min(ply, totalPlies)));
  }

  function returnToLivePosition() {
    setSelected(null);
    setViewPly(null);
  }

  useEffect(() => {
    if (!rival || game.isGameOver() || result) return;
    const moves = game.history({ verbose: true });
    const last = moves[moves.length - 1];
    if (!last) return;
    const announce = (event: DuelEvent) => {
      const now = Date.now();
      if (!shouldAnnounceDuelComment(event, moves.length, now, lastComment.current)) return;
      if (voiceEnabled && window.speechSynthesis?.speaking) return;
      const line = duelComment(rival, event, Math.floor(moves.length / 2));
      lastComment.current = { ply: moves.length, at: now };
      setComment(line);
      if (voiceEnabled) speak(line, FEMALE_LEGENDS.includes(rival.name));
    };
    if (last.color === "b" && game.isCheck()) {
      announce("check");
      return;
    }
    const white = last.color === "w" ? last : moves[moves.length - 2];
    if (!white || white.color !== "w") return;
    const key = `${rival.n}:${moves.length - (last.color === "b" ? 1 : 0)}:${white.after}`;
    if (evaluatedWhite.current === key) return;
    const controller = new AbortController();
    void (async () => {
      const before = await assessDuelPosition(white.before, controller.signal);
      if (!before || controller.signal.aborted) return;
      const after = await assessDuelPosition(white.after, controller.signal);
      if (!after || controller.signal.aborted) return;
      rememberEvaluation(white.after, { cp: after.cp, mate: after.mate });
      evaluatedWhite.current = key;
      const event = classifyDuelMove(
        before,
        after,
        white.from + white.to + (white.promotion ?? ""),
      );
      if (event === "blunder") announce(event);
      else if (last.color === "w" && imminentThreat(white.after, after)) announce("threat");
      else if (event) announce(event);
    })();
    return () => controller.abort();
  }, [game, rival, voiceEnabled, result, rememberEvaluation]);

  function play(square: string) {
    if (!rival || result || reviewing || thinking || game.turn() !== "w" || game.isGameOver())
      return;
    if (selected) {
      const next = new Chess();
      next.loadPgn(game.pgn());
      try {
        next.move({ from: selected, to: square, promotion: "q" });
        playTick();
        finish(next);
        setGame(next);
        setSelected(null);
        return;
      } catch {
        /* Selecting another piece is allowed. */
      }
    }
    setSelected(
      game
        .board()
        .flat()
        .some((p) => p?.square === square && p.color === "w")
        ? square
        : null,
    );
  }

  useEffect(() => {
    if (!rival || result || reviewing || game.turn() !== "b" || game.isGameOver()) {
      setThinking(false);
      return;
    }
    let cancelled = false;
    let worker: Worker | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setThinking(true);
    setEngineError("");
    const legal = game.moves({ verbose: true });
    const settings = engineSettings(rival.elo);
    function commit(move: string) {
      if (cancelled) return;
      const next = new Chess();
      next.loadPgn(game.pgn());
      try {
        if (/^[a-h][1-8][a-h][1-8]/.test(move))
          next.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] ?? "q" });
        else next.move(move);
        playTick();
        finish(next);
        setGame(next);
        setThinking(false);
      } catch {
        setEngineError("El motor devolvió una jugada no válida. Inténtalo de nuevo.");
        setThinking(false);
      }
      if (timer) clearTimeout(timer);
      worker?.terminate();
    }
    const bookMove = rival.book[game.history().length];
    if (bookMove && legal.some((m) => m.san === bookMove))
      timer = setTimeout(() => commit(bookMove), 450);
    else if (Math.random() * 100 < settings.randomPct) {
      const move = legal[Math.floor(Math.random() * legal.length)];
      if (move) timer = setTimeout(() => commit(move.san), 450);
    } else {
      const fail = () => {
        if (cancelled) return;
        worker?.terminate();
        setThinking(false);
        setEngineError(
          "No se pudo obtener la jugada del motor. Comprueba la conexión y reintenta.",
        );
      };
      timer = setTimeout(fail, 45000);
      createEngine("lite-single", (line) => {
        if (cancelled || !worker) return;
        if (line === "uciok") worker.postMessage("isready");
        if (line === "readyok") {
          worker.postMessage(`setoption name Skill Level value ${settings.skill}`);
          worker.postMessage(
            `setoption name UCI_LimitStrength value ${settings.limitElo !== null}`,
          );
          if (settings.limitElo !== null)
            worker.postMessage(`setoption name UCI_Elo value ${settings.limitElo}`);
          worker.postMessage(`position fen ${fen}`);
          worker.postMessage(`go depth ${settings.depth}`);
        }
        if (line.startsWith("bestmove ")) {
          const move = line.split(/\s+/)[1];
          if (move) commit(move);
          else fail();
        }
      })
        .then((engine) => {
          if (cancelled) {
            engine.worker.terminate();
            return;
          }
          worker = engine.worker;
          worker.onerror = fail;
        })
        .catch(fail);
    }
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      worker?.terminate();
    };
  }, [fen, rival, retry, result, reviewing]); // eslint-disable-line react-hooks/exhaustive-deps

  function download() {
    const url = URL.createObjectURL(
      new Blob([game.pgn() + "\n"], { type: "application/x-chess-pgn" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `duelo-${rival?.n ?? 1}.pgn`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function shareGame() {
    if (!rival || !totalPlies) return;
    const url = new URL("/leyendas", window.location.origin).toString();
    void shareOrCopy(
      {
        title: `Partida contra ${rival.name} · PGN Scribe`,
        text: `Partida PGN contra ${rival.name}:\n\n${game.pgn()}`,
        url,
      },
      "PGN y enlace copiados",
    );
  }

  function shareApp() {
    const url = new URL("/leyendas", window.location.origin).toString();
    void shareOrCopy(
      {
        title: "PGN Scribe · Duelo de leyendas",
        text: "Juega al ajedrez contra leyendas en PGN Scribe.",
        url,
      },
      "Enlace a PGN Scribe copiado",
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-5">
          <div className="flex items-center gap-3">
            <img src="/icon-512.png" alt="" width={40} height={40} className="rounded-md" />
            <h1 className="font-display text-2xl font-semibold">Duelo de leyendas</h1>
          </div>
          <div className="flex items-center gap-2">
            <LanguagePicker lang={lang} auto={auto} onChange={reload} />
            <Button asChild variant="outline">
              <Link to="/">
                <ArrowLeft />
                {t("volver_app")}
              </Link>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-8">
        {rival && (
          <section
            ref={duelSection}
            aria-label="Tablero del duelo"
            className="mb-8 grid scroll-mt-4 gap-6 lg:grid-cols-[minmax(0,520px)_1fr]"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap justify-end gap-2 text-sm">
                <select
                  aria-label="Tablero"
                  value={boardStyle.theme}
                  onChange={(e) => updateStyle({ ...boardStyle, theme: e.target.value })}
                  className="rounded border border-input bg-background px-2 py-1"
                >
                  {BOARD_THEMES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Piezas"
                  value={boardStyle.pieces}
                  onChange={(e) => updateStyle({ ...boardStyle, pieces: e.target.value })}
                  className="rounded border border-input bg-background px-2 py-1"
                >
                  {PIECE_SETS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-stretch gap-2">
                <div className="min-w-0 flex-1">
                  <ChessBoard
                    fen={displayFen}
                    style={boardStyle}
                    onSquare={reviewing ? undefined : play}
                    arrow={reviewing ? undefined : selected ? selected + selected : undefined}
                    selectedSquare={reviewing ? null : selected}
                    showLegalMoves={!reviewing}
                  />
                </div>
                <EvaluationBar
                  evaluation={
                    review?.positions[displayPly]
                      ? {
                          cp: review.positions[displayPly]!.cp,
                          mate: review.positions[displayPly]!.mate,
                        }
                      : positionEvaluation
                  }
                  rivalName={rival.name}
                  loading={evaluating}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={displayPly === 0}
                  onClick={() => reviewPly(displayPly - 1)}
                >
                  <ChevronLeft />
                  Retroceder
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={displayPly >= totalPlies}
                  onClick={() => reviewPly(displayPly + 1)}
                >
                  Avanzar
                  <ChevronRight />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!reviewing}
                  onClick={returnToLivePosition}
                >
                  Posición actual
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!totalPlies || !!result || gameOver || reviewing}
                  onClick={undoTurn}
                >
                  <Undo2 />
                  Deshacer jugada
                </Button>
                {!result && !gameOver && (
                  <Button size="sm" variant="destructive" disabled={reviewing} onClick={resign}>
                    <Flag />
                    Rendirse
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {reviewing
                  ? `Revisión de solo lectura · posición ${displayPly} de ${totalPlies}`
                  : evaluating
                    ? "Evaluando posición con Stockfish…"
                    : `Posición actual · ${displayPly} de ${totalPlies}`}
              </p>
            </div>
            <div className="min-w-0 space-y-4">
              <h2 className="font-display text-3xl">
                {rival.emoji} {rival.name}
              </h2>
              <p className="text-sm text-muted-foreground">
                Nivel {rival.n} · {rival.elo} Elo orientativo · {rival.style}
              </p>
              <div className="flex items-start gap-2">
                <blockquote className="flex-1 border-l-2 border-primary pl-4 text-lg">
                  «{rival.quote}»
                </blockquote>
                <Button
                  size="icon"
                  variant="outline"
                  aria-label="Escuchar frase"
                  onClick={() =>
                    speak(`${rival.name}: ${rival.quote}`, FEMALE_LEGENDS.includes(rival.name))
                  }
                >
                  <Volume2 />
                </Button>
                <Button
                  size="icon"
                  variant="outline"
                  aria-label={
                    voiceEnabled ? "Silenciar comentarios" : "Activar comentarios hablados"
                  }
                  aria-pressed={voiceEnabled}
                  onClick={() => {
                    setVoiceEnabled(!voiceEnabled);
                    stopSpeaking();
                  }}
                >
                  {voiceEnabled ? <VolumeX /> : <Volume2 />}
                </Button>
              </div>
              {medal && (
                <div
                  role="dialog"
                  aria-label="Medalla de logro"
                  className="space-y-3 rounded-lg border-2 border-primary bg-card p-4 text-center shadow-lg"
                >
                  <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border-4 border-primary bg-primary/15 text-5xl">
                    {medal.emoji}
                  </div>
                  <p className="flex items-center justify-center gap-2 font-display text-xl">
                    <Medal className="text-primary" />
                    Medalla: {medal.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Era {medal.era} · {ERAS[medal.era - 1]} · Nivel {medal.n}
                  </p>
                  <p className="text-sm">{BIOS[medal.n - 1]}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() =>
                        speak(legendBio(lang, medal.n), FEMALE_LEGENDS.includes(medal.name))
                      }
                    >
                      <Volume2 />
                      {t("volver_escuchar")}
                    </Button>
                    {medal.n % 10 !== 0 && LEGENDS[medal.n] && (
                      <Button onClick={() => start(LEGENDS[medal.n]!)}>
                        <Swords />
                        {t("siguiente_rival")}
                      </Button>
                    )}
                  </div>
                  {reward && (
                    <div className="space-y-2 text-left">
                      <p className="text-sm font-semibold">Código de mejora para Diagonal</p>
                      <pre className="max-h-48 overflow-auto rounded bg-muted p-2 text-xs">
                        {JSON.stringify(reward, null, 2)}
                      </pre>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            navigator.clipboard
                              .writeText(JSON.stringify(reward, null, 2))
                              .then(() => toast.success("Código copiado"))
                          }
                        >
                          <Copy />
                          Copiar código
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const a = document.createElement("a");
                            a.href = URL.createObjectURL(
                              new Blob([JSON.stringify(reward, null, 2)], {
                                type: "application/json",
                              }),
                            );
                            a.download = `${reward.id}.json`;
                            a.click();
                          }}
                        >
                          <Download />
                          Descargar JSON
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
              <p role="status" className="font-semibold">
                {reviewing
                  ? displayPly === 0
                    ? "Revisión de la posición inicial · solo lectura"
                    : `Revisión de la jugada ${Math.ceil(displayPly / 2)} · solo lectura`
                  : result ||
                    (thinking
                      ? `${rival.name} está pensando…`
                      : game.turn() === "w"
                        ? game.isCheck()
                          ? "Estás en jaque · Tu turno"
                          : "Tu turno · Blancas"
                        : "Turno de las negras")}
              </p>
              {comment && (
                <div className="rounded-lg border border-border bg-card p-3 text-sm">
                  <p aria-live="polite">
                    {rival.name}: {comment}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Diálogo inspirado en el personaje. Valoración orientativa de Stockfish.
                  </p>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Escuchar comentario"
                    onClick={() => speak(comment, FEMALE_LEGENDS.includes(rival.name))}
                  >
                    <Volume2 />
                    Escuchar
                  </Button>
                </div>
              )}
              {engineError && (
                <div role="alert" className="space-y-2 text-destructive">
                  <p>{engineError}</p>
                  <Button variant="outline" onClick={() => setRetry((n) => n + 1)}>
                    <RefreshCw />
                    {t("reintentar")}
                  </Button>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => start(rival)}>
                  <RefreshCw />
                  {t("nueva_partida")}
                </Button>
                <Button variant="outline" disabled={!totalPlies} onClick={download}>
                  <Download />
                  {t("descargar_pgn_duelo")}
                </Button>
                {totalPlies > 0 && (
                  <Button variant="outline" onClick={shareGame}>
                    <Share2 />
                    Compartir partida
                  </Button>
                )}
                <Button variant="outline" onClick={shareApp}>
                  <ExternalLink />
                  Compartir app
                </Button>
              </div>
              <SaveDuelGame pgn={game.pgn()} disabled={!totalPlies} />
              <div
                className="max-h-60 overflow-auto rounded-md border border-border p-2"
                aria-label="Jugadas de la partida"
              >
                <div className="flex flex-wrap gap-1 font-mono text-sm">
                  {moveHistory.map((move, index) => {
                    const ply = index + 1;
                    const number = Math.ceil(ply / 2);
                    const prefix = move.color === "w" ? `${number}.` : `${number}…`;
                    return (
                      <button
                        key={ply}
                        type="button"
                        aria-label={`Ver jugada ${number}, ${move.san}, solo lectura`}
                        aria-pressed={reviewing && displayPly === ply}
                        onClick={() => reviewPly(ply)}
                        className={`rounded px-1.5 py-0.5 hover:bg-accent ${reviewing && displayPly === ply ? "bg-primary/15 font-semibold text-primary" : ""}`}
                      >
                        {prefix} {move.san}
                      </button>
                    );
                  })}
                  {!moveHistory.length && (
                    <span className="text-sm text-muted-foreground">
                      Las jugadas aparecerán aquí.
                    </span>
                  )}
                </div>
              </div>
            </div>
            {result && totalPlies > 0 && (
              <div className="space-y-3 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4">
                  <div>
                    <h3 className="font-display text-xl">¿Quieres revisar la partida?</h3>
                    <p className="text-sm text-muted-foreground">
                      Stockfish analizará las posiciones y señalará las jugadas clave.
                    </p>
                  </div>
                  {reviewRunning ? (
                    <Button variant="outline" onClick={cancelReview}>
                      Cancelar análisis
                    </Button>
                  ) : review ? (
                    <Button variant="outline" onClick={analyzeGame}>
                      <RefreshCw />
                      Reanalizar
                    </Button>
                  ) : (
                    <Button onClick={analyzeGame}>
                      <BarChart3 />
                      Analizar partida
                    </Button>
                  )}
                  {reviewRunning && (
                    <div className="w-full space-y-1" role="status" aria-live="polite">
                      <p className="text-sm">
                        Analizando posición {reviewProgress.completed} de {reviewProgress.total}…
                      </p>
                      <progress
                        className="h-2 w-full accent-primary"
                        max={reviewProgress.total || 1}
                        value={reviewProgress.completed}
                      />
                    </div>
                  )}
                  {reviewError && (
                    <p role="alert" className="w-full text-sm text-destructive">
                      {reviewError}
                    </p>
                  )}
                </div>
                {review && (
                  <LegendReviewPanel
                    review={review}
                    selectedPly={displayPly}
                    rivalName={rival.name}
                    onSelectPly={reviewPly}
                  />
                )}
              </div>
            )}
          </section>
        )}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl">{t("elige_rival")}</h2>
          <span className="text-sm text-muted-foreground">
            {LEGENDS.filter((legend) => isLegendUnlocked(progress, legend.n)).length} / 40
            desbloqueados
          </span>
          <p className="w-full text-sm text-muted-foreground">
            Empieza por el primer rival de cualquier era. Cada victoria abre el siguiente de ese
            bloque.
          </p>
        </div>
        {ERAS.map((era, i) => (
          <section key={era} className="mb-8">
            <h3 className="mb-3 font-display text-xl">
              Era {i + 1} · {era}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {LEGENDS.filter((legend) => legend.era === i + 1).map((legend) => {
                const locked = !isLegendUnlocked(progress, legend.n);
                const record = progress.record[legend.n];
                return (
                  <Button
                    key={legend.n}
                    variant={rival?.n === legend.n ? "default" : "outline"}
                    disabled={locked}
                    onClick={() => start(legend)}
                    className="h-auto min-h-32 w-full flex-col whitespace-normal px-3 py-4 text-center"
                    aria-label={`${legend.n}. ${legend.name}${locked ? " · Bloqueado" : " · Jugar"}`}
                  >
                    <span className="text-3xl" aria-hidden="true">
                      {legend.emoji}
                    </span>
                    <span className="font-semibold">
                      {legend.n}. {legend.name}
                    </span>
                    <span className="text-xs">
                      {legend.elo} Elo ·{" "}
                      {locked ? (
                        <Lock className="inline h-3 w-3" />
                      ) : (
                        <Swords className="inline h-3 w-3" />
                      )}
                    </span>
                    {record && (
                      <span className="text-xs">
                        {record.w} V · {record.d} T · {record.l} D
                      </span>
                    )}
                  </Button>
                );
              })}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
