// Browser-only: one-shot Stockfish evaluations, sequentially on a shared worker.
import { createEngine, parseInfo, type EngineLine } from "@/lib/engine";

let worker: Promise<Worker> | null = null;
let handler: ((l: string) => void) | null = null;
let queue: Promise<unknown> = Promise.resolve();

function getWorker() {
  worker ??= createEngine("lite-single", (l) => handler?.(l)).then(({ worker }) => worker);
  return worker;
}

export function analyzeOnce(fen: string, depth = 12): Promise<EngineLine | null> {
  const run = async () => {
    const w = await getWorker();
    return new Promise<EngineLine | null>((resolve) => {
      let last: EngineLine | null = null;
      handler = (l) => {
        const info = parseInfo(l, fen);
        if (info && info.multipv === 1) last = info;
        if (l.startsWith("bestmove")) { handler = null; resolve(last); }
      };
      w.postMessage("setoption name MultiPV value 1");
      w.postMessage(`position fen ${fen}`);
      w.postMessage(`go depth ${depth}`);
    });
  };
  const p = queue.then(run, run);
  queue = p.catch(() => null);
  return p;
}
