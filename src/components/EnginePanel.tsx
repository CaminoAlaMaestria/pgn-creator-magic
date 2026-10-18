import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { Copy, Cpu, ListPlus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { analysisText, type AnalysisLine } from "@/lib/engine-pgn";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { createEngine, loadProfiles, parseInfo, saveProfiles, type EngineLine, type EngineProfile } from "@/lib/engine";

function pvToSan(fen: string, pv: string[]) {
  const c = new Chess(fen);
  const out: string[] = [];
  for (const m of pv.slice(0, 10)) {
    const p = m[4];
    try { out.push(c.move(p ? { from: m.slice(0, 2), to: m.slice(2, 4), promotion: p } : { from: m.slice(0, 2), to: m.slice(2, 4) }).san); } catch { break; }
  }
  return out;
}

export function EnginePanel({ fen, onBest, onInsert }: { fen: string; onBest: (uci: string | undefined) => void; onInsert?: (lines: AnalysisLine[]) => void }) {
  const [on, setOn] = useState(false);
  const [profiles, setProfiles] = useState<EngineProfile[]>([]);
  const [pid, setPid] = useState("sf-default");
  const [version, setVersion] = useState("");
  const [lines, setLines] = useState<EngineLine[]>([]);
  const [status, setStatus] = useState("");
  const [picked, setPicked] = useState<number[]>([1]);
  const eng = useRef<Worker | null>(null);
  const fenRef = useRef(fen);
  const profile = profiles.find((p) => p.id === pid) ?? profiles[0];
  function chosen(): AnalysisLine[] {
    const sel = lines.filter((l) => picked.includes(l.multipv));
    return (sel.length ? sel : lines.slice(0, 1)).map((l) => ({ score: l.score, sans: pvToSan(fen, l.pv) }));
  }

  useEffect(() => { setProfiles(loadProfiles()); }, []);

  useEffect(() => {
    if (!on || !profile) return;
    let dead = false;
    setStatus("Cargando la última versión de Stockfish…");
    createEngine(profile.variant, (l) => {
      const info = parseInfo(l, fenRef.current);
      if (info) setLines((prev) => { const n = [...prev]; n[info.multipv - 1] = info; return n.filter(Boolean); });
    }).then(({ worker, version }) => {
      if (dead) { worker.terminate(); return; }
      eng.current = worker; setVersion(version); setStatus("");
      worker.postMessage(`setoption name MultiPV value ${profile.multipv}`);
      go(worker);
    }).catch(() => setStatus("No se pudo cargar el motor (¿sin conexión?)."));
    return () => { dead = true; eng.current?.terminate(); eng.current = null; setLines([]); onBest(undefined); };
  }, [on, profile?.id, profile?.variant, profile?.multipv]); // eslint-disable-line react-hooks/exhaustive-deps

  function go(w: Worker) {
    setLines([]);
    w.postMessage("stop");
    w.postMessage(`position fen ${fenRef.current}`);
    w.postMessage(`go depth ${profile?.depth ?? 18}`);
  }
  useEffect(() => { fenRef.current = fen; if (eng.current) go(eng.current); }, [fen, profile?.depth]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onBest(lines[0]?.pv[0]); }, [lines[0]?.pv[0]]); // eslint-disable-line react-hooks/exhaustive-deps

  function update(p: EngineProfile[]) { setProfiles(p); saveProfiles(p); }
  const top = lines[0];
  const pct = top ? 50 + Math.max(-50, Math.min(50, top.cp / 20)) : 50;

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Cpu className="h-4 w-4 text-primary" />
        <span className="font-display text-lg">Análisis</span>
        <Switch checked={on} onCheckedChange={setOn} aria-label="Activar motor" />
        <select value={pid} onChange={(e) => setPid(e.target.value)} className="ml-auto rounded border border-input bg-background px-2 py-1 text-sm">
          {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      {version && on && <p className="text-xs text-muted-foreground">Stockfish {version} · se actualiza solo a la última versión publicada</p>}
      {status && <p className="text-xs text-muted-foreground">{status}</p>}
      {on && (
        <>
          <div className="h-3 w-full overflow-hidden rounded bg-foreground"><div className="h-full bg-background transition-all" style={{ width: `${pct}%` }} /></div>
          {lines.map((l) => (
            <label key={l.multipv} className="flex items-start gap-2 font-mono text-sm">
              <input type="checkbox" className="mt-1" checked={picked.includes(l.multipv)} onChange={(e) => setPicked((p) => e.target.checked ? [...p, l.multipv] : p.filter((x) => x !== l.multipv))} aria-label={`Elegir línea ${l.multipv}`} />
              <span>
                <strong className="mr-2">{l.score}</strong>
                <span className="text-muted-foreground">prof. {l.depth} · </span>{pvToSan(fen, l.pv).join(" ")}
                {l.multipv === 1 && <span className="ml-1 rounded bg-primary/15 px-1 text-[10px]">mejor</span>}
              </span>
            </label>
          ))}
          {lines.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" className="gap-1" onClick={() => { navigator.clipboard.writeText(analysisText(fen, chosen())); toast.success("Análisis copiado"); }}><Copy className="h-3 w-3" />Copiar análisis</Button>
              {onInsert && <Button size="sm" className="gap-1" onClick={() => onInsert(chosen())}><ListPlus className="h-3 w-3" />Insertar en PGN</Button>}
              <span className="self-center text-xs text-muted-foreground">Marca las líneas que quieras (la mejor va siempre marcada al empezar). Sube «Líneas» en la base de motores para ver más.</span>
            </div>
          )}
        </>
      )}
      {profile && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">Base de motores</summary>
          <div className="mt-2 space-y-2">
            <input value={profile.name} onChange={(e) => update(profiles.map((p) => p.id === profile.id ? { ...p, name: e.target.value } : p))} className="w-full rounded border border-input bg-background px-2 py-1" />
            <label className="flex items-center gap-2">Profundidad
              <input type="number" min={5} max={40} value={profile.depth} onChange={(e) => update(profiles.map((p) => p.id === profile.id ? { ...p, depth: +e.target.value } : p))} className="w-16 rounded border border-input bg-background px-1" />
            </label>
            <label className="flex items-center gap-2">Líneas
              <select value={profile.multipv} onChange={(e) => update(profiles.map((p) => p.id === profile.id ? { ...p, multipv: +e.target.value } : p))} className="rounded border border-input bg-background px-1">
                {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2">Versión
              <select value={profile.variant} onChange={(e) => update(profiles.map((p) => p.id === profile.id ? { ...p, variant: e.target.value as EngineProfile["variant"] } : p))} className="rounded border border-input bg-background px-1">
                <option value="lite-single">WASM ligera (recomendada)</option>
                <option value="asm">Compatible (equipos antiguos)</option>
              </select>
            </label>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="gap-1" onClick={() => { const n = { ...profile, id: crypto.randomUUID(), name: "Nuevo motor" }; update([...profiles, n]); setPid(n.id); }}><Plus className="h-3 w-3" />Nuevo</Button>
              <Button size="sm" variant="outline" className="gap-1" disabled={profiles.length < 2} onClick={() => { const rest = profiles.filter((p) => p.id !== profile.id); update(rest); setPid(rest[0]!.id); }}><Trash2 className="h-3 w-3" />Borrar</Button>
            </div>
          </div>
        </details>
      )}
    </div>
  );
}
