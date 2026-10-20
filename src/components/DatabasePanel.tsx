import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Database, Download, FolderOpen, Plus, Save, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { countGames, loadDatabases, saveDatabases, type PgnDatabase } from "@/lib/pgn-databases";

export function DatabasePanel({ pgn, onOpen }: { pgn: string; onOpen: (pgn: string, name: string) => void }) {
  const [dbs, setDbs] = useState<PgnDatabase[]>([]);
  const [sel, setSel] = useState("");
  const [q, setQ] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { const d = loadDatabases(); setDbs(d); setSel(d[0]?.id ?? ""); }, []);
  const db = dbs.find((d) => d.id === sel);

  function persist(d: PgnDatabase[]) {
    try { saveDatabases(d); setDbs(d); return true; } catch (e) { toast.error(e instanceof Error ? e.message : "Error"); return false; }
  }
  function create() {
    const name = prompt("Nombre de la nueva base de partidas:")?.trim();
    if (!name) return;
    const n = { id: crypto.randomUUID(), name, pgn: "", updated: Date.now() };
    if (persist([...dbs, n])) setSel(n.id);
  }
  async function upload(f: File) {
    const text = (await f.text()).trim();
    const n = countGames(text);
    if (!n) { toast.error("El archivo no contiene partidas PGN"); return; }
    const base = { id: crypto.randomUUID(), name: f.name.replace(/\.[^.]+$/, ""), pgn: text, updated: Date.now() };
    if (persist([...dbs, base])) { setSel(base.id); toast.success(`Base «${base.name}» importada: ${n} partidas`); }
  }
  function addCurrent() {
    if (!db || !pgn.trim()) return;
    if (persist(dbs.map((d) => d.id === db.id ? { ...d, pgn: (d.pgn.trim() ? d.pgn.trim() + "\n\n" : "") + pgn.trim(), updated: Date.now() } : d)))
      toast.success(`Guardado en «${db.name}»`);
  }
  function exportDb() {
    if (!db) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([db.pgn + "\n"], { type: "application/x-chess-pgn" }));
    a.download = db.name + ".pgn"; a.click();
  }
  const games = db ? db.pgn.split(/\n\s*\n(?=\s*\[Event )/).filter((g) => g.trim()) : [];
  const shown = games.filter((g) => !q || g.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Database className="h-4 w-4 text-primary" />
        <span className="font-display text-lg">Mis bases PGN</span>
        <Button size="sm" variant="outline" className="ml-auto gap-1" onClick={create}><Plus className="h-3 w-3" />Nueva base</Button>
        <Button size="sm" variant="outline" className="gap-1" onClick={() => fileRef.current?.click()}><Upload className="h-3 w-3" />Subir base</Button>
        <input ref={fileRef} type="file" hidden accept=".pgn,.txt" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
      </div>
      {dbs.length === 0 ? <p className="text-sm text-muted-foreground">Crea una base para ir guardando tus partidas.</p> : (
        <>
          <select value={sel} onChange={(e) => setSel(e.target.value)} className="w-full rounded border border-input bg-background px-2 py-1 text-sm">
            {dbs.map((d) => <option key={d.id} value={d.id}>{d.name} ({countGames(d.pgn)} partidas)</option>)}
          </select>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" className="gap-1" disabled={!pgn.trim()} onClick={addCurrent}><Save className="h-3 w-3" />Guardar PGN actual</Button>
            <Button size="sm" variant="outline" className="gap-1" disabled={!db?.pgn} onClick={() => db && onOpen(db.pgn, db.name)}><FolderOpen className="h-3 w-3" />Abrir todo</Button>
            <Button size="sm" variant="outline" className="gap-1" disabled={!db?.pgn} onClick={exportDb}><Download className="h-3 w-3" />Exportar</Button>
            <Button size="sm" variant="outline" className="gap-1" onClick={() => { if (db && confirm(`¿Borrar la base «${db.name}»?`)) { const r = dbs.filter((d) => d.id !== db.id); persist(r); setSel(r[0]?.id ?? ""); } }}><Trash2 className="h-3 w-3" />Borrar</Button>
          </div>
          {games.length > 0 && (
            <>
              <input placeholder="Buscar jugador, evento, fecha…" value={q} onChange={(e) => setQ(e.target.value)} className="w-full rounded border border-input bg-background px-2 py-1 text-sm" />
              <ul className="max-h-48 space-y-1 overflow-auto text-sm">
                {shown.map((g, i) => {
                  const h = (t: string) => g.match(new RegExp(`\\[${t} "([^"]*)"\\]`))?.[1] ?? "?";
                  return (
                    <li key={i}>
                      <button className="w-full rounded px-2 py-1 text-left hover:bg-accent" onClick={() => onOpen(g.trim(), db!.name)}>
                        {h("White")} – {h("Black")} <span className="text-muted-foreground">· {h("Event")} · {h("Date")} · {h("Result")}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}
