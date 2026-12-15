import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, GraduationCap } from "lucide-react";

const SCHOOL_URL = "https://primitiva-xativa-chess-school.lovable.app/";

export const Route = createFileRoute("/escuela")({
  head: () => ({
    meta: [
      { title: "Escuela de Ajedrez · PGN Scribe" },
      {
        name: "description",
        content:
          "Accede al Aula de Ajedrez de Primitiva Xàtiva: campeones, Apertura Española y clases interactivas.",
      },
    ],
  }),
  component: SchoolSection,
});

function SchoolSection() {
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
            <GraduationCap className="hidden h-7 w-7 shrink-0 text-primary sm:block" />
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-semibold sm:text-xl">
                Escuela de Ajedrez · Primitiva Xàtiva
              </h1>
              <p className="hidden text-xs text-muted-foreground sm:block">
                Campeones, Apertura Española y clases interactivas
              </p>
            </div>
          </div>

          <a
            href={SCHOOL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-2 rounded-md border border-primary px-3 py-2 text-sm font-medium text-primary transition hover:bg-primary/10"
          >
            <ExternalLink className="h-4 w-4" />
            <span className="hidden sm:inline">Abrir aparte</span>
            <span className="sm:hidden">Abrir</span>
          </a>
        </div>
      </header>

      <section className="mx-auto flex w-full max-w-[1680px] flex-1 flex-col px-2 py-3 sm:px-5 sm:py-4">
        <iframe
          title="Aula de Ajedrez de Primitiva Xàtiva"
          src={SCHOOL_URL}
          loading="eager"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="fullscreen"
          allowFullScreen
          className="h-[calc(100dvh-7.5rem)] min-h-[34rem] w-full flex-1 rounded-lg border border-border bg-white shadow-sm"
        />
        <p className="px-1 pt-2 text-xs text-muted-foreground">
          ¿No se muestra el aula o quieres usarla a pantalla completa?{" "}
          <a
            href={SCHOOL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline underline-offset-2"
          >
            Ábrela directamente en otra pestaña.
          </a>
        </p>
      </section>
    </main>
  );
}
