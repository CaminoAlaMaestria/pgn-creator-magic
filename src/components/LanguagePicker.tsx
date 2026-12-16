import { useEffect, useState } from "react";
import { LANGS, loadLang, saveLang, tr, deviceLang, type LangCode } from "@/lib/i18n";
import { Globe } from "lucide-react";

/**
 * Botón de idioma: cambia toda la app (menú, botones, mensajes y el Duelo de
 * leyendas). La primera vez sigue el idioma del dispositivo.
 */
export function LanguagePicker({ lang, auto, onChange, compact = false }: { lang: LangCode; auto: boolean; onChange: () => void; compact?: boolean }) {
  function choose(v: string) {
    saveLang(v as LangCode | "auto");
    onChange();
  }
  return (
    <label title={tr(lang, "idioma")} className={compact ? "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border text-primary focus-within:ring-2 focus-within:ring-ring" : "flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1 text-xs"}>
      <Globe className={compact ? "h-5 w-5" : "h-4 w-4 text-muted-foreground"} aria-hidden />
      <select
        aria-label={tr(lang, "idioma")}
        value={auto ? "auto" : lang}
        onChange={(e) => choose(e.target.value)}
        className={compact ? "absolute inset-0 h-full w-full cursor-pointer opacity-0" : "max-w-[9.5rem] bg-transparent py-0.5 text-xs outline-none"}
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
  const [detected, setDetected] = useState<LangCode>("en");
  useEffect(() => {
    const on = () => {
      setSaved(loadLang());
      setDetected(deviceLang());
    };
    on();
    window.addEventListener("pgn-lang", on);
    return () => window.removeEventListener("pgn-lang", on);
  }, []);
  const auto = saved === "auto";
  const lang = auto ? detected : saved;
  return {
    lang,
    auto,
    t: (k, vars) => tr(lang, k, vars),
    reload: () => setSaved(loadLang()),
  };
}
