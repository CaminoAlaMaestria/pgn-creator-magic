import { useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { appendGameToDatabase, loadDatabases, saveDatabases, type PgnDatabase } from "@/lib/pgn-databases";

export function SaveDuelGame({ pgn, disabled }: { pgn: string; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [dbs, setDbs] = useState<PgnDatabase[]>([]);
  const [selected, setSelected] = useState("");
  const [name, setName] = useState("Duelos de leyendas");
  function show() {
    const current = loadDatabases(); setDbs(current); setSelected(current[0]?.id ?? "new"); setOpen(true);
  }
  function save() {
    try {
      let current = loadDatabases();
      let id = selected;
      if (id === "new") {
        if (!name.trim()) { toast.error("Escribe el nombre de la base."); return; }
        id = crypto.randomUUID(); current = [...current, { id, name: name.trim(), pgn: "", updated: Date.now() }];
      }
      saveDatabases(appendGameToDatabase(current, id, pgn));
      toast.success(`Partida guardada en «${current.find((db) => db.id === id)?.name}»`); setOpen(false);
    } catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo guardar la partida."); }
  }
  return <>
    <Button variant="outline" disabled={disabled} onClick={show}><Save />Guardar en Mis bases PGN</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader><DialogTitle>Guardar partida</DialogTitle><DialogDescription>Guarda la partida actual, incluso si aún no ha terminado. Las bases se guardan en este dispositivo.</DialogDescription></DialogHeader>
        <label className="space-y-1 text-sm">Base de destino
          <select aria-label="Base de destino" className="w-full rounded border border-input bg-background p-2" value={selected} onChange={(e) => setSelected(e.target.value)}>
            {dbs.map((db) => <option key={db.id} value={db.id}>{db.name}</option>)}
            <option value="new">Crear nueva base</option>
          </select>
        </label>
        {selected === "new" && <label className="space-y-1 text-sm">Nombre de la base<input aria-label="Nombre de la base" className="w-full rounded border border-input bg-background p-2" value={name} onChange={(e) => setName(e.target.value)} /></label>}
        <Button onClick={save}><Save />Guardar partida</Button>
      </DialogContent>
    </Dialog>
  </>;
}