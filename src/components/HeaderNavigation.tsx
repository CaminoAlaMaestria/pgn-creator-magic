import { Link } from "@tanstack/react-router";
import { Baby, BookOpen, GraduationCap, Menu, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function HeaderNavigation({
  duelLabel,
  libraryLabel,
}: {
  duelLabel: string;
  libraryLabel: string;
}) {
  const sections = [
    { to: "/leyendas", label: duelLabel, icon: Swords },
    { to: "/libros", label: libraryLabel, icon: BookOpen },
    { to: "/escuela", label: "Escuela de Ajedrez · Primitiva Xàtiva", icon: GraduationCap },
    { to: "/curso-iniciacion", label: "Curso de iniciación · 3–10 años", icon: Baby },
  ] as const;

  return (
    <nav aria-label="Secciones" className="flex items-center gap-2">
      {sections.map(({ to, label, icon: Icon }) => (
        <Button
          key={to}
          variant="outline"
          size="icon"
          className="h-10 w-10 shrink-0 text-primary"
          asChild
        >
          <Link to={to} title={label} aria-label={label}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </Link>
        </Button>
      ))}
      <span className="mx-0.5 h-6 w-px bg-border" aria-hidden="true" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 shrink-0 text-primary"
            aria-label="Abrir menú de secciones"
            title="Menú de secciones"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="max-w-[calc(100vw-2rem)]"
        >
          {sections.map(({ to, label, icon: Icon }) => (
            <DropdownMenuItem key={to} asChild className="min-h-11 cursor-pointer">
              <Link to={to}>
                <Icon className="shrink-0" aria-hidden="true" />
                <span className="min-w-0 whitespace-normal">{label}</span>
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </nav>
  );
}
