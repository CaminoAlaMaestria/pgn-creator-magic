import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Baby, ExternalLink } from "lucide-react";

const COURSE_URL = "https://grandmaster-lesson-board.lovable.app/";

export const Route = createFileRoute("/curso-iniciacion")({
  head: () => ({
    meta: [
      { title: "Curso de iniciación · 3–10 años · PGN Scribe" },
      {
        name: "description",
        content: "Curso básico e interactivo de ajedrez para niños y niñas de 3 a 10 años.",
      },
    ],
  }),
  component: BeginnerCourseSection,
});

function BeginnerCourseSection() {
  return (
    <main className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6">
          <Link
            to="/"
            className="inline-flex shrink-0 items-center gap-2 rounded-md px-2 py-2 text-sm font-medium text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a PGN Scribe
          </Link>

          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Baby className="hidden h-7 w-7 shrink-0 text-primary sm:block" />
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-semibold sm:text-xl">
                Curso de iniciación · 3–10 años
              </h1>
              <p className="hidden text-xs text-muted-foreground sm:block">
                Aprende ajedrez jugando, paso a paso
              </p>
            </div>
          </div>

          <a
            href={COURSE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-2 rounded-md border border-primary px-3 py-2 text-sm font-medium text-primary transition hover:bg-primary/10"
          >
            <ExternalLink className="h-4 w-4" />
            <span className="hidden sm:inline">Abrir curso aparte</span>
            <span className="sm:hidden">Abrir</span>
          </a>
        </div>
      </header>

      <section className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col px-2 py-3 sm:px-5 sm:py-4">
        <iframe
          title="Curso básico de ajedrez para niños de 3 a 10 años"
          src={COURSE_URL}
          loading="eager"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="fullscreen"
          allowFullScreen
          className="h-[calc(100dvh-7.5rem)] min-h-[34rem] w-full flex-1 rounded-lg border border-border bg-white shadow-sm"
        />
        <p className="px-1 pt-2 text-xs text-muted-foreground">
          ¿No se muestra el curso o prefieres usarlo a pantalla completa?{" "}
          <a
            href={COURSE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline underline-offset-2"
          >
            Ábrelo directamente en otra pestaña.
          </a>
        </p>
      </section>
    </main>
  );
}
