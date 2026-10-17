import { useEffect, useMemo, useState } from "react";
import { Chess } from "chess.js";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { analyzeOnce } from "@/lib/engine-once";
import { parseGames, pawnStructure, performance, ratingChange, scoutPlayer, toSeconds, buildTree, treeMoves } from "@/lib/chess-tools";
import { parseMoveTree } from "@/lib/pgn-tree";

type Props = { fen: string; gamePgn: string; allPgn: string; onFen: (fen: string) => void; onBlind: (b: boolean) => void };
type Puzzle = { fen: string; best: string; played: string; drop: number };
const PKEY = "pgn-scribe-puzzles";

const TABS = ["Mis errores", "Rival", "Chuleta", "Reloj", "Estructura", "Presión", "A ciegas", "Elo FIDE"] as const;

function uciToSan(fen: string, uci: string) {
  try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? "q" }).san; } catch { return uci; }
}

export function TournamentTools(p: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Mis errores");
  useEffect(() => { p.onBlind(tab === "A ciegas"); }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2"><Trophy className="h-4 w-4 text-primary" /><span className="font-display text-lg">Preparación de torneo</span></div>
      <div className="flex flex-wrap gap-1">
        {TABS.map((t) => <button key={t} onClick={() => setTab(t)} className={`rounded-full border px-2.5 py-0.5 text-xs ${tab === t ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent"}`}>{t}</button>)}
      </div>
      {tab === "Mis errores" && <Mistakes {...p} />}
      {tab === "Rival" && <Rival {...p} />}
      {tab === "Chuleta" && <Cheat {...p} />}
      {tab === "Reloj" && <Clock {...p} />}
      {tab === "Estructura" && <Structure {...p} />}
      {tab === "Presión" && <Pressure {...p} />}
      {tab === "A ciegas" && <Blind {...p} />}
      {tab === "Elo FIDE" && <Elo />}
    </div>
  );
}

