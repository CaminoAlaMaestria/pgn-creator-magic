<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep PGN error highlighting in a mirrored textarea component, using parser-reported tokens and a game-level fallback, so editing preserves the original PGN text.
- Keep the legends campaign at the dedicated `/leyendas` file route, reusing the shared rival data and chess rules; navigation must resolve to a playable page.
- Use isLegendUnlocked for every campaign access check, deriving era-specific advancement from win records while preserving legacy progress.
- Keep duel commentary in legend-commentary.ts with bounded, cancellable Stockfish analysis separate from the strength-limited rival worker, so speech never blocks play.
- Gate all automatic duel reactions with shouldAnnounceDuelComment and do not interrupt ongoing speech, so praise and urgent warnings cannot chatter continuously.
- Save duel PGNs through the shared pgn-databases helpers and SaveDuelGame dialog so existing bases are preserved and storage failures are visible.
- Scroll to the mounted duel section after a successful start, respecting reduced motion; do not scroll on ordinary moves.
- Keep the book library at the dedicated `/libros` route with books stored in browser IndexedDB, reusing the shared AnalysisBoard (styles, editor, engine) so it matches the PGN screen.
- Offline support uses public/sw.js registered from __root only outside preview/iframes, so the editor preview never serves stale cached code.
- Large uploaded PGN bases (master base) live in IndexedDB via src/lib/kv-store.ts, because localStorage is too small.
- Illegal moves in a game: replay up to the previous move and offer ranked fixes from src/lib/pgn-repair.ts (string similarity + lookahead legality), so users can fix with one tap or by hand.
- Scoresheets: the AI returns up to 3 raw readings per half-move ("plies") anchored to the sheet's printed row numbers; it must never invent moves (an illegible cell comes back as `[]`, which stops the reconstruction instead of shifting colors). src/lib/beam-search.ts rebuilds the game with a width-15 beam (visual-confusion fuzzy match) so an early legal misread cannot derail later moves; Stockfish is only a tiebreaker among equally similar fuzzy readings and never overrides an exact candidate match. src/lib/pgn-consistency.ts flags truncated or possibly invented games.


- Resolve device language and saved language only after hydration in useLang, so SSR and first client render match.
- Keep home section links in HeaderNavigation, sharing destinations and labels between icon shortcuts and the dropdown so both navigation options stay consistent.
