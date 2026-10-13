import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export type HandwritingProfile = { id: string; name: string; image: string; transcription: string };

const KEY = "pgn-scribe-handwriting-profiles";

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
};

export function HandwritingProfiles({ scoresheet, onScoresheet, selectedId, onSelect, onProfiles }: Props) {
  const [profiles, setProfiles] = useState<HandwritingProfile[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [text, setText] = useState("");

  useEffect(() => { const p = loadProfiles(); setProfiles(p); onProfiles(p); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function persist(p: HandwritingProfile[]) {
    try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { toast.error("No hay espacio para guardar más muestras."); return false; }
    setProfiles(p); onProfiles(p); return true;
  }

  function save() {
    if (!name.trim() || !image || !text.trim()) { toast.error("Pon nombre, foto de muestra y su transcripción."); return; }
    const p: HandwritingProfile = { id: crypto.randomUUID(), name: name.trim(), image, transcription: text.trim() };
    if (persist([...profiles, p])) { onSelect(p.id); setName(""); setImage(""); setText(""); setOpen(false); toast.success("Perfil guardado"); }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={scoresheet} onChange={(e) => onScoresheet(e.target.checked)} className="h-4 w-4 accent-primary" />
        Planilla escrita a mano
      </label>
      {scoresheet && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <select value={selectedId} onChange={(e) => onSelect(e.target.value)} className="flex-1 rounded-md border border-input bg-background px-2 py-1.5 text-sm">
              <option value="">Sin muestra de letra</option>
              {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <Button size="sm" variant="outline" onClick={() => setOpen((o) => !o)} className="gap-1"><Plus className="h-4 w-4" />Nuevo perfil</Button>
            {selectedId && (
              <Button size="icon" variant="ghost" title="Borrar perfil" onClick={() => {
                if (!confirm("¿Borrar este perfil de letra?")) return;
                persist(profiles.filter((p) => p.id !== selectedId)); onSelect("");
              }}><Trash2 className="h-4 w-4" /></Button>
            )}
          </div>
          {open && (
            <div className="space-y-2 rounded-md border border-border p-3">
              <p className="text-xs text-muted-foreground">Sube una foto de la letra de la persona y escribe exactamente qué pone. La IA la usará para aprender cómo escribe.</p>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre (ej. Mi letra)" className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm" />
              <input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImage(await shrink(f)); }} className="text-sm" />
              {image && <img src={image} alt="Muestra de letra" className="max-h-40 rounded border border-border object-contain" />}
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="Transcripción correcta, ej.: 1. e4 c5 2. Cf3 d6 …" className="w-full rounded-md border border-input bg-background px-2 py-1.5 font-mono text-sm" />
              <Button size="sm" onClick={save}>Guardar perfil</Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