function Mistakes({ gamePgn, onFen }: Props) {
  const [puzzles, setPuzzles] = useState<Puzzle[]>([]);
  const [busy, setBusy] = useState("");
  const [i, setI] = useState(-1);
  const [guess, setGuess] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => { try { setPuzzles(JSON.parse(localStorage.getItem(PKEY) ?? "[]")); } catch { /* empty */ } }, []);
  const save = (x: Puzzle[]) => { setPuzzles(x); localStorage.setItem(PKEY, JSON.stringify(x)); };

  async function scan() {
    const g = parseGames(gamePgn)[0];
    if (!g) return;
    const found: Puzzle[] = [];
    let prev = await analyzeOnce(g.fens[0]!, 11);
    for (let k = 0; k < g.sans.length; k++) {
      setBusy(`Analizando jugada ${k + 1}/${g.sans.length}…`);
      const cur = await analyzeOnce(g.fens[k + 1]!, 11);
      if (prev && cur && prev.pv[0]) {
        const white = k % 2 === 0;
        const drop = white ? prev.cp - cur.cp : cur.cp - prev.cp;
        if (drop >= 150 && Math.abs(prev.cp) < 3000) found.push({ fen: g.fens[k]!, best: uciToSan(g.fens[k]!, prev.pv[0]), played: g.sans[k]!, drop });
      }
      prev = cur;
    }
    setBusy("");
    save([...puzzles, ...found.filter((f) => !puzzles.some((q) => q.fen === f.fen))]);
    setMsg(`${found.length} error(es) convertidos en ejercicios.`);
  }
  function open(k: number) { setI(k); setGuess(""); setMsg("Encuentra la mejor jugada."); onFen(puzzles[k]!.fen); }
  function check() {
    const q = puzzles[i]!;
    let san = guess.trim();
    try { san = new Chess(q.fen).move(san).san; } catch { setMsg("Jugada ilegal."); return; }
    setMsg(san === q.best ? "¡Correcto!" : `No. La mejor era ${q.best} (en la partida jugaste ${q.played}).`);
  }
  return (
    <div className="space-y-2 text-sm">
      <p className="text-muted-foreground">Analiza la partida actual con el motor y convierte tus errores graves en ejercicios para entrenar.</p>
      <div className="flex gap-2"><Button size="sm" disabled={!!busy || !gamePgn.trim()} onClick={scan}>{busy || "Buscar errores en esta partida"}</Button>
        {puzzles.length > 0 && <Button size="sm" variant="outline" onClick={() => { save([]); setI(-1); }}>Vaciar</Button>}</div>
      {msg && <p>{msg}</p>}
      {i >= 0 && puzzles[i] && (
        <div className="flex gap-2"><input value={guess} onChange={(e) => setGuess(e.target.value)} onKeyDown={(e) => e.key === "Enter" && check()} placeholder="Tu jugada" className="w-24 rounded border border-input bg-background px-2 py-1 font-mono" /><Button size="sm" onClick={check}>Comprobar</Button>
          {i + 1 < puzzles.length && <Button size="sm" variant="outline" onClick={() => open(i + 1)}>Siguiente</Button>}</div>
      )}
      <div className="flex flex-wrap gap-1">{puzzles.map((q, k) => <button key={k} onClick={() => open(k)} className={`rounded border px-2 text-xs ${k === i ? "border-primary" : "border-border"}`}>#{k + 1} (−{(q.drop / 100).toFixed(1)})</button>)}</div>
    </div>
  );
}

function Rival({ allPgn }: Props) {
  const [name, setName] = useState("");
  const games = useMemo(() => parseGames(allPgn), [allPgn]);
  const r = useMemo(() => (name.trim().length > 1 ? scoutPlayer(games, name) : null), [games, name]);
  return (
    <div className="space-y-2 text-sm">
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre del rival (busca en tus bases)" className="w-full rounded border border-input bg-background px-2 py-1" />
      {r && (r.played === 0 ? <p className="text-muted-foreground">No hay partidas de ese jugador en tus bases.</p> : (
        <>
          <p><strong>{r.played}</strong> partidas · puntuación {Math.round(r.score * 100)}% · estilo: <strong>{r.style}</strong></p>
          <ul className="list-disc pl-5">{r.tips.map((t) => <li key={t}>{t}</li>)}</ul>
          {(["white", "black"] as const).map((c) => r[c].length > 0 && (
            <div key={c}><p className="font-medium">Con {c === "white" ? "blancas" : "negras"}:</p>
              {r[c].slice(0, 4).map((l) => <p key={l.line} className="font-mono text-xs">{l.line} — {l.games} p., {Math.round((l.score / l.games) * 100)}%</p>)}</div>
          ))}
        </>
      ))}
    </div>
  );
}

function Cheat({ allPgn, onFen }: Props) {
  const lines = useMemo(() => {
    const tree = buildTree(parseGames(allPgn), 16);
    const out: { moves: string; fen: string; n: number }[] = [];
    const walk = (fen: string, seq: string[], depth: number) => {
      const ms = treeMoves(tree, fen).slice(0, depth < 2 ? 3 : 1);
      if (!ms.length || depth >= 10) { if (seq.length) out.push({ moves: seq.join(" "), fen, n: 0 }); return; }
      for (const m of ms) {
        const c = new Chess(fen); const num = c.turn() === "w" ? `${c.moveNumber()}.` : ""; c.move(m.san);
        walk(c.fen(), [...seq, num + m.san], depth + 1);
      }
    };
    walk(new Chess().fen(), [], 0);
    return out.slice(0, 9);
  }, [allPgn]);
  return (
    <div className="space-y-2 text-sm">
      <p className="text-muted-foreground">Resumen de tus líneas principales para repasar 15 minutos antes de la ronda.</p>
      {lines.length === 0 ? <p>Guarda partidas en tus bases para generar la chuleta.</p> : lines.map((l, k) => (
        <button key={k} onClick={() => onFen(l.fen)} className="block w-full rounded border border-border p-2 text-left font-mono text-xs hover:bg-accent">{l.moves}</button>
      ))}
      {lines.length > 0 && <Button size="sm" variant="outline" onClick={() => window.print()}>Imprimir</Button>}
    </div>
  );
}

function Clock({ gamePgn }: Props) {
  const data = useMemo(() => {
    try {
      const g = parseGames(gamePgn)[0];
      const nodes = parseMoveTree(gamePgn, g?.fens[0]);
      return nodes.map((n) => ({ label: `${n.moveNumber}${n.white ? "." : "..."}${n.san}`, white: n.white, spent: n.time ? toSeconds(n.time) : null, clock: n.clock ? toSeconds(n.clock) : null }));
    } catch { return []; }
  }, [gamePgn]);
  // derive spent time from clocks when only [%clk] exists
  const spent = data.map((d, k) => d.spent ?? (d.clock != null && data[k - 2]?.clock != null ? Math.max(0, data[k - 2]!.clock! - d.clock) : null));
  const max = Math.max(1, ...spent.map((s) => s ?? 0));
  const has = spent.some((s) => s != null);
  const zeit = data.find((d) => d.clock != null && d.clock < 300);
  const long = spent.map((s, k) => ({ s: s ?? 0, k })).sort((a, b) => b.s - a.s).slice(0, 3).filter((x) => x.s > 0);
  if (!has) return <p className="text-sm text-muted-foreground">La partida no tiene tiempos ([%clk] o [%emt]). Al transcribir planillas con tiempos aparecerán aquí.</p>;
  return (
    <div className="space-y-2 text-sm">
      <div className="flex h-32 items-end gap-px rounded border border-border p-1">
        {spent.map((s, k) => <div key={k} title={`${data[k]!.label}: ${s ?? "?"}s`} className={data[k]!.white ? "flex-1 bg-primary" : "flex-1 bg-muted-foreground"} style={{ height: `${((s ?? 0) / max) * 100}%` }} />)}
      </div>
      <p>Pensadas más largas: {long.map((x) => `${data[x.k]!.label} (${Math.round(x.s / 60)} min)`).join(", ")}</p>
      {zeit ? <p className="text-destructive">Apuro de tiempo desde {zeit.label}: menos de 5 minutos en el reloj.</p> : <p>Sin apuro de tiempo detectado.</p>}
    </div>
  );
}

function Structure({ fen }: Props) {
  const s = useMemo(() => pawnStructure(fen), [fen]);
  const f = (x: string[]) => (x.length ? x.join(", ") : "—");
  return (
    <div className="space-y-2 text-sm">
      {s.names.length ? s.names.map((n) => <div key={n.name}><p className="font-medium">{n.name}</p><p className="text-muted-foreground">{n.plan}</p></div>) : <p className="text-muted-foreground">Sin estructura típica reconocida en esta posición.</p>}
      <table className="w-full text-xs"><thead><tr className="text-muted-foreground"><th /><th>Aislados</th><th>Doblados</th><th>Pasados</th></tr></thead>
        <tbody>{(["white", "black"] as const).map((c) => <tr key={c}><td className="font-medium">{c === "white" ? "Blancas" : "Negras"}</td><td className="text-center">{f(s[c].isolated)}</td><td className="text-center">{f(s[c].doubled)}</td><td className="text-center">{f(s[c].passed)}</td></tr>)}</tbody></table>
    </div>
  );
}

function Pressure({ fen }: Props) {
  const [secs, setSecs] = useState(60);
  const [left, setLeft] = useState<number | null>(null);
  const [guess, setGuess] = useState("");
  const [msg, setMsg] = useState("");
  const [start] = useState(() => ({ fen: "" }));
  useEffect(() => {
    if (left == null || left <= 0) { if (left === 0) setMsg("¡Bandera! Se acabó el tiempo."); return; }
    const t = setTimeout(() => setLeft((l) => (l == null ? l : l - 1)), 1000);
    return () => clearTimeout(t);
  }, [left]);
  async function submit() {
    let san: string;
    try { san = new Chess(start.fen).move(guess.trim()).san; } catch { setMsg("Jugada ilegal."); return; }
    const used = secs - (left ?? 0); setLeft(null); setMsg("Comprobando con el motor…");
    const r = await analyzeOnce(start.fen, 14);
    const best = r?.pv[0] ? uciToSan(start.fen, r.pv[0]) : "?";
    setMsg(san === best ? `¡Perfecto en ${used}s! ${san} es la mejor.` : `Jugaste ${san} en ${used}s. El motor prefiere ${best} (${r?.score}).`);
  }
  return (
    <div className="space-y-2 text-sm">
      <p className="text-muted-foreground">Encuentra la mejor jugada de la posición del tablero antes de que caiga la bandera.</p>
      <div className="flex flex-wrap items-center gap-2">
        <select value={secs} onChange={(e) => setSecs(+e.target.value)} className="rounded border border-input bg-background px-2 py-1">{[15, 30, 60, 120, 300].map((s) => <option key={s} value={s}>{s}s</option>)}</select>
        <Button size="sm" onClick={() => { start.fen = fen; setLeft(secs); setMsg(""); setGuess(""); }}>Empezar</Button>
        {left != null && left > 0 && <><span className={`font-mono text-2xl ${left <= 10 ? "text-destructive" : ""}`}>{left}s</span>
          <input autoFocus value={guess} onChange={(e) => setGuess(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} className="w-24 rounded border border-input bg-background px-2 py-1 font-mono" placeholder="Jugada" /><Button size="sm" onClick={submit}>Jugar</Button></>}
      </div>
      {msg && <p>{msg}</p>}
    </div>
  );
}

function Blind({ fen, onFen }: Props) {
  const [line, setLine] = useState("");
  const [msg, setMsg] = useState("");
  const [base] = useState(() => ({ fen }));
  function check() {
    const c = new Chess(base.fen);
    const moves = line.replace(/\d+\.(\.\.)?/g, " ").split(/\s+/).filter(Boolean);
    for (const [k, m] of moves.entries()) {
      try { c.move(m); } catch { setMsg(`La jugada ${k + 1} («${m}») es ilegal: tu visualización falló ahí.`); return; }
    }
    setMsg(`¡Visualización correcta! ${moves.length} jugadas legales.${c.isCheckmate() ? " Y termina en mate." : ""}`);
    onFen(c.fen());
  }
  return (
    <div className="space-y-2 text-sm">
      <p className="text-muted-foreground">Las piezas están ocultas. Calcula de memoria una variante desde la posición y escríbela.</p>
      <input value={line} onChange={(e) => setLine(e.target.value)} onKeyDown={(e) => e.key === "Enter" && check()} placeholder="p. ej. Nf3 Nc6 Bb5" className="w-full rounded border border-input bg-background px-2 py-1 font-mono" />
      <Button size="sm" onClick={check}>Comprobar cálculo</Button>
      {msg && <p>{msg}</p>}
    </div>
  );
}

function Elo() {
  const [own, setOwn] = useState(1800);
  const [k, setK] = useState(20);
  const [rows, setRows] = useState<{ opp: number; score: number }[]>([{ opp: 1850, score: 1 }]);
  const change = ratingChange(own, k, rows);
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <label>Mi Elo <input type="number" value={own} onChange={(e) => setOwn(+e.target.value)} className="w-20 rounded border border-input bg-background px-1" /></label>
        <label>K <select value={k} onChange={(e) => setK(+e.target.value)} className="rounded border border-input bg-background px-1">{[10, 20, 40].map((x) => <option key={x}>{x}</option>)}</select></label>
      </div>
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          <span>R{i + 1}</span>
          <input type="number" value={r.opp} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, opp: +e.target.value } : x)))} className="w-20 rounded border border-input bg-background px-1" />
          <select value={r.score} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, score: +e.target.value } : x)))} className="rounded border border-input bg-background px-1"><option value={1}>Gana</option><option value={0.5}>Tablas</option><option value={0}>Pierde</option></select>
          <button className="text-muted-foreground" onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      <Button size="sm" variant="outline" onClick={() => setRows([...rows, { opp: own, score: 0.5 }])}>Añadir ronda</Button>
      <p>Variación: <strong className={change >= 0 ? "text-primary" : "text-destructive"}>{change >= 0 ? "+" : ""}{change.toFixed(1)}</strong> · Nuevo Elo ≈ {Math.round(own + change)} · Performance: <strong>{performance(rows)}</strong> · Puntos: {rows.reduce((s, r) => s + r.score, 0)}/{rows.length}</p>
    </div>
  );
}
