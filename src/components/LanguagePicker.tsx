import { useEffect, useState } from "react";
import { LANGS, loadLang, saveLang, tr, deviceLang, type LangCode } from "@/lib/i18n";
import { Globe } from "lucide-react";

/**
 * Botón de idioma: cambia toda la app (menú, botones, mensajes y el Duelo de
 * leyendas). La primera vez sigue el idioma del dispositivo.
 */
export function LanguagePicker({ lang, auto, onChange }: { lang: LangCode; auto: boolean; onChange: () => void }) {
  function choose(v: string) {
    saveLang(v as LangCode | "auto");
    onChange();
  }
  return (
    <label className="flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1 text-xs">
      <Globe className="h-4 w-4 text-muted-foreground" aria-hidden />
      <select
        aria-label={tr(lang, "idioma")}
        value={auto ? "auto" : lang}
        onChange={(e) => choose(e.target.value)}
        className="max-w-[9.5rem] bg-transparent py-0.5 text-xs outline-none"
      >
        <option value="auto">🌐 {tr(lang, "idioma_auto")}</option>
        {LANGS.map((l) => (
          <option key={l.code} value={l.code}>{l.flag} {l.label}</option>
        ))}
      </select>
    </label>
  );
}

/** Hook sencillo: idioma efectivo + función t(key, vars) + recargar al cambiar. */
export function useLang(): { lang: LangCode; auto: boolean; t: (k: string, vars?: Record<string, string | number>) => string; reload: () => void } {
  const [saved, setSaved] = useState<LangCode | "auto">("auto");
  const [device, setDevice] = useState<LangCode>("en");
  function reload() { setSaved(loadLang()); setDevice(deviceLang()); }
  useEffect(() => {
    const on = () => { setSaved(loadLang()); setDevice(deviceLang()); };
    on();
    window.addEventListener("pgn-lang", on);
    return () => window.removeEventListener("pgn-lang", on);
  }, []);
  const auto = saved === "auto";
  const lang = auto ? device : saved;
  return {
    lang,
    auto,
    t: (k, vars) => tr(lang, k, vars),
    reload,
  };
}
