import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacidad")({
  head: () => ({
    meta: [
      { title: "Política de privacidad — PGN Scribe" },
      { name: "description", content: "Cómo trata PGN Scribe tus datos: todo se guarda en tu dispositivo, sin anuncios ni rastreo." },
      { property: "og:title", content: "Política de privacidad — PGN Scribe" },
      { property: "og:description", content: "Tus partidas, libros y progreso se guardan solo en tu dispositivo." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Privacy,
});

function Privacy() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-8 text-sm leading-6">
      <Link to="/" className="text-primary hover:underline">← Volver</Link>
      <h1 className="font-display text-3xl font-semibold">Política de privacidad</h1>
      <p className="text-muted-foreground">Última actualización: 20 de octubre de 2026</p>
      <h2 className="font-display text-xl">1. Datos que guardamos</h2>
      <p>PGN Scribe no requiere cuenta. Tus partidas, bases PGN, libros, perfiles de caligrafía, ajustes y progreso del Duelo de leyendas se guardan únicamente en tu dispositivo (almacenamiento local del navegador). No los recibimos ni los vendemos.</p>
      <h2 className="font-display text-xl">2. Funciones con inteligencia artificial</h2>
      <p>Solo cuando tú lo pides (convertir fotos, planillas o textos a PGN, o detectar diagramas en libros), el archivo o imagen elegido se envía al servicio de IA de Google Gemini para procesarlo. No se guarda en nuestros servidores. Consulta la política de Google en policies.google.com/privacy.</p>
      <h2 className="font-display text-xl">3. Servicios externos</h2>
      <p>La app descarga el motor de análisis y las fuentes tipográficas desde servidores públicos de contenido. Estos servicios pueden registrar tu dirección IP como cualquier petición web.</p>
      <h2 className="font-display text-xl">4. Publicidad y rastreo</h2>
      <p>No hay anuncios, cookies de rastreo ni analítica de terceros.</p>
      <h2 className="font-display text-xl">5. Menores</h2>
      <p>La app es apta para todas las edades y no recoge datos personales de menores.</p>
      <h2 className="font-display text-xl">6. Borrar tus datos</h2>
      <p>Puedes borrar libros y bases desde la app, o eliminar todos los datos borrando los datos del sitio en tu navegador o desinstalando la app.</p>
      <h2 className="font-display text-xl">7. Contacto</h2>
      <p>Para cualquier duda sobre privacidad, contacta con el desarrollador a través de la ficha de la app en la tienda.</p>
    </main>
  );
}
