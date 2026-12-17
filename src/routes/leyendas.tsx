import { createFileRoute, Link } from "@tanstack/react-router";
import { LanguagePicker, useLang } from "@/components/LanguagePicker";
import { legendText, legendQuote, legendBio } from "@/lib/legend-i18n";
import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import {
  ArrowLeft,
  Copy,
  Download,
  Lock,
  RefreshCw,
  Swords,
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
  const recorded = useRef(false);
  const duelSection = useRef<HTMLElement>(null);
  const [scrollRequest, setScrollRequest] = useState(0);
  const fen = game.fen();

  useEffect(() => {
    setProgress(loadProgress());
    setBoardStyle(loadBoardStyle());
    return stopSpeaking;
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
  function updateStyle(s: BoardStyle) {
    setBoardStyle(s);
    saveBoardStyle(s);
  }

  function start(next: Legend) {
    if (!isLegendUnlocked(progress, next.n)) return;
    if (
      rival &&
      !game.isGameOver() &&
      game.history().length &&
      !window.confirm("¿Abandonar la partida actual?")
    )
      return;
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

  useEffect(() => {
    if (!rival || game.isGameOver()) return;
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
  }, [game, rival, voiceEnabled]);

  function play(square: string) {
    if (!rival || thinking || game.turn() !== "w" || game.isGameOver()) return;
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
    if (!rival || game.turn() !== "b" || game.isGameOver()) {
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
  }, [fen, rival, retry]); // eslint-disable-line react-hooks/exhaustive-deps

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
              <ChessBoard
                fen={fen}
                style={boardStyle}
                onSquare={play}
                arrow={selected ? selected + selected : undefined}
              />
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
                {result ||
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
                <Button variant="outline" disabled={!game.history().length} onClick={download}>
                  <Download />
                  {t("descargar_pgn_duelo")}
                </Button>
              </div>
              <SaveDuelGame pgn={game.pgn()} disabled={!game.history().length} />
              <p
                className="max-h-60 overflow-auto break-words font-mono text-sm"
                aria-label="Jugadas de la partida"
              >
                {game
                  .history()
                  .map((san, i) => `${i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ""}${san}`)
                  .join(" ")}
              </p>
            </div>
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
