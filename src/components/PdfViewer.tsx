import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type Doc = { numPages: number; getPage: (n: number) => Promise<any> };

export function PdfViewer({ file, onText, initialPage = 1, onPage, onCover, canvasRef }: { file: Blob; onText: (t: string) => void; initialPage?: number; onPage?: (page: number, total: number) => void; onCover?: (dataUrl: string) => void; canvasRef?: { current: HTMLCanvasElement | null } }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<Doc | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [err, setErr] = useState("");

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
        pdfjs.GlobalWorkerOptions.workerSrc = worker;
        const d = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
        if (!dead) { setDoc(d); setPage(Math.min(Math.max(1, initialPage), d.numPages)); }
      } catch { if (!dead) setErr("No se pudo abrir el PDF."); }
    })();
    return () => { dead = true; };
  }, [file]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!doc || !canvas.current) return;
    let task: { cancel: () => void } | null = null;
    (async () => {
      const p = await doc.getPage(page);
      const base = p.getViewport({ scale: 1 });
      const width = (wrap.current?.clientWidth || 600) * zoom;
      const dpr = window.devicePixelRatio || 1;
      const vp = p.getViewport({ scale: (width / base.width) * dpr });
      const c = canvas.current!;
      c.width = vp.width; c.height = vp.height;
      c.style.width = `${vp.width / dpr}px`;
      task = p.render({ canvasContext: c.getContext("2d")!, viewport: vp });
      await (task as unknown as { promise: Promise<void> }).promise;
      if (canvasRef) canvasRef.current = c;
      onPage?.(page, doc.numPages);
      if (page === 1 && onCover) onCover(c.toDataURL("image/jpeg", 0.6));
      const tc = await p.getTextContent();
      onText(tc.items.map((i: { str?: string; hasEOL?: boolean }) => (i.str ?? "") + (i.hasEOL ? "\n" : " ")).join(""));
    })().catch(() => {});
    return () => task?.cancel();
  }, [doc, page, zoom, onText]); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return <p className="text-sm text-destructive">{err}</p>;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>◀</Button>
        <span>{doc ? `${page}/${doc.numPages}` : "Cargando…"}</span>
        <Button size="sm" variant="outline" disabled={!doc || page >= doc.numPages} onClick={() => setPage(page + 1)}>▶</Button>
        <Button size="sm" variant="outline" onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}>−</Button>
        <Button size="sm" variant="outline" onClick={() => setZoom(Math.min(3, zoom + 0.25))}>+</Button>
      </div>
      <div ref={wrap} className="max-h-[70vh] w-full overflow-auto rounded border border-border bg-muted">
        <canvas ref={canvas} className="mx-auto block" />
      </div>
    </div>
  );
}
