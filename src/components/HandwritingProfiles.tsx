import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus, Camera, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export type HandwritingProfile = { id: string; name: string; image: string; transcription: string };

export const HANDWRITING_PROFILES_KEY = "pgn-scribe-handwriting-profiles";
const KEY = HANDWRITING_PROFILES_KEY;

const STANDARD = "a b c d e f g h\n1 2 3 4 5 6 7 8\nTorre Caballo Alfil Dama Rey";
const STANDARD_TRANSCRIPTION = `MUESTRA ESTÁNDAR. La imagen contiene, en este orden:\nLínea 1 (columnas): a b c d e f g h\nLínea 2 (filas): 1 2 3 4 5 6 7 8\nLas palabras visibles nombran las piezas; identifica cada palabra por su escritura sin asumir el orden. En notación española: Torre T=R, Caballo C=N, Alfil A=B, Dama D=Q y Rey R=K`;

export function loadProfiles(): HandwritingProfile[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}

async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c.toDataURL("image/jpeg", 0.8);
}

type Props = {
  scoresheet: boolean;
  onScoresheet: (v: boolean) => void;
  selectedId: string;
  onSelect: (id: string) => void;
  onProfiles: (p: HandwritingProfile[]) => void;
  profiles: HandwritingProfile[];
  onDelete: (id: string) => Promise<void>;
};

export function HandwritingProfiles({ scoresheet, onScoresheet, selectedId, onSelect, onProfiles, profiles, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [text, setText] = useState("");
  const [mode, setMode] = useState<"std" | "sheet">("std");

  useEffect(() => { const p = loadProfiles(); onProfiles(p); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function persist(p: HandwritingProfile[]) {
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { toast.error("No hay espacio para guardar más muestras."); return false; }
    onProfiles(p); return true;
  }

  function save() {
    const tr = mode === "std" ? STANDARD_TRANSCRIPTION : text.trim();
    if (!name.trim() || !image || !tr) { toast.error(mode === "std" ? "Pon nombre y foto de la muestra." : "Pon nombre, foto de muestra y su transcripción."); return; }
    const p: HandwritingProfile = { id: crypto.randomUUID(), name: name.trim(), image, transcription: tr };
    if (persist([...profiles, p])) { onSelect(p.id); setName(""); setImage(""); setText(""); setOpen(false); toast.success("Perfil guardado"); }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={scoresheet} onChange={(e) => onScoresheet(e.target.checked)} className="h-4 w-4 accent-primary" />
        Planilla escrita a mano
      </label>
      <p className="text-xs text-muted-foreground">
        Actívala <span className="font-medium">antes de subir</span> fotos de planillas manuscritas (cuadrícula con números de fila y columnas BLANQUES/NEGRES): la lectura se ancla a cada fila numerada y no se inventa ninguna jugada. Sin activarla, la app transcribe diagramas, documentos (PDF, Word, TXT) y PGN.
      </p>
      {scoresheet && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <select value={selectedId} onChange={(e) => onSelect(e.target.value)} className="flex-1 rounded-md border border-input bg-background px-2 py-1.5 text-sm">
              <option value="">Sin muestra de letra</option>
              {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <Button size="sm" variant="outline" onClick={() => setOpen((o) => !o)} className="gap-1"><Plus className="h-4 w-4" />Nuevo perfil</Button>
            {selectedId && (
              <Button size="icon" variant="ghost" title="Borrar perfil" onClick={async () => {
                if (!confirm("¿Borrar este perfil y sus ejemplos guardados en este dispositivo?")) return;
                try { await onDelete(selectedId); } catch { toast.error("No se pudieron borrar los ejemplos. El perfil se conserva."); return; }
                if (persist(profiles.filter((p) => p.id !== selectedId))) onSelect("");
              }}><Trash2 className="h-4 w-4" /></Button>
            )}
          </div>
          {open && (
            <div className="space-y-2 rounded-md border border-border p-3">
              <div className="flex gap-3 text-sm">
                <label className="flex items-center gap-1"><input type="radio" checked={mode === "std"} onChange={() => setMode("std")} className="accent-primary" />Muestra recomendada</label>
                <label className="flex items-center gap-1"><input type="radio" checked={mode === "sheet"} onChange={() => setMode("sheet")} className="accent-primary" />Foto de planilla</label>
              </div>
              {mode === "std" ? (
                <div className="rounded-md bg-muted p-2 text-xs">
                  <p className="mb-1 text-muted-foreground">Recomendado: escribe a mano en un papel, en este orden, y hazle una foto. No hace falta transcribir nada.</p>
                  <pre className="font-mono text-foreground">{STANDARD}</pre>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Sube una foto de una planilla y escribe exactamente qué pone.</p>
              )}
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre (ej. Mi letra)" className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-input bg-background px-2 py-2 text-sm hover:bg-accent">
                  <Camera className="h-4 w-4 shrink-0" />Hacer foto
                  <input type="file" accept="image/*" capture="environment" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImage(await shrink(f)); e.target.value = ""; }} />
                </label>
                <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-input bg-background px-2 py-2 text-sm hover:bg-accent">
                  <ImageIcon className="h-4 w-4 shrink-0" />Galería
                  <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImage(await shrink(f)); e.target.value = ""; }} />
                </label>
              </div>
              {image && <img src={image} alt="Muestra de letra" className="max-h-40 rounded border border-border object-contain" />}
              {mode === "sheet" && <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="Transcripción correcta, ej.: 1. e4 c5 2. Cf3 d6 …" className="w-full rounded-md border border-input bg-background px-2 py-1.5 font-mono text-sm" />}
              <Button size="sm" onClick={save}>Guardar perfil</Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
