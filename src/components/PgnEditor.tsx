import { useRef } from "react";
import { Textarea } from "@/components/ui/textarea";

export type ErrorRange = { start: number; end: number };

export function locatePgnError(text: string, error: string): ErrorRange[] {
  if (/FEN/i.test(error)) {
    const match = /\[FEN\s+"[^"]*"\]/.exec(text);
    if (match) return [{ start: match.index, end: match.index + match[0].length }];
  }
  const move = /Invalid move(?: in PGN)?:\s*(.+)/.exec(error)?.[1]?.trim();
  if (move) {
    const ranges: ErrorRange[] = [];
    // Ignore tags and comments: the same notation can occur in explanatory prose.
    const tokens = /\[[^\]]*\]|\{[^}]*\}|;[^\n]*|[^\s(){}\[\]]+/g;
    for (const match of text.matchAll(tokens)) {
      const token = match[0];
      if (/^[\[{;]/.test(token)) continue;
      const prefix = /^\d+\.(?:\.\.)?/.exec(token)?.[0] ?? "";
      const san = token.slice(prefix.length).replace(/[!?]+$/, "");
      if (san === move) {
        const start = match.index + prefix.length;
        ranges.push({ start, end: start + san.length });
      }
    }
    if (ranges.length) return ranges;
  }
  // Parser errors without an exact token still identify the affected game.
  return [{ start: 0, end: text.length }];
}

export function PgnEditor({ value, onChange, errors }: {
  value: string;
  onChange: (value: string) => void;
  errors: ErrorRange[];
}) {
  const mirrorRef = useRef<HTMLPreElement>(null);
  const segments = [];
  let cursor = 0;
  for (const range of errors) {
    segments.push(value.slice(cursor, range.start));
    segments.push(<mark key={range.start} className="bg-destructive/15 text-destructive underline decoration-destructive decoration-2 underline-offset-2">{value.slice(range.start, range.end)}</mark>);
    cursor = range.end;
  }
  segments.push(value.slice(cursor));

  return (
    <div className="pgn-editor relative">
      <pre ref={mirrorRef} aria-hidden="true" className="pgn-editor-mirror pointer-events-none absolute inset-0 m-0 overflow-hidden rounded-md border border-transparent px-3 py-2 font-mono text-sm"><span>{segments}{"\n"}</span></pre>
      <Textarea
        aria-label="Editor PGN"
        aria-invalid={errors.length > 0}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onScroll={(event) => {
          if (mirrorRef.current) {
            mirrorRef.current.scrollTop = event.currentTarget.scrollTop;
            mirrorRef.current.scrollLeft = event.currentTarget.scrollLeft;
          }
        }}
        placeholder={'[Event "?"]\n[Site "?"]\n...\n\n1. e4 e5 2. Nf3 { comentario } *'}
        className="pgn-editor-input relative min-h-[360px] font-mono text-sm"
        spellCheck={false}
      />
    </div>
  );
}